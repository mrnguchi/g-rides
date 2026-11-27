# Rental request backend

Implemented 20 October 2026. The database migration is
`20261020000200_rental_requests`. Mobile rental screens now use these APIs; see
[mobile wiring and push setup](MOBILE_RENTAL_API.md) for scope and device setup.

## Lifecycle and rules

```text
requested -> awaiting_payment -> confirmed
          -> declined
          -> canceled (customer, before acceptance)
          -> expired
awaiting_payment -> expired (only when no unresolved or successful payment exists)
```

- Owner response: `RENTAL_RESPONSE_HOURS=24`.
- Payment after acceptance: `RENTAL_PAYMENT_MINUTES=60`.
- Both deadlines are capped at pickup time. The expiry worker runs every 30 seconds;
  decision/payment endpoints enforce deadlines immediately, without waiting for it.
- Timestamps must contain a timezone; database connections use UTC.
- Rentals must start in the future, with a maximum duration of 90 days. Pricing
  uses whole 24-hour days rounded up; rates and totals are integer XAF.
- Only an active owner role can publish listings or process requests. The mobile
  development profile switch does not grant this backend permission.
- Self-drive requires an approved licence valid through the return date, checked
  at submission and acceptance. Chauffeur rentals do not require a licence.
- Pickup copies the listing location; delivery saves the selected address and pin.
  These are handover locations, not live renter tracking.
- Prices, location and vehicle details are snapshotted at submission. Later listing
  edits do not change the quote. Total includes rental, chauffeur, delivery and deposit.
- Requests may compete for dates, but only one overlapping reservation can be accepted.
  Listing row locks serialize acceptance; a PostgreSQL exclusion constraint also
  prevents overlapping `awaiting_payment` and `confirmed` reservations.
- Submission retries with the same UUID key and details return the same request.
  Reusing the key with changed details returns 409. A renter cannot open another
  pending request for the same listing. Decision/cancel retries are idempotent.
- Acceptance creates exactly one payment obligation in the same transaction.
  Verified payment settlement confirms the rental and records notifications atomically.
- An unknown wallet outcome retains the reservation. Expiry never frees the vehicle
  while an unresolved payment could still succeed. Existing payment reconciliation
  and increasing polling delays continue to apply.

## API

All paths below are relative to `/api/v1`, require a Bearer session, and enforce
ownership. Lists accept `offset` (default 0) and `limit` (default 20, maximum 50).

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/rentals/listings` | Published listings from active owners |
| GET | `/rentals/owner/listings` | Owner fleet |
| POST | `/rentals/owner/listings` | Create a listing; requires valid `catalogModelId` and `modelYear` |
| PUT | `/rentals/owner/listings/:id` | Replace listing fields |
| POST | `/rentals/requests` | Submit a customer request |
| GET | `/rentals/requests` | Customer requests |
| GET | `/rentals/owner/requests` | Owner request inbox |
| GET | `/rentals/requests/:id` | Details, available only to its renter and owner |
| POST | `/rentals/requests/:id/decision` | `{ "decision": "accept" }` or `"decline"` |
| POST | `/rentals/requests/:id/cancel` | Cancel a pending customer request |

Example listing body:

```json
{
  "title": "Toyota 4Runner",
  "dailyRate": 45000,
  "deposit": 25000,
  "chauffeurDailyFee": 15000,
  "deliveryFee": 3500,
  "address": "Bonaberi, Douala",
  "latitude": 4.08,
  "longitude": 9.67,
  "specs": { "transmission": "Automatic", "seats": 5, "airConditioning": true },
  "status": "published"
}
```

Optional `imageUrl` must be HTTPS. Omitted/null driver or delivery fee disables that
option; zero means offered free. Only curated spec keys and values are accepted.
Listing responses currently use database snake_case fields; request responses use
camelCase, including `vehicle`, `pricing`, `handover`, deadlines, `paymentId` and
`paymentState`. Lists return arrays; notification inbox returns an object.

Example request body (replace IDs and dates with real future values):

```json
{
  "listingId": "listing-uuid-v4",
  "idempotencyKey": "client-generated-uuid-v4",
  "startsAt": "2026-11-01T09:00:00+01:00",
  "endsAt": "2026-11-03T09:00:00+01:00",
  "drivingOption": "chauffeur",
  "fulfillment": "delivery",
  "handover": { "address": "Selected delivery point", "latitude": 4.05, "longitude": 9.7 },
  "message": "Optional pickup details"
}
```

For pickup, omit `handover`. The client must retain its idempotency key through a
timeout/reconnect. Do not send prices, owner IDs or status. Use `paymentId` with the
existing payment endpoints after acceptance. Reload request details on reconnect
and when opening a notification; its saved status is authoritative.

## Notifications

The same transaction saves an inbox entry and an outbox event for:

- New request: owner.
- Acceptance/decline: customer.
- Customer cancellation: owner.
- Request/payment deadline expiry: both parties.
- Verified payment and booking confirmation: both parties.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/notifications` | `{ items, unread }`, paginated |
| POST | `/notifications/:id/read` | Mark own notice read |
| POST | `/notifications/devices` | `{ "token": "ExpoPushToken[...]", "enabled": true }`, returns device ID |
| DELETE | `/notifications/devices/:id` | Disable own device |

Push is disabled by default (`PUSH_ENABLED=false`). To enable it, configure the
Expo project's platform credentials, obtain a device token from the mobile app,
register it against the signed-in session, and enable the backend worker. Set
`EXPO_ACCESS_TOKEN` if Expo push access-token security is enabled. The app must
handle notification taps using `notificationId`, `rentalId` and `workspace`.

Inbox records persist even when push is disabled or profile preferences disable
bookings/payments alerts. Push delivery checks those preferences and the active
session, suppresses obsolete notices, retries transient errors with increasing
delays, checks Expo receipts after 15 minutes and disables invalid device tokens.
Multiple workers claim jobs through database leases. Event/device uniqueness
prevents ordinary duplicate jobs; an ambiguous transport timeout can still cause
a repeated push, so the app should deduplicate by `notificationId`. A successful
receipt confirms provider handoff, not that the person saw the notification.

## Verification and remaining work

`npm run test:rentals:integration` builds and exercises HTTP validation and real
PostgreSQL transactions using generated fixture accounts. CamPay and Expo
transports are fakes: it sends no payment request or push. It removes its fixture
records in `finally`. Use a development database.

Coverage includes authorization, licence requirement, duplicate submissions,
snapshot pricing, competing acceptances, payment settlement, deadline expiry,
unknown-payment protection, cancellation, inbox/read counts and push receipts.

Still separate work: real-device push credentials/testing; complete fleet
media/document persistence and publication review; reminder scheduling and the
other events in `NOTIFICATION_EVENTS.md`; post-acceptance cancellations/refunds;
pickup/return lifecycle; operational reconciliation tools. No live payment or
real-device push test has been performed by this integration check.
