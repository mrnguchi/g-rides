export interface Environment {
  RENTAL_RESPONSE_HOURS: number;
  RENTAL_PAYMENT_MINUTES: number;
  PUSH_ENABLED: boolean;
  EXPO_ACCESS_TOKEN: string;
  CAMPAY_BASE_URL: string;
  CAMPAY_APP_USERNAME: string;
  CAMPAY_APP_PASSWORD: string;
  CAMPAY_PERMANENT_ACCESS_TOKEN: string;
  CAMPAY_WEBHOOK_KEY: string;
  CLOUDINARY_CLOUD_NAME: string;
  CLOUDINARY_API_KEY: string;
  CLOUDINARY_API_SECRET: string;
  NODE_ENV: 'development' | 'test' | 'production';
  HOST: string;
  PORT: number;
  CORS_ORIGINS: string[];
  DATABASE_URL: string;
  AUTH_JWT_SECRET: string;
  AUTH_OTP_SECRET: string;
  AUTH_DELIVERY_MODE: 'local' | 'disabled';
}

export function validateEnvironment(
  input: Record<string, unknown>,
): Environment {
  const mode = input.NODE_ENV ?? 'development';
  if (mode !== 'development' && mode !== 'test' && mode !== 'production') {
    throw new Error('NODE_ENV must be development, test, or production.');
  }

  const portValue = readString(input, 'PORT', '3000');
  const port = Number(portValue);
  if (
    !/^\d+$/.test(portValue) ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }

  const host = readString(input, 'HOST', '0.0.0.0').trim();
  if (!host || /[\s/]/.test(host)) {
    throw new Error('HOST must be a hostname or IP address.');
  }

  const origins = readString(input, 'CORS_ORIGINS', '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  for (const origin of origins) {
    let url: URL;
    try {
      url = new URL(origin);
    } catch {
      throw new Error(
        'CORS_ORIGINS must contain comma-separated HTTP(S) origins.',
      );
    }
    if (!['http:', 'https:'].includes(url.protocol) || url.origin !== origin) {
      throw new Error(
        'CORS_ORIGINS must contain exact HTTP(S) origins without paths or wildcards.',
      );
    }
  }

  const databaseUrl = readString(input, 'DATABASE_URL', '');
  try {
    const parsed = new URL(databaseUrl);
    if (
      !['postgres:', 'postgresql:'].includes(parsed.protocol) ||
      !parsed.hostname ||
      !parsed.username ||
      parsed.pathname.length < 2 ||
      parsed.hash
    ) {
      throw new Error();
    }
  } catch {
    throw new Error(
      'DATABASE_URL must be a PostgreSQL URL with a host, username, and database name.',
    );
  }

  const jwtSecret = readString(input, 'AUTH_JWT_SECRET', '');
  const otpSecret = readString(input, 'AUTH_OTP_SECRET', '');
  if (
    jwtSecret.length < 64 ||
    otpSecret.length < 64 ||
    jwtSecret === otpSecret
  ) {
    throw new Error(
      'AUTH_JWT_SECRET and AUTH_OTP_SECRET must be distinct secrets of at least 64 characters.',
    );
  }
  const deliveryMode = readString(input, 'AUTH_DELIVERY_MODE', 'disabled');
  if (
    !['local', 'disabled'].includes(deliveryMode) ||
    (mode === 'production' && deliveryMode === 'local')
  ) {
    throw new Error(
      'AUTH_DELIVERY_MODE must be disabled in production; local delivery is development-only.',
    );
  }

  return {
    RENTAL_RESPONSE_HOURS: positiveSetting(
      input,
      'RENTAL_RESPONSE_HOURS',
      24,
      168,
    ),
    RENTAL_PAYMENT_MINUTES: positiveSetting(
      input,
      'RENTAL_PAYMENT_MINUTES',
      60,
      1440,
    ),
    PUSH_ENABLED: readString(input, 'PUSH_ENABLED', 'false') === 'true',
    EXPO_ACCESS_TOKEN: readString(input, 'EXPO_ACCESS_TOKEN', '').trim(),
    ...validateCampay(input),
    CLOUDINARY_CLOUD_NAME: readString(
      input,
      'CLOUDINARY_CLOUD_NAME',
      '',
    ).trim(),
    CLOUDINARY_API_KEY: readString(input, 'CLOUDINARY_API_KEY', '').trim(),
    CLOUDINARY_API_SECRET: readString(
      input,
      'CLOUDINARY_API_SECRET',
      '',
    ).trim(),
    NODE_ENV: mode,
    HOST: host,
    PORT: port,
    CORS_ORIGINS: origins,
    DATABASE_URL: databaseUrl,
    AUTH_JWT_SECRET: jwtSecret,
    AUTH_OTP_SECRET: otpSecret,
    AUTH_DELIVERY_MODE: deliveryMode as 'local' | 'disabled',
  };
}

function validateCampay(input: Record<string, unknown>) {
  const base = readString(
    input,
    'CAMPAY_BASE_URL',
    'https://demo.campay.net',
  ).replace(/\/$/, '');
  if (
    base !== 'https://demo.campay.net' ||
    readString(input, 'CAMPAY_ENVIRONMENT', 'demo') !== 'demo'
  ) {
    throw new Error(
      'Only the CamPay demo environment is enabled for this integration.',
    );
  }
  return {
    CAMPAY_BASE_URL: base,
    CAMPAY_APP_USERNAME: readString(input, 'CAMPAY_APP_USERNAME', '').trim(),
    CAMPAY_APP_PASSWORD: readString(input, 'CAMPAY_APP_PASSWORD', '').trim(),
    CAMPAY_PERMANENT_ACCESS_TOKEN: readString(
      input,
      'CAMPAY_PERMANENT_ACCESS_TOKEN',
      '',
    ).trim(),
    CAMPAY_WEBHOOK_KEY: readString(input, 'CAMPAY_WEBHOOK_KEY', '').trim(),
  };
}

function positiveSetting(
  input: Record<string, unknown>,
  key: string,
  fallback: number,
  max: number,
): number {
  const value = readString(input, key, String(fallback));
  const number = Number(value);
  if (!/^\d+$/.test(value) || number < 1 || number > max)
    throw new Error(`${key} must be between 1 and ${max}.`);
  return number;
}

function readString(
  input: Record<string, unknown>,
  key: string,
  fallback: string,
): string {
  const value = input[key] ?? fallback;
  if (typeof value !== 'string') {
    throw new Error(`${key} must be a string.`);
  }
  return value;
}
