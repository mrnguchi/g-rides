import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { publicUser } from '../auth/auth.types';
import { CloudinaryService } from './cloudinary.service';
import { UpdateOwnerProfileDto, UpdateProfileDto } from './dto/profile.dto';

const defaults = {
  bookings: true,
  reminders: true,
  payments: true,
  services: true,
  messages: true,
  vehicleDocuments: true,
};

@Injectable()
export class ProfileService {
  private readonly logger = new Logger(ProfileService.name);
  constructor(
    private readonly db: PrismaService,
    private readonly media: CloudinaryService,
  ) {}

  async get(userId: string) {
    const user = await this.db.users.findUniqueOrThrow({
      where: { id: userId },
      include: { user_roles: true, user_profiles: true, owner_profiles: true },
    });
    return {
      ...publicUser(user),
      photoUrl: user.user_profiles?.photo_url ?? null,
      language: user.user_profiles?.language ?? 'en',
      notifications: {
        ...defaults,
        ...((user.user_profiles?.notifications as Record<string, boolean>) ??
          {}),
      },
      // Contact verification never implies that identity documents were reviewed.
      identityStatus: 'not_submitted' as const,
      owner: user.owner_profiles
        ? {
            displayName: user.owner_profiles.display_name,
            city: user.owner_profiles.city,
            introduction: user.owner_profiles.introduction,
          }
        : { displayName: '', city: '', introduction: '' },
    };
  }

  async update(userId: string, input: UpdateProfileDto) {
    await this.db.$transaction(async (tx) => {
      // Serialize writes per account so partial preference updates do not overwrite each other.
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
      if (input.fullName !== undefined)
        await tx.users.update({
          where: { id: userId },
          data: { full_name: input.fullName, updated_at: new Date() },
        });
      const existing = await tx.user_profiles.findUnique({
        where: { user_id: userId },
      });
      const changes = Object.fromEntries(
        Object.entries(input.notifications ?? {}).filter(
          ([, value]) => value !== undefined,
        ),
      );
      const notifications = {
        ...((existing?.notifications as Record<string, boolean>) ?? {}),
        ...changes,
      };
      await tx.user_profiles.upsert({
        where: { user_id: userId },
        create: { user_id: userId, language: input.language, notifications },
        update: {
          language: input.language,
          notifications,
          updated_at: new Date(),
        },
      });
    });
    return this.get(userId);
  }

  async updateOwner(userId: string, input: UpdateOwnerProfileDto) {
    const membership = await this.db.user_roles.findUnique({
      where: { user_id_role: { user_id: userId, role: 'owner' } },
    });
    if (membership?.status !== 'active')
      throw new ForbiddenException('An active owner profile is required.');
    const data = {
      display_name: input.displayName,
      city: input.city,
      introduction: input.introduction,
    };
    await this.db.owner_profiles.upsert({
      where: { user_id: userId },
      create: { user_id: userId, ...data },
      update: { ...data, updated_at: new Date() },
    });
    return this.get(userId);
  }

  async photo(userId: string, buffer?: Buffer) {
    const uploaded = buffer
      ? await this.media.uploadAvatar(userId, buffer)
      : null;
    try {
      await this.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
        const old = await tx.user_profiles.findUnique({
          where: { user_id: userId },
        });
        const data = {
          photo_url: uploaded?.url ?? null,
          photo_public_id: uploaded?.publicId ?? null,
        };
        await tx.user_profiles.upsert({
          where: { user_id: userId },
          create: { user_id: userId, ...data },
          update: { ...data, updated_at: new Date() },
        });
        if (old?.photo_public_id)
          await tx.media_cleanup_jobs.upsert({
            where: { public_id: old.photo_public_id },
            create: { public_id: old.photo_public_id },
            update: {},
          });
      });
    } catch (error) {
      if (uploaded) {
        await this.db.media_cleanup_jobs
          .upsert({
            where: { public_id: uploaded.publicId },
            create: { public_id: uploaded.publicId },
            update: {},
          })
          .catch(() =>
            this.logger.error(
              'Could not queue unlinked profile media for cleanup.',
            ),
          );
        await this.media
          .remove(uploaded.publicId)
          .catch(() =>
            this.logger.warn('Unlinked profile media cleanup will need retry.'),
          );
      }
      throw error;
    }
    // Storage cleanup must not delay a successful profile save. Failed jobs remain durable.
    void this.cleanup(userId).catch(() =>
      this.logger.warn('Profile media cleanup deferred.'),
    );
    return this.get(userId);
  }

  async cleanup(userId: string) {
    const jobs = await this.db.media_cleanup_jobs.findMany({
      where: { public_id: { startsWith: `grides/profiles/${userId}/` } },
      take: 5,
      orderBy: { created_at: 'asc' },
    });
    for (const job of jobs) {
      try {
        await this.media.remove(job.public_id);
        await this.db.media_cleanup_jobs.deleteMany({
          where: { public_id: job.public_id },
        });
      } catch {
        this.logger.warn(
          'Profile media cleanup deferred; the job remains queued.',
        );
      }
    }
  }
}
