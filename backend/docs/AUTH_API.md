# Authentication API

## Current scope

The backend implements password registration/login, signup OTP verification, resend, rotating sessions, logout, current profile, and password reset. Both email and phone are collected; only the selected OTP channel becomes verified. Social-provider tables exist, but social login is not implemented. Mobile authentication screens are connected; see [phone testing and integration notes](../../docs/MOBILE_AUTH_TESTING.md).

The current transport is a local development outbox. It never sends real email or SMS. Provider selection, delivery credentials, and production delivery adapters remain pending.

## Setup

From `backend/`, run:

```bash
npm ci
npm run auth:setup
npm run db:migrate
npm run start:dev
```

`auth:setup` fills missing secrets in `.env` without printing them or replacing existing values. `AUTH_JWT_SECRET` and `AUTH_OTP_SECRET` must be distinct, random secrets of at least 64 characters. Keep them in deployment secret storage in production. Rotating the JWT key invalidates existing JWTs; rotating the OTP key invalidates outstanding challenges. Multi-key rotation is a future deployment improvement.

Set `AUTH_DELIVERY_MODE=local` for development. `disabled` prevents OTP issuance. Local mode is rejected in production. Existing login and refresh flows do not require a delivery adapter, but production registration/recovery cannot be enabled until one is added.

Codes are written to `.local/otp-outbox/<challengeId>.json`. Open that file locally to read a test code. This directory is ignored by Git and is not exposed through HTTP. Treat its contents as sensitive, do not share them, and remove expired files. No code appears in API responses or normal server logs. The JSON explicitly labels delivery as local development only.

## Endpoints

All paths start with `/api/v1/auth`. Bodies are JSON. Undeclared properties are rejected. Responses containing credentials use `Cache-Control: no-store`.

| Method | Path                   | Body / authorization                                        |
| ------ | ---------------------- | ----------------------------------------------------------- |
| POST   | `/register`            | `fullName`, `email`, `phone`, `password`, `role`, `channel` |
| POST   | `/login`               | `identifier`, `password`                                    |
| POST   | `/verify-signup`       | `registrationToken`, `challengeId`, `code`                  |
| POST   | `/resend-verification` | `registrationToken`, `channel`                              |
| POST   | `/refresh`             | `refreshToken`                                              |
| GET    | `/me`                  | Bearer access token                                         |
| POST   | `/logout`              | Bearer access token; returns 204                            |
| POST   | `/logout-all`          | Bearer access token; returns 204                            |
| POST   | `/forgot-password`     | `identifier`                                                |
| POST   | `/reset-password`      | `challengeId`, `code`, `newPassword`                        |

Registration example (use your own test details):

```json
{
  "fullName": "Test Renter",
  "email": "renter@example.com",
  "phone": "+12025550123",
  "password": "A long unique test passphrase",
  "role": "renter",
  "channel": "email"
}
```

- Passwords must contain 8–128 characters. Passwords are not trimmed or transformed. Argon2id hashes use 19 MiB, two iterations, one parallel lane.
- `phone` must be a valid international number in E.164 form. `role` is renter, owner, or driver; `channel` is email or phone.
- Email addresses are trimmed and lowercased. Login accepts email or phone in `identifier`.
- Registration returns 201 with `status: verification_required`, a short-lived `registrationToken`, `challengeId`, `channel`, `expiresAt`, and `resendAfterSeconds`.
- Six-digit codes expire after ten minutes and allow five attempts. Resend invalidates earlier signup codes, including codes issued through the other channel. The registration token is never accepted as an access token.
- Password login to a pending account returns a new registration token. Call resend to receive a fresh code. This also resumes an expired pending registration for someone who knows its password.
- Every signup includes renter membership, even when the requested workspace is owner or driver. Successful verification activates the account and renter membership only. Owner/driver membership remains pending, so approval never blocks browsing or renting. Explicitly restricted renter memberships are not reactivated. Role approval endpoints and business routes must enforce active memberships.

## Sessions

Successful login or signup verification returns a safe user profile and `accessToken`, `refreshToken`, `tokenType`, `expiresIn`, and `refreshExpiresAt`.

Access JWTs expire after 15 minutes. Sessions have a fixed 30-day lifetime. Refresh rotates a high-entropy token; its SHA-256 digest is stored in the database. A consumed token being reused revokes the whole session, including tokens returned by its earlier refresh. Clients must serialize refresh requests and persist the replacement token before retrying API calls.

Protected endpoints verify token issuer, audience, algorithm, expiry, and token purpose, then check the live session and account state in PostgreSQL. Logout, logout-all, reset, and suspended/closed account state therefore invalidate access without waiting for JWT expiry. The mobile client stores tokens in Expo SecureStore and never logs them.

## Recovery

Forgot-password returns the same message and response shape for unknown, unverified, ineligible, throttled, and eligible contacts. A challenge ID alone grants no authority. The code is delivered only to the submitted contact if it is verified on an active account. Email verification does not permit recovery through an unverified phone.

Successful reset consumes the code, replaces the password hash, invalidates outstanding challenges, and revokes all sessions. Users must log in again. Pending registrations do not yet have contact-recovery endpoints; users with their signup password can resume through login.

## Concurrency and limits

PostgreSQL user-row locks serialize code consumption, password changes, login-session creation, and refresh rotation. Failed code attempts commit even when verification fails. Credential hashes are rechecked after acquiring the lock so a concurrent password reset cannot be bypassed by an old login attempt.

Rate counters are shared in PostgreSQL and use keyed hashes rather than raw contacts/IPs. Current limits: 100 auth requests/minute/IP, 20 per endpoint/minute/IP, 10 login attempts per identifier/15 minutes, five registrations/contact/hour, one OTP/user/minute, and five OTPs/user/hour. Recovery requests also have an identifier limit. Counters reset after their fixed windows. Expired counter rows need periodic cleanup.

The application does not trust arbitrary forwarding headers. Configure only the actual reverse proxy when deploying; otherwise users behind a proxy may share its IP limit. Add edge-level abuse controls and monitoring before public release.

## Tests and remaining work

```bash
npm test
npm run test:auth:integration
```

Unit/HTTP tests mock the database. The explicit integration command uses the configured development database and in-memory delivery, creates a uniquely named fixture account, exercises the auth flow, and removes that account afterward. Do not run it against production. Production mode is rejected.

Before public release: select real email/SMS providers, implement durable delivery retries and monitoring, breached-password screening, contact-change/second-contact verification, expired registration reclamation, retention cleanup, provider-specific delivery limits, social sign-in, and role-approval workflows. Pending contact reservations currently need support intervention when the registrant cannot authenticate; do not silently assign an old password/profile to a new claimant. Add versioned legal consent once the actual terms/privacy documents are agreed.
