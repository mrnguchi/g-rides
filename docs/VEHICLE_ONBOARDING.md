# Owner vehicle onboarding

## Implemented flow

Add vehicle now has three sheets: **Details & pricing**, **Documents**, and **Vehicle location**. The last sheet uses the map to select a pickup point or the owner's current location. The map's initial centre is not an accepted pickup point; owners must confirm a selection. Location permission denial leaves manual map selection available. If address lookup fails, coordinates are retained with a coordinate label.

New drafts require `dailyRate` (whole XAF, 1–10,000,000) and `pickup` (`address`, `latitude`, `longitude`). Both are validated by the backend, stored in the vehicle details JSON, and included in the retry fingerprint. No schema migration is required. Previously saved vehicles retain their existing data; no price or pickup point is invented for them. Restart the backend after this update so its validation accepts the new fields.

1. Owner chooses catalogue identity/year, registration, category, mileage, specifications, 1–10 photos, and four documents.
2. The backend saves an `owner_vehicles` row with `uploading` status before any Cloudinary upload.
3. Files upload one at a time, with progress shown in Add vehicle. Each file is independently recorded in `owner_vehicle_files`.
4. The backend verifies every expected photo and registration/insurance/roadworthiness/identity slot exists, then atomically changes the status to `pending_verification`.
5. The sheet closes only after the backend confirms submission. Fleet data comes from the server, not a local optimistic vehicle.

An interrupted submission appears in Fleet as **Upload incomplete**. Open it and choose **Continue** to upload missing slots and submit. Completed slots are immutable and skipped on retries. This works after an app restart without retaining local photo/document paths. To retry while the original form remains open, press Submit vehicle again.

## API

All paths below are under `/api/v1/rentals/owner/vehicles`, require an authenticated active owner, and enforce per-vehicle ownership.

| Method | Suffix | Purpose |
|---|---|---|
| POST | `/` | Create/retrieve an idempotent upload draft |
| GET | `/?limit=50&offset=0` | Paginated saved vehicles, including incomplete uploads |
| GET | `/:id` | Refresh file slots and submission state |
| PATCH | `/:id` | Update owned vehicle details, price and pickup; retain file slots and review status |
| POST | `/:id/files/:slot` | Multipart `file`, maximum 10 MB |
| POST | `/:id/submit` | Validate completeness and submit for verification |
| GET | `/:id/files/:fileId/access` | Owner-only, two-minute signed file access |

Slots are `photo-0` through `photo-9` (bounded by the saved photo count), `registration`, `insurance`, `roadworthiness`, and `other` (national ID/passport).

Metadata includes `catalogModelId`, `modelYear`, `registration`, `category`, optional `mileageKm`, `specs`, `photoCount`, and a UUID `idempotencyKey` on creation. The same catalogue/spec validation used by rental listings is applied on the server.

## Storage and retries

- Uses backend `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`. No secret is included in the mobile app.
- Cloudinary authentication was checked successfully with the read-only Admin API ping. No user files were uploaded by that check.
- All pre-verification assets use authenticated raw storage under `grides/vehicles/<owner>/<vehicle>/`. Identity and registration documents never get public delivery URLs.
- Fleet responses contain short-lived photo access links and document metadata only. Document links are minted when the owner opens a file.
- JPEG/PNG/WebP images are decoded, rotated and re-encoded with metadata stripped. PDFs must be readable, unencrypted, 1–4 pages, without scripts, forms or embedded files. Actual bytes are inspected rather than trusting extensions/MIME headers.
- Unique owner/idempotency-key and owner/registration constraints prevent duplicate vehicle rows. Plate labels are trimmed, uppercased and repeated whitespace collapsed; cross-owner registration verification remains part of review.
- A deterministic Cloudinary ID includes vehicle, slot and source-content hash. `overwrite:false` supports retry after an upload succeeds but a DB response/commit is lost. File-slot and submission writes are serialized by a vehicle-row lock.
- The mobile key is account-scoped and stored in SecureStore before creation. Reusing a key with different metadata is rejected. A lost final-submit response can be retried without a duplicate.
- Uploaded drafts are retained for resume. There is no automatic deletion of abandoned drafts in this change. A Cloudinary upload completed immediately before a DB failure can remain unreferenced until the identical upload is retried; retention/cleanup policy is a separate operational task.

## Verification boundary

### Manual development publication

`node scripts/dev-publish-vehicle.cjs <vehicle-uuid> --publish` manually verifies one submitted vehicle in a non-production database and creates its published rental listing with the same ID. It requires an active owner, saved price/pickup and all required uploaded file slots. It is idempotent, records `developmentVerification` in the vehicle JSON, and uses an explicit **0 XAF test deposit**. This is a development override, not evidence of document authenticity or a production approval workflow. The GLK-Class test vehicle `1c07c02d-3369-4abc-adef-6755aa40396c` was published this way on 2026-10-22 using its saved 20 XAF daily price. Private documents remain private.

Verified vehicle detail edits synchronize the linked listing's identity, specifications, price and pickup in the same transaction; existing rental requests retain their own snapshots. Fleet rendering deduplicates the onboarding record and published listing.

Submitting is **not approval**. These vehicles are not inserted into the published rental marketplace and cannot be booked yet. Approval, correction/rejection handling, and conversion to a rental listing with price/pickup terms still need their own review workflow. Pending and incomplete submissions expose Edit for catalogue identity, registration, category, mileage, price, specifications and pickup. Updates are ownership-checked, validated and serialized with submission through a row lock. They retain the original creation fingerprint, uploaded files and review status. Incomplete vehicles also expose Continue upload. Replacement of existing uploaded photos/documents is not supported by this detail-edit endpoint.

The dedicated catalogue image continues to be used on cards. Owner-uploaded photos appear in Gallery. Existing rental listings retain their existing edit API. Customer personal-garage records are outside this owner-onboarding change.

## Setup and checks

Migration: `20261021000200_vehicle_onboarding` (applied to the development database). Prisma client regenerated. Backend and mobile TypeScript checks passed. No application build or test suite was run; an end-to-end upload from the phone remains to be checked.

Restart the backend to register the new routes, then reload the mobile app. Optional read-only credential check from `backend`:

```powershell
node scripts/check-cloudinary-auth.cjs
```

Cloudinary references: [Upload API](https://cloudinary.com/documentation/image_upload_api_reference), [authenticated access and expiring links](https://cloudinary.com/documentation/control_access_to_media).
