# G-Rides API

NestJS and TypeScript backend with Prisma 7, PostgreSQL, and password/OTP authentication. See [the authentication API guide](docs/AUTH_API.md) for endpoints, local verification delivery, and deployment limitations.

## Local setup

Use Node.js 24 and npm. From `backend/`:

```powershell
npm ci
# First-time setup only; do not overwrite an existing .env.
Copy-Item .env.example .env
# Set DATABASE_URL in .env before starting.
npm run auth:setup
npm run db:migrate
npm run start:dev
```

Visit `http://localhost:3000/api/v1/health`. The response is:

```json
{ "status": "ok", "service": "g-rides-api" }
```

In Bash, use `cp .env.example .env` instead of `Copy-Item` for first-time setup.

The health endpoint reports API liveness only. Startup verifies the database connection; the health endpoint does not continuously query it.

For testing from a physical phone, use the computer's reachable LAN IP instead of `localhost`. The default host binds to all interfaces; both devices must be on a network that allows device-to-device traffic. No mobile API connection has been added yet.

## Structure

```text
src/
  main.ts                    Application startup
  app.module.ts              Root module registration
  configure-app.ts           Shared HTTP setup, also used by integration tests
  config/                    Validated environment settings
  common/filters/            Consistent HTTP errors
  database/                  Shared Prisma provider and connection lifecycle
  generated/prisma/          Generated client (ignored by Git)
  modules/health/            First feature module
prisma/schema.prisma         Introspected authentication and rate-limit models
prisma.config.ts             Prisma CLI settings
scripts/check-database.cjs   Read-only connection verification
test/                        HTTP integration tests
```

Each future feature lives in `src/modules/<feature>/`, with its module, controller, service, DTOs, and relevant tests. Controllers handle HTTP input/output; services own business rules. Add repositories when persistence is introduced. Keep shared code in `common/` only when it serves multiple modules. Avoid empty placeholder layers.

## Configuration

| Variable       | Default       | Purpose                                                          |
| -------------- | ------------- | ---------------------------------------------------------------- |
| `NODE_ENV`     | `development` | `development`, `test`, or `production`                           |
| `HOST`         | `0.0.0.0`     | Listening address                                                |
| `PORT`         | `3000`        | Listening port                                                   |
| `CORS_ORIGINS` | Empty         | Comma-separated exact browser origins; no wildcards or URL paths |

Local `.env` files are ignored by Git. In production, inject environment variables through the deployment platform; local env files are not loaded. Never put credentials in `.env.example`.

`DATABASE_URL` is required. Use `postgresql://grides_app:YOUR_PASSWORD@localhost:5432/gridesdb?schema=public` for local development, replacing the placeholder locally. Percent-encode special characters in the username/password. Never commit a real URL. The application uses the project role, not the PostgreSQL administrator.

Prisma CLI commands load `.env` through dotenv; externally supplied environment variables take precedence. Do not ship local `.env` files to production.

CORS governs browser access; it is not authentication. Native mobile requests do not need an origin allowlist entry. An empty allowlist grants no cross-origin browser access.

## HTTP conventions

- API routes start with `/api/v1`.
- DTO validation rejects undeclared properties and invalid values. Each input DTO needs explicit validation decorators.
- Successful responses use the endpoint's documented payload.
- Errors contain `statusCode`, `message` (string or validation message list), `path`, and `timestamp`.
- Internal failure details stay in server logs and are masked in responses. Keep credentials and personal data out of exception messages.
- Helmet sets security headers. Shutdown hooks allow providers to clean up when the server stops.

## Checks and production build

```powershell
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
npm run start:prod
```

`start:prod` runs the compiled server; deployment must also set `NODE_ENV=production`. Use a TLS-enabled hosting platform or reverse proxy for public deployment. Authentication, endpoint-specific rate limits, readiness checks, persistence, and operational monitoring will be added as the corresponding modules and deployment requirements are defined. This scaffold is not a complete production rental system.

## Next steps

### Dependency audit at scaffolding

The runtime-only audit (`npm audit --omit=dev`) reports no vulnerabilities. The full audit currently reports 20 moderate findings propagated from `sprintf-js` in the test-tool dependency chain. Track the upstream fix; do not apply a forced downgrade of the test tools. Recheck with `npm audit` when updating dependencies.

### Database connection

Local PostgreSQL is configured with database `gridesdb` and owner `grides_app`. The first migration creates seven authentication tables; the second adds shared rate-limit counters. See [the authentication design](docs/AUTH_DATABASE_DESIGN.md) for relationships and constraints, and [the API guide](docs/AUTH_API.md) for implemented behavior. Prisma also creates its `_prisma_migrations` bookkeeping table.

```bash
npm run prisma:validate
npm run prisma:generate
npm run db:check
npm run db:status
```

`db:check` builds the backend and runs read-only queries through its Prisma service, printing only the database name, username, and table count. It closes the connection afterward. Builds, development startup, typechecks, and tests generate the client automatically. Build with development dependencies available, then deploy the compiled output with runtime dependencies.

Feature modules should import `DatabaseModule` and inject `PrismaService`, sharing one connection pool. Tests override the provider and use dummy configuration; they do not connect to the local database.

To recreate the schema on a fresh database, run `npm run db:migrate`, then `npm run db:pull` and `npm run prisma:generate`. This SQL-first workflow records migrations without requiring a shadow database. Do not rerun the same SQL manually in DBeaver. PostgreSQL CHECK constraints and timestamp triggers are preserved in the SQL migration even though Prisma does not represent all of them.

Run `npm run db:check-auth-schema` only against a development database to verify constraints using rolled-back fixtures. Password/OTP endpoints are implemented; mobile integration and real delivery are next. A separate disposable shadow database will be needed if we use `prisma migrate dev` later. The role currently has no added `CREATEDB` privilege. Production will use separate runtime and migration credentials.
