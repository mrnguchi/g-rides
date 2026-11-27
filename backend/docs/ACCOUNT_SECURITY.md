# Password and security

The shared profile screen is connected for customers, owners and drivers. No database migration is needed: this uses the existing password credentials, sessions and verification challenges.

## Authenticated API

All routes are under `/api/v1/auth/security`, require a bearer token and return `Cache-Control: no-store`.

| Method | Path | Body / behavior |
| --- | --- | --- |
| POST | `/password` | `{ currentPassword, newPassword }`; new password 8–128 characters |
| GET | `/sessions` | Active sessions belonging to the current user, including current-session marker and timestamps |
| DELETE | `/sessions/:id` | Revoke another session owned by the user |
| DELETE | `/sessions/others` | Revoke all sessions except the current one |
| POST | `/contact/request` | `{ channel: "email" | "phone" }`; sends to the existing, unverified contact only |
| POST | `/contact/verify` | `{ challengeId, code }`; six-digit code scoped to `verify_contact` and the authenticated user |

Password changes check the current Argon2 password, require a different new password, and revoke other sessions atomically. The current session remains active. Outstanding recovery codes are invalidated. User-row locking and a credential snapshot comparison protect against racing resets/changes. Sensitive mutations recheck the current session after acquiring the lock.

Revocation takes effect on both access-token checks and refresh requests. The current session cannot be revoked from the device list; the existing profile Log out action handles that. Unknown or foreign session IDs return 404.

Session activity is recorded at most every five minutes, without extending expiry. Device names, IP geolocation and OS models are not currently stored; the UI labels unrecognised entries “Other session” and shows their actual sign-in and last-activity timestamps. Do not invent device information from these dates.

## Verification and recovery

Normal login still uses email/phone and password. Contact verification does not enable mandatory login OTP. Already verified contacts have no verify button. Challenges retain the existing ten-minute lifetime, five-attempt limit, resend cooldown and hourly sending limit. Wrong-code attempts commit; used, expired, replaced, wrong-purpose and foreign-user challenges are rejected.

OTP delivery remains the configured local development delivery. Codes appear in the backend development delivery output, not in the app. Production email/SMS delivery still needs providers.

Forgot password reuses the existing request-code → verify-code entry → reset-password screens and endpoints. Recovery codes are consumed together with the new password. Recovery revokes every session, including the current one, then returns the app to login. This differs intentionally from changing a password with a known current password.

## Mobile

Profile → Password & security opens a shared keyboard-aware sheet with show/hide password controls, circular loading indicators, confirmation prompts for revocation and contact verification status. Session data can be refreshed and reloads when the app returns to the foreground. No passwords, OTPs or session lists are persisted locally by this component.

## Checks

`npm run test:security:integration` uses isolated database fixtures and removes them afterward. It verifies authentication, session ownership, single/all-other revocation, current-session preservation, old-token rejection, password validation, recovery-code invalidation, contact verification, wrong-code attempt persistence and code resend/replay protection. Delivery and throttling are mocked in this flow test; the existing auth tests cover throttling/OTP primitives.

Phone smoke check: change the password with an incorrect current password, then a valid one; sign in on a second client and revoke that session; verify the remaining contact using the locally delivered code; complete recovery and confirm that login requires the new password. Also check keyboard scrolling, cancellation and error recovery. No small styling change requires a build or lint run; authentication changes warrant the integration checks.
