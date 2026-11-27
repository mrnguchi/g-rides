// Unit and HTTP tests never use the developer's database credentials.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/grides_test';
process.env.AUTH_JWT_SECRET = 'j'.repeat(64);
process.env.AUTH_OTP_SECRET = 'o'.repeat(64);
process.env.AUTH_DELIVERY_MODE = 'disabled';
