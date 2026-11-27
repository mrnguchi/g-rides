# Authentication database

## Agreed flow

Registration collects full name, email, phone, password, and a starting role. Users choose numeric email OTP or SMS OTP to verify one contact. Subsequent login uses email or phone plus password. Social sign-in can be added through linked identities; no Firebase dependency is introduced.

## Tables

| Table                   | Purpose                                                                                        |
| ----------------------- | ---------------------------------------------------------------------------------------------- |
| users                   | One account, normalized email and E.164 phone, separate verification timestamps, account state |
| user_roles              | Multiple role memberships per account with pending/active/suspended authorization              |
| password_credentials    | One password hash per account; absent for a future social-only account                         |
| auth_identities         | Provider subjects linked to an existing user; no provider passwords or tokens stored           |
| auth_sessions           | One session per login, expiration and revocation                                               |
| refresh_tokens          | Hashed rotating refresh tokens belonging to a session                                          |
| verification_challenges | Purpose-bound, expiring numeric-code challenges with attempt counters                          |

All primary identifiers use UUIDs. Timestamps use PostgreSQL `TIMESTAMPTZ`. The database enforces unique normalized emails, unique phone numbers, foreign keys, valid expiry ordering, attempt bounds, and at least one verified contact for active accounts. Email validation in SQL is deliberately minimal; the service must validate actual address syntax and normalize before writing. Phone parsing must validate the country/number before formatting as E.164.

The same user can have renter, owner, and driver memberships. Only active memberships grant access. Selecting an owner/driver role does not grant approval. The frontend's selected role is a workspace preference, not authorization. There are no administrative accounts or automatic role grants in this migration.

## Authentication service responsibilities

- Create the user, password credential, and requested role together in a transaction.
- Hash passwords with a vetted password-hashing implementation (planned: Argon2id); never store plaintext or reversible encryption.
- Normalize email to lowercase as the platform's account-identity policy. Do not remove dots or plus aliases.
- A numeric OTP has low entropy: store a keyed HMAC digest bound to the challenge ID, destination, and purpose. Keep the key outside the database; `digest_key_id` supports key rotation.
- Confirm a challenge is sent, unexpired, unconsumed, not invalidated, and under its attempt limit. Increment attempts and consume codes atomically to handle concurrent requests.
- Require the challenge destination to match the current account contact before setting that contact's verification timestamp. Changing a contact must clear its old verification and invalidate outstanding challenges.
- A successful signup challenge verifies only the selected contact. Activation and eligible role activation happen in the same transaction. OTP delivery alone never activates an account.
- The other contact remains unverified. Only verified contacts may be used for recovery. Login identifiers can locate the account, but possession of an unverified contact never proves account ownership.
- Pending registrations expire; the proposed 24-hour default is configurable by the registration service. Expiry does not delete rows automatically. Implement cleanup/restart handling so abandoned signup attempts do not reserve another person's contacts forever. Do not expose pre-registration data or accept an attacker-chosen old password when restarting registration.
- Hash high-entropy refresh tokens with SHA-256. Rotate them atomically under a session lock. Reuse of a consumed token revokes the entire session. Retain token history until the session expires; enforce both token and session expiry/revocation.
- Store signing keys outside the database. Check account and session status on protected operations; password reset, suspension, and logout must revoke the appropriate sessions.
- Enforce resend cooldowns, delivery limits, IP/contact rate limits, and generic login/recovery responses in the service. Table constraints do not provide these protections.
- Social login must verify the provider token and use `(provider, provider_subject)` as the unique identity. Link only after proving control of the existing account, never just by matching email. Collect required email/phone before inserting a completed social registration; never invent placeholder contacts.
- Separate account activation/contact verification from vehicle-owner and driver document approval.

Password/OTP endpoints, token issuance, and session handling are now implemented in `src/modules/auth`. The second migration adds shared `auth_rate_limits` counters. See [the API guide](AUTH_API.md) for current behavior, development-only delivery, and remaining cleanup/provider work. Real email/SMS delivery and social-provider integration are not implemented yet.

## Deletion and retention

User foreign keys restrict deletion so user records cannot accidentally disappear with related authentication records. Account closure is a state change. A later retention/anonymization process must explicitly handle related data and future booking/financial obligations. Deleting a session cascades to its refresh tokens only. Expired challenges and sessions need scheduled cleanup with agreed retention periods.

## SQL-first workflow

The initial SQL lives in `prisma/migrations/20261016000100_auth_foundation/migration.sql`. Apply it with Prisma's migration runner, then introspect using `prisma db pull` and generate the client. This executes the SQL while recording the migration exactly once; it does not require a shadow database.

Do not also paste an already-applied migration into DBeaver. Inspect tables there. Future SQL changes should be new versioned migration folders, followed by introspection. Never edit applied migration files or use resets on data that must be kept.

PostgreSQL CHECK constraints and timestamp triggers remain in the SQL migration even where Prisma cannot represent them. Preserve them in future migrations. A separate disposable shadow database will be needed if we later use `prisma migrate dev` to generate migrations.
