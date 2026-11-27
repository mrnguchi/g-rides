import { validateEnvironment } from './environment';

const DATABASE_URL = 'postgresql://test:test@localhost:5432/grides_test';
const auth = {
  AUTH_JWT_SECRET: 'j'.repeat(64),
  AUTH_OTP_SECRET: 'o'.repeat(64),
};

describe('environment configuration', () => {
  it('starts with safe local defaults and no browser origins enabled', () => {
    expect(validateEnvironment({ DATABASE_URL, ...auth })).toEqual({
      ...auth,
      AUTH_DELIVERY_MODE: 'disabled',
      NODE_ENV: 'development',
      HOST: '0.0.0.0',
      PORT: 3000,
      CORS_ORIGINS: [],
      DATABASE_URL,
      CLOUDINARY_CLOUD_NAME: '',
      CLOUDINARY_API_KEY: '',
      CLOUDINARY_API_SECRET: '',
      CAMPAY_BASE_URL: 'https://demo.campay.net',
      CAMPAY_APP_USERNAME: '',
      CAMPAY_APP_PASSWORD: '',
      CAMPAY_PERMANENT_ACCESS_TOKEN: '',
      CAMPAY_WEBHOOK_KEY: '',
      RENTAL_RESPONSE_HOURS: 24,
      RENTAL_PAYMENT_MINUTES: 60,
      PUSH_ENABLED: false,
      EXPO_ACCESS_TOKEN: '',
    });
  });

  it.each([
    'https://www.campay.net',
    'http://demo.campay.net',
    'https://example.com',
  ])('rejects non-demo gateway %s', (CAMPAY_BASE_URL) => {
    expect(() =>
      validateEnvironment({ DATABASE_URL, ...auth, CAMPAY_BASE_URL }),
    ).toThrow('Only the CamPay demo environment');
  });

  it.each(['', 'abc', '0', '65536', '3.5', '3e3'])(
    'rejects invalid port %s',
    (PORT) => {
      expect(() => validateEnvironment({ PORT })).toThrow('PORT');
    },
  );

  it.each([
    '*',
    'https://example.com/path',
    'https://user:password@example.com',
    'file:///tmp',
  ])('rejects invalid browser origin %s', (CORS_ORIGINS) => {
    expect(() => validateEnvironment({ CORS_ORIGINS })).toThrow('CORS_ORIGINS');
  });

  it('parses an explicit browser allowlist', () => {
    expect(
      validateEnvironment({
        DATABASE_URL,
        ...auth,
        CORS_ORIGINS: 'http://localhost:8081, https://example.com',
      }).CORS_ORIGINS,
    ).toEqual(['http://localhost:8081', 'https://example.com']);
  });

  it('rejects a misspelled environment', () => {
    expect(() => validateEnvironment({ NODE_ENV: 'prod' })).toThrow('NODE_ENV');
  });

  it.each([
    '',
    'https://example.com/db',
    'postgresql://localhost',
    'not-a-url',
  ])(
    'rejects invalid database settings without exposing credentials',
    (url) => {
      expect(() => validateEnvironment({ DATABASE_URL: url })).toThrow(
        'DATABASE_URL must be a PostgreSQL URL',
      );
    },
  );
});
