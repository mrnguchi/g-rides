import {
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Environment } from '../../config/environment';

/** No collection could be initiated: safe to offer a corrected retry. */
export class PaymentNotStartedError extends Error {}

export type GatewayData = Record<string, unknown>;

@Injectable()
export class CampayClient {
  private readonly logger = new Logger(CampayClient.name);
  constructor(private readonly config: ConfigService<Environment, true>) {}

  get ready() {
    return Boolean(
      this.config.get('CAMPAY_WEBHOOK_KEY') &&
      (this.config.get('CAMPAY_PERMANENT_ACCESS_TOKEN') ||
        (this.config.get('CAMPAY_APP_USERNAME') &&
          this.config.get('CAMPAY_APP_PASSWORD'))),
    );
  }

  private async request(
    path: string,
    token?: string,
    body?: GatewayData,
  ): Promise<GatewayData> {
    try {
      const response = await fetch(
        `${this.config.get('CAMPAY_BASE_URL')}${path}`,
        {
          method: body ? 'POST' : 'GET',
          redirect: 'error',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Token ${token}` } : {}),
          },
          body: body ? JSON.stringify(body) : undefined,
          signal: AbortSignal.timeout(15000),
        },
      );
      if ([401,403].includes(response.status)) throw new PaymentNotStartedError('provider_authentication_failed');
      if (body && path === '/api/collect/' && [400,422].includes(response.status)) {
        const details: unknown = await response.json().catch(() => null);
        // Log only provider error fields, never the request, headers or credentials.
        const record = details && typeof details === 'object' && !Array.isArray(details) ? details as Record<string,unknown> : {};
        const fields = ['errors','error','message','detail','code'].filter(key=>record[key] !== undefined);
        let diagnostic = JSON.stringify(Object.fromEntries(fields.map(key=>[key,record[key]]))) ?? '{}';
        for (const secret of [token,this.config.get('CAMPAY_APP_USERNAME'),this.config.get('CAMPAY_APP_PASSWORD'),this.config.get('CAMPAY_WEBHOOK_KEY')]) {
          if (typeof secret === 'string' && secret) diagnostic = diagnostic.split(secret).join('[redacted]');
        }
        diagnostic = diagnostic.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi,'[email]').replace(/\+?\d{6,}/g,'[number]').replace(/[A-Za-z0-9_-]{32,}/g,'[redacted]').replace(/[\r\n]/g,' ').slice(0,600);
        this.logger.warn(`Collection rejected (HTTP ${response.status}): ${diagnostic}`);
        const testNumberRequired = /demo system[\s\S]*only test numbers allowed/i.test(diagnostic);
        throw new PaymentNotStartedError(testNumberRequired ? 'test_number_required' : 'provider_rejected');
      }
      if (!response.ok) throw new Error();
      const data: unknown = await response.json();
      if (!data || typeof data !== 'object' || Array.isArray(data))
        throw new Error();
      return data as GatewayData;
    } catch (error) {
      if (error instanceof PaymentNotStartedError) throw error;
      // Never expose provider bodies, tokens or phone numbers in errors/logs.
      throw new ServiceUnavailableException(
        'Payment provider unavailable. Check the existing payment before retrying.',
      );
    }
  }

  async token(): Promise<string> {
    const permanent = this.config.get('CAMPAY_PERMANENT_ACCESS_TOKEN', {
      infer: true,
    });
    if (permanent) return permanent;
    const data = await this.request('/api/token/', undefined, {
      username: this.config.get('CAMPAY_APP_USERNAME'),
      password: this.config.get('CAMPAY_APP_PASSWORD'),
    });
    if (typeof data.token !== 'string' || !data.token)
      throw new ServiceUnavailableException(
        'Payment authentication unavailable.',
      );
    return data.token;
  }

  async collect(id: string, amount: number, phone: string) {
    let token: string;
    try { token = await this.token(); } catch { throw new PaymentNotStartedError('provider_authentication_failed'); }
    return this.request('/api/collect/', token, {
      amount: String(amount),
      currency: 'XAF',
      from: phone,
      description: 'G-Rides rental payment',
      external_reference: id,
    });
  }

  async status(reference: string) {
    return this.request(
      `/api/transaction/${encodeURIComponent(reference)}/`,
      await this.token(),
    );
  }

  verifyCallback(signature: unknown) {
    const secret = this.config.get('CAMPAY_WEBHOOK_KEY', { infer: true });
    if (!secret || typeof signature !== 'string' || signature.length > 4096) {
      throw new UnauthorizedException('Invalid payment callback.');
    }
    try {
      new JwtService().verify(signature, { secret, algorithms: ['HS256'] });
    } catch {
      throw new UnauthorizedException('Invalid payment callback.');
    }
    // The provider's JWT does not necessarily bind all callback fields.
    // The payment service ALWAYS retrieves and validates the transaction itself.
  }
}
