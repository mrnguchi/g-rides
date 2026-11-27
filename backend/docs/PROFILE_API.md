# Profile module

## Implemented

- Shared personal profile for customer, owner and driver: full name and Cloudinary photo.
- Individual email/phone verification indicators; contact verification does not imply identity approval.
- English/French preference and notification preferences saved in PostgreSQL.
- Owner public display name, city and introduction, restricted to active owners.
- Keyboard-aware mobile editor, image selection/cropping, removal, loading and retry states.
- Profile screens and shared navigation use the translation dictionary in `mobile/src/i18n/profile.ts`. Other app modules still need their text migrated; this is not a complete app translation.

## Database

Migration `20261017000100_profiles` adds `user_profiles`, `owner_profiles` and `media_cleanup_jobs`. Existing users are not duplicated or modified by the migration. Rows are created on the first save; existing accounts receive English and enabled notification defaults.

The SQL migration was applied to the local development database and Prisma was introspected afterward. On another environment run `npm run db:migrate`, then `npm run prisma:generate`. Do not rerun the SQL manually after applying the migration.

Only the photo HTTPS URL and Cloudinary public ID are stored. Files are stored in Cloudinary under `grides/profiles/<userId>/<randomId>`. No client-provided image URL or public ID is accepted.

## Endpoints

All routes require an active authenticated session and use its user ID.

| Method | Route (under `/api/v1`) | Input |
| --- | --- | --- |
| GET | `/profile/me` | None |
| PATCH | `/profile/me` | Optional `fullName`, `language` (`en`/`fr`), partial `notifications` |
| PATCH | `/profile/owner` | Optional `displayName`, `city`, `introduction` |
| POST | `/profile/photo` | Multipart `photo` file, maximum 5 MB |
| DELETE | `/profile/photo` | None |

Responses return the current profile. Notification keys are `bookings`, `reminders`, `payments`, `services`, `messages`, `vehicleDocuments`; unknown keys and non-booleans are rejected. Partial updates preserve other preferences.

Email, phone, roles, verification status and photo references cannot be changed through the profile PATCH endpoint. Email and phone remain read-only until the dedicated verify-before-replace flow is built. Identity status is explicitly `not_submitted` until the document review module exists.

## Cloudinary

Backend `.env` requires `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. Credentials never go to Expo. Missing credentials disable photo uploads without blocking account editing.

The backend decodes JPEG/PNG/WebP, rejects invalid or oversized images, limits decoded pixels, strips metadata, crops/resizes to 768×768 and re-encodes JPEG. Photo mutations are limited to 10 per account per hour. Database updates are serialized per user; failed uploads retain the previous photo.

Old photo deletion is queued transactionally and attempted after a successful save. Failed cleanup jobs remain for retry on the user's next photo mutation. Before production, add a scheduled worker to drain these jobs even when the user does not upload again. An upload whose response is lost before Cloudinary returns can also require storage reconciliation.

Car uploads can reuse the Cloudinary integration later, with separate vehicle ownership checks and image rules. Identity/licence documents are not uploaded through this public image endpoint.

## Verification

From `backend`:

```sh
npm test
npm run test:profile:integration
node scripts/check-cloudinary.cjs
```

The integration check uses temporary development database fixtures and mocked Cloudinary; it cleans up its own records. The Cloudinary smoke check uploads a tiny generated image and deletes it immediately using real credentials. Do not run these development scripts against production.

From `mobile`: `npm run test:auth` includes multipart requests surviving token refresh and an upload regression test against the installed Expo multipart encoder. Photo uploads use an `expo-file-system` File; plain `{ uri, name, type }` descriptors are rejected by this SDK's fetch implementation.

The profile editor separates gallery selection from saving. Its reusable `CircleLoader` animates only for loading/saving and respects reduced-motion settings; opening the gallery does not show a saving state.

On the phone, restart the backend and reload Expo, then:

1. Edit your name. Confirm the profile and dashboard update; log out/in and confirm it persists.
2. Choose a photo and confirm a local preview appears immediately. Tap Save changes to upload it; closing without saving discards the selection. Replace it or choose Remove photo and save. All role headers should reflect the saved change. A failed upload keeps the selection for retry.
3. Change Language to Français. Profile labels and navigation should change; restart the app and check persistence. Switch back to English.
4. Change two notification toggles in separate saves and confirm neither resets the other.
5. Check email and phone badges independently; the identity row must never infer verification from OTP.
6. With an approved owner membership, save the public introduction and reopen it.

## Next phases

Contact changes with verification, identity/licence uploads and review, security/session-management UI, saved addresses, payouts/payments, push delivery and translations of other modules remain separate work. Owner payout/location forms are still local previews. Currency remains XAF; there is no currency selector.
