import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma/client';

export type AuthTransaction = Prisma.TransactionClient;

@Injectable()
export class AuthRepository {
  constructor(readonly db: PrismaService) {}
  transaction<T>(work: (tx: AuthTransaction) => Promise<T>): Promise<T> {
    return this.db.$transaction(work, { maxWait: 5000, timeout: 10000 });
  }
  async lockUser(tx: AuthTransaction, userId: string): Promise<void> {
    // One lock order (user, then session/challenge) keeps competing auth operations consistent.
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
  }
  findByIdentifier(identifier: string) {
    return this.db.users.findFirst({
      where: identifier.includes('@')
        ? { email: identifier }
        : { phone: identifier },
      include: { password_credentials: true, user_roles: true },
    });
  }
}
