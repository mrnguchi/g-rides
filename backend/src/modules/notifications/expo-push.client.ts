import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Environment } from '../../config/environment';

export type PushResult = {
  status: 'ok' | 'error';
  id?: string;
  details?: { error?: string };
};
export class PushTransportError extends Error {
  constructor(readonly retryable: boolean) {
    super('Push service request failed.');
  }
}
@Injectable()
export class ExpoPushClient {
  constructor(private readonly config: ConfigService<Environment, true>) {}
  private async post(
    path: 'send' | 'getReceipts',
    body: unknown,
  ): Promise<{ data: unknown }> {
    const token = this.config.get('EXPO_ACCESS_TOKEN', { infer: true });
    let response: Response;
    try {
      response = await fetch(`https://exp.host/--/api/v2/push/${path}`, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(15000),
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
      });
    } catch {
      throw new PushTransportError(true);
    }
    if (!response.ok)
      throw new PushTransportError(
        response.status === 429 || response.status >= 500,
      );
    try {
      return (await response.json()) as { data: unknown };
    } catch {
      throw new PushTransportError(true);
    }
  }
  async send(
    to: string,
    title: string,
    body: string,
    data: Record<string, string>,
  ): Promise<PushResult> {
    const result = await this.post('send', {
      to,
      title,
      body,
      data,
      sound: 'default',
      ttl: 3600,
    });
    const ticket = result.data as PushResult | undefined;
    if (!ticket || !['ok', 'error'].includes(ticket.status))
      throw new PushTransportError(true);
    return ticket;
  }
  async receipt(id: string): Promise<PushResult | undefined> {
    const result = await this.post('getReceipts', { ids: [id] });
    return (result.data as Record<string, PushResult> | undefined)?.[id];
  }
}
