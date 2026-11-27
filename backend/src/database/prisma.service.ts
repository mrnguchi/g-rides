import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { Environment } from '../config/environment';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor(config: ConfigService<Environment, true>) {
    super({
      adapter: new PrismaPg({
        connectionString: config.get('DATABASE_URL', { infer: true }),
        // Prisma's PostgreSQL adapter expects timestamp results in UTC.
        // Apply this to every pooled connection, including background workers.
        options: '-c timezone=UTC',
        max: 10,
        connectionTimeoutMillis: 5000,
        idleTimeoutMillis: 30000,
      }),
      log: [],
    });
  }

  async onModuleInit(): Promise<void> {
    try {
      await this.$connect();
      // Verify credentials and connectivity before accepting API requests.
      await this.$queryRaw`SELECT 1`;
    } catch {
      await this.$disconnect().catch(() => undefined);
      // Driver errors can contain connection details; keep startup failures generic.
      throw new Error(
        'Database connection failed. Check DATABASE_URL and the PostgreSQL service.',
      );
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
