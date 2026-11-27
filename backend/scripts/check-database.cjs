require('reflect-metadata');
const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('../dist/app.module');
const { PrismaService } = require('../dist/database/prisma.service');

async function checkDatabase() {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: false,
    abortOnError: false,
  });
  try {
    const database = app.get(PrismaService);
    const [identity] = await database.$queryRaw`
      SELECT current_database() AS database, current_user AS username
    `;
    const [tables] = await database.$queryRaw`
      SELECT count(*)::int AS count FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    `;
    console.log(`Connected to ${identity.database} as ${identity.username}. Public tables: ${tables.count}.`);
  } finally {
    await app.close();
  }
}

checkDatabase().catch(() => {
  console.error('Database check failed. Verify DATABASE_URL and ensure PostgreSQL is running.');
  process.exitCode = 1;
});
