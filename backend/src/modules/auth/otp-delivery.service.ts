import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Environment } from '../../config/environment';

export type OtpMessage = {
  challengeId: string;
  channel: 'email' | 'phone';
  destination: string;
  code: string;
  expiresAt: Date;
};

@Injectable()
export class OtpDeliveryService {
  constructor(private readonly config: ConfigService<Environment, true>) {}

  assertAvailable(): void {
    if (
      this.config.get('AUTH_DELIVERY_MODE', { infer: true }) !== 'local' ||
      this.config.get('NODE_ENV', { infer: true }) === 'production'
    ) {
      throw new ServiceUnavailableException(
        'Verification delivery is not configured.',
      );
    }
  }

  async send(message: OtpMessage): Promise<void> {
    this.assertAvailable();
    // This outbox is local-only. No code is returned by the API or written to server logs.
    const folder = join(process.cwd(), '.local', 'otp-outbox');
    await mkdir(folder, { recursive: true, mode: 0o700 });
    await writeFile(
      join(folder, `${message.challengeId}.json`),
      JSON.stringify(
        { ...message, delivery: 'local-development-only' },
        null,
        2,
      ),
      { mode: 0o600 },
    );
  }
}
