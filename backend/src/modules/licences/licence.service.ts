import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from '../../database/prisma.service';
import type {
  licence_submissions,
  licence_files,
} from '../../generated/prisma/client';
import { LicenceStorageService } from './licence-storage.service';
import { ReviewLicenceDto } from './licence.dto';

type Submission = licence_submissions & { licence_files: licence_files[] };
export type LicenceUploads = Partial<
  Record<'front' | 'back' | 'pdf', { buffer: Buffer }[]>
>;

@Injectable()
export class LicenceService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private cleaning = false;
  constructor(
    private readonly db: PrismaService,
    private readonly storage: LicenceStorageService,
  ) {}

  onModuleInit() {
    this.timer = setInterval(
      () => {
        void this.cleanup().catch(() => undefined);
      },
      15 * 60 * 1000,
    );
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  present(row: Submission | null) {
    if (!row) return { status: 'not_submitted', submission: null };
    const expiresOn = row.expires_on?.toISOString().slice(0, 10) ?? null;
    // Cameroon is UTC+1; a licence remains valid through its printed expiry date.
    const today = new Date(Date.now() + 3600000).toISOString().slice(0, 10);
    return {
      status:
        row.status === 'approved' && expiresOn && expiresOn < today
          ? 'expired'
          : row.status,
      submission: {
        id: row.id,
        submittedAt: row.submitted_at,
        reviewedAt: row.reviewed_at,
        expiresOn,
        rejectionReason: row.rejection_reason,
        files: row.licence_files.map((file) => ({
          id: file.id,
          side: file.side,
          mimeType: file.mime_type,
          size: file.byte_size,
        })),
      },
    };
  }

  async get(userId: string) {
    return this.present(
      await this.db.licence_submissions.findFirst({
        where: { user_id: userId },
        orderBy: [{ submitted_at: 'desc' }, { id: 'desc' }],
        include: { licence_files: true },
      }),
    );
  }

  async submit(userId: string, files: LicenceUploads) {
    const photoPair =
      files.front?.length === 1 && files.back?.length === 1 && !files.pdf;
    const pdfOnly = files.pdf?.length === 1 && !files.front && !files.back;
    if (!photoPair && !pdfOnly)
      throw new BadRequestException(
        'Upload front and back photos, or one PDF containing both sides.',
      );
    if ((await this.get(userId)).status === 'under_review')
      throw new ConflictException('Your licence is already under review.');
    const sides = pdfOnly ? (['pdf'] as const) : (['front', 'back'] as const);
    const prepared: {
      side: 'front' | 'back' | 'pdf';
      buffer: Buffer;
      mime: string;
      extension: string;
      publicId: string;
    }[] = [];
    for (const side of sides) {
      const result = await this.storage.prepare(
        files[side]![0]!.buffer,
        side === 'pdf',
      );
      prepared.push({
        side,
        ...result,
        publicId: `grides/licences/${userId}/${randomUUID()}.${result.extension}`,
      });
    }
    // Register cleanup before uploading. Successful submission removes these jobs atomically.
    await this.db.licence_upload_cleanup.createMany({
      data: prepared.map((file) => ({ public_id: file.publicId })),
    });
    try {
      for (const file of prepared)
        await this.storage.upload(file.publicId, file.buffer);
      return await this.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
        if (
          await tx.licence_submissions.findFirst({
            where: { user_id: userId, status: 'under_review' },
          })
        )
          throw new ConflictException('Your licence is already under review.');
        const row = await tx.licence_submissions.create({
          data: {
            user_id: userId,
            licence_files: {
              create: prepared.map((file) => ({
                side: file.side,
                public_id: file.publicId,
                mime_type: file.mime,
                byte_size: file.buffer.length,
              })),
            },
          },
          include: { licence_files: true },
        });
        await tx.licence_upload_cleanup.deleteMany({
          where: { public_id: { in: prepared.map((file) => file.publicId) } },
        });
        return this.present(row);
      });
    } catch (error) {
      // Leave failed cleanup jobs for the retry worker; never hide the original upload error.
      for (const file of prepared) {
        try {
          await this.storage.remove(file.publicId);
          await this.db.licence_upload_cleanup.deleteMany({
            where: { public_id: file.publicId },
          });
        } catch {
          /* Retry after storage recovers. */
        }
      }
      throw error;
    }
  }

  async requireReviewer(userId: string) {
    if (
      !(await this.db.licence_reviewers.findUnique({
        where: { user_id: userId },
      }))
    )
      throw new ForbiddenException('Reviewer access required.');
  }

  async access(userId: string, fileId: string) {
    const file = await this.db.licence_files.findUnique({
      where: { id: fileId },
      include: { licence_submissions: true },
    });
    if (!file) throw new NotFoundException('Document not found.');
    if (
      file.licence_submissions.user_id !== userId &&
      !(await this.db.licence_reviewers.findUnique({
        where: { user_id: userId },
      }))
    )
      throw new NotFoundException('Document not found.');
    return { url: this.storage.accessUrl(file.public_id), expiresIn: 120 };
  }

  async queue(userId: string) {
    await this.requireReviewer(userId);
    const rows = await this.db.licence_submissions.findMany({
      where: { status: 'under_review', user_id: { not: userId } },
      orderBy: { submitted_at: 'asc' },
      take: 50,
      include: { licence_files: true },
    });
    return {
      items: rows.map((row) => ({ userId: row.user_id, ...this.present(row) })),
    };
  }

  async review(userId: string, id: string, input: ReviewLicenceDto) {
    await this.requireReviewer(userId);
    const reason = input.reason?.trim();
    const expires = input.expiresOn
      ? new Date(`${input.expiresOn}T00:00:00Z`)
      : null;
    const today = new Date(Date.now() + 3600000).toISOString().slice(0, 10);
    if (
      input.decision === 'approved' &&
      (!expires ||
        !Number.isFinite(expires.getTime()) ||
        expires.toISOString().slice(0, 10) !== input.expiresOn ||
        input.expiresOn < today ||
        reason)
    )
      throw new BadRequestException(
        'Approval requires a valid, unexpired licence expiry date and no rejection reason.',
      );
    if (
      input.decision === 'rejected' &&
      (!reason || reason.length < 5 || input.expiresOn)
    )
      throw new BadRequestException(
        'Rejection requires a reason and no expiry date.',
      );
    return this.db.$transaction(async (tx) => {
      const row = await tx.licence_submissions.findUnique({ where: { id } });
      if (!row) throw new NotFoundException('Submission not found.');
      if (row.user_id === userId)
        throw new ForbiddenException('You cannot review your own licence.');
      const changed = await tx.licence_submissions.updateMany({
        where: { id, status: 'under_review' },
        data: {
          status: input.decision,
          reviewed_at: new Date(),
          reviewed_by: userId,
          rejection_reason: input.decision === 'rejected' ? reason : null,
          expires_on: input.decision === 'approved' ? expires : null,
        },
      });
      if (!changed.count)
        throw new ConflictException(
          'This submission has already been reviewed.',
        );
      return this.present(
        await tx.licence_submissions.findUniqueOrThrow({
          where: { id },
          include: { licence_files: true },
        }),
      );
    });
  }

  async cleanup() {
    if (this.cleaning) return;
    this.cleaning = true;
    try {
      // Uploads are bounded to seconds; the one-hour grace period protects in-flight requests.
      const jobs = await this.db.licence_upload_cleanup.findMany({
        where: { created_at: { lt: new Date(Date.now() - 3600000) } },
        take: 20,
      });
      for (const job of jobs) {
        try {
          if (
            !(await this.db.licence_files.findUnique({
              where: { public_id: job.public_id },
            }))
          )
            await this.storage.remove(job.public_id);
          await this.db.licence_upload_cleanup.deleteMany({
            where: { public_id: job.public_id },
          });
        } catch {
          /* Keep the job for the next pass. */
        }
      }
    } finally {
      this.cleaning = false;
    }
  }
}
