import {
  Body,
  Controller,
  Get,
  INestApplication,
  Logger,
  Post,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IsString, MinLength } from 'class-validator';
import request from 'supertest';
import type { Server } from 'node:http';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';
import { PrismaService } from '../src/database/prisma.service';

class ExampleDto {
  @IsString()
  @MinLength(2)
  name!: string;
}

// These routes exercise shared HTTP behaviour without adding dummy production endpoints.
@Controller('_test')
class TestController {
  @Post()
  validate(@Body() body: ExampleDto) {
    return body;
  }

  @Get('failure')
  fail(): never {
    throw new Error('private internal detail');
  }
}

describe('API foundation', () => {
  let app: INestApplication;
  let server: Server;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [TestController],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
    server = app.getHttpServer() as Server;
  });

  afterAll(async () => {
    await app?.close();
  });

  it('serves liveness under the API prefix with security headers', async () => {
    await request(server)
      .get('/api/v1/health')
      .expect(200)
      .expect('X-Content-Type-Options', 'nosniff')
      .expect({ status: 'ok', service: 'g-rides-api' });
  });

  it('uses the standard error shape for unknown routes', async () => {
    const response = await request(server).get('/api/v1/missing').expect(404);
    expect(response.body).toMatchObject({
      statusCode: 404,
      path: '/api/v1/missing',
    });
  });

  it('rejects undeclared input fields', async () => {
    await request(server)
      .post('/api/v1/_test')
      .send({ name: 'Alex', admin: true })
      .expect(400);
  });

  it('rejects invalid DTO values', async () => {
    await request(server).post('/api/v1/_test').send({ name: 3 }).expect(400);
  });

  it('accepts valid DTO input', async () => {
    await request(server)
      .post('/api/v1/_test')
      .send({ name: 'Alex' })
      .expect(201)
      .expect({ name: 'Alex' });
  });

  it('hides internal error details', async () => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const response = await request(server)
      .get('/api/v1/_test/failure')
      .expect(500);
    expect(response.body).toMatchObject({
      message: 'An unexpected error occurred.',
    });
    expect(JSON.stringify(response.body)).not.toContain(
      'private internal detail',
    );
  });

  it('does not allow an arbitrary browser origin', async () => {
    const response = await request(server)
      .get('/api/v1/health')
      .set('Origin', 'https://untrusted.example')
      .expect(200);
    expect(response.headers['access-control-allow-origin']).toBeUndefined();
  });
});
