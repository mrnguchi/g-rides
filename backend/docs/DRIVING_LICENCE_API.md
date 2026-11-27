# Driving licence submission

Implemented 18 October 2026. This is the customer document-submission and reviewer API foundation. The customer supplies **files only**; there are no manual licence-number, name, or expiry fields in the app.

## Customer flow

Profile → Driving licence → Photos or PDF → Submit for review.

- Photos: front and back, selected from the gallery or camera. Preview, replace or remove locally before submission. Both sides are required.
- PDF: one file containing both sides, 1–4 pages. The selection shows its filename and size; local PDF page rendering is not included. Submitted PDFs open using a short-lived link in the device browser.
- Maximum 10 MB per input file. JPEG, PNG and WebP images are decoded and re-encoded as JPEG without cropping or EXIF metadata. PDFs are parsed; encrypted, malformed, interactive and oversized documents are rejected.
- Selecting a file never starts an upload. Only Submit for review uploads files and shows the submission spinner.
- Statuses: `not_submitted`, `under_review`, `approved`, `rejected`, `expired`. Approval comes only from a reviewer. Rejected customers see the reason and can resubmit. Approved customers can submit a renewed licence; that replacement becomes the current submission and needs a new review.
- Expiry is based on the printed date in Cameroon (UTC+1); the licence is valid through that date.
- The customer profile no longer shows a separate Identity verification row. Driver/owner identity workflows are unchanged.
- The screen explains the self-drive requirement. **Booking eligibility enforcement must be connected when the real rental-booking backend is implemented.** This module does not make the existing demo booking flow authoritative.

## Routes

All paths start with `/api/v1/licences`. All require a current bearer token and return `Cache-Control: no-store`.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/me` | Current user's latest submission/status |
| POST | `/me` | Multipart `front` + `back`, or multipart `pdf`; no text fields |
| GET | `/files/:id/access` | Owner or authorised reviewer receives a signed link valid for 120 seconds |
| GET | `/review-queue` | Authorised reviewers only; oldest 50 pending submissions, excluding their own |
| PATCH | `/:id/review` | Authorised reviewer decision; cannot review own document |

Approval body:

```json
{ "decision": "approved", "expiresOn": "2030-12-31" }
```

Rejection body:

```json
{ "decision": "rejected", "reason": "The back photo is blurred. Please upload a clearer image." }
```

Approval requires a real, unexpired date read from the document. Rejection requires a meaningful reason (5–500 characters). Already reviewed submissions cannot be changed through this route. Concurrent decisions use a conditional update so only one succeeds.

## Storage and database

- SQL-first migration: `20261018000100_driving_licences`. Applied locally, then introspected into Prisma.
- `licence_submissions`: revision history, review outcome, reviewer, timestamps and expiry.
- `licence_files`: storage ID, side, MIME type and byte size. No public document URL.
- `licence_reviewers`: explicit staff permission. Customer, owner and driver roles do not grant it.
- `licence_upload_cleanup`: durable jobs created before upload, removed atomically when the database submission succeeds. A worker retries abandoned uploads every 15 minutes after a one-hour grace period.
- Cloudinary resource type `raw`, delivery type `authenticated`, unique IDs under `grides/licences/`. Credentials stay in the backend environment.
- A partial unique index and user-row lock prevent multiple pending submissions. Failed uploads leave no submitted record. Failed cleanup is retried.
- Viewing links are bearer capabilities: anyone holding one can use it until it expires. Do not log or persist them. Ownership is checked before issuing a link. An opaque ID is not treated as authorization.

## Reviewer setup

No real account is automatically granted review permissions. A trusted database administrator can provision an existing staff account using its verified UUID:

```sql
INSERT INTO licence_reviewers (user_id)
VALUES ('REPLACE_WITH_STAFF_USER_UUID')
ON CONFLICT DO NOTHING;
```

The account must still be active and authenticated. Use its token with the queue, file-access and decision routes. A dedicated staff review UI and notification delivery are separate follow-up work; they are not part of this customer screen.

## Verification

```bash
npm test
npm run test:licence:integration
npm run test:licence:storage
```

Integration uses temporary database fixtures and mocks only Cloudinary transport; it checks real authentication, file parsing, access controls, review, resubmission, expiry and cleanup. The storage check uploads a synthetic PDF to the configured Cloudinary account, verifies unsigned and expired links are denied, verifies the signed download and deletes the file. It never uploads a real licence or prints credentials/links.

Mobile: `npm run test:auth` includes the installed Expo multipart encoder regression test for photo/PDF licence uploads. Run `npx tsc --noEmit` and an iOS export before release.

## Phone check

1. Restart the backend with `npm run start:dev` from `backend` and Expo with `npx expo start -c` from `mobile`.
2. Sign in, open Profile → Driving licence, and select front/back photos. Verify both previews, replace/remove, then submit. Check that the spinner appears only on submission.
3. Reopen the sheet and verify `Under review`. Files should open; a second submission is blocked while pending.
4. Use the reviewer routes to reject the fixture and verify the reason appears. Resubmit as PDF, approve, then verify the approved status. Refresh status or reopen the sheet after a reviewer action.
5. Check French, cancellation, camera permission denial, a file larger than 10 MB, and lost network connectivity. A lost successful response is reconciled against the server before allowing a retry.

## Before public launch

Agree on document retention/deletion and reviewer audit/access policies; historical revisions are currently retained. Add a staff review workspace and secure notification delivery. PDF structural checks are not a malware scanner: add scanning/quarantine before opening submissions to the public. Connect approved/unexpired licence checks to self-drive booking authorization, without requiring a licence for chauffeur bookings.
