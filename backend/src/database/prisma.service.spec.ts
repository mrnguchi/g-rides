import { ConfigService } from '@nestjs/config';
import { Environment } from '../config/environment';
import { PrismaService } from './prisma.service';

describe('Prisma connection lifecycle', () => {
  let service: PrismaService;
  let disconnect: jest.SpyInstance;

  beforeEach(() => {
    service = new PrismaService(
      new ConfigService<Environment, true>({
        DATABASE_URL: 'postgresql://test:test@localhost:5432/grides_test',
      }),
    );
    jest.spyOn(service, '$connect').mockResolvedValue(undefined);
    disconnect = jest
      .spyOn(service, '$disconnect')
      .mockResolvedValue(undefined);
  });

  it('rejects startup and releases resources when the verification query fails', async () => {
    jest
      .spyOn(service, '$queryRaw')
      .mockRejectedValue(new Error('private connection details'));
    await expect(service.onModuleInit()).rejects.toThrow(
      'Database connection failed. Check DATABASE_URL and the PostgreSQL service.',
    );
    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  it('verifies the database after connecting', async () => {
    const query = jest
      .spyOn(service, '$queryRaw')
      .mockResolvedValue([{ result: 1 }]);
    await service.onModuleInit();
    expect(query).toHaveBeenCalledTimes(1);
  });

  it('closes the client on shutdown', async () => {
    await service.onModuleDestroy();
    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});
