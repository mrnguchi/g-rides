# CamPay demo payment foundation

## Configured and verified

Demo API: `https://demo.campay.net`. Only demo is allowed by environment validation.
Credentials stay in `backend/.env`; never place them in Expo/public environment variables.

On 20 October 2026, `npm run campay:verify-auth` successfully checked:

- Application username/password token issuance.
- Authenticated balance access with that issued token.
- Authenticated balance access with the permanent token.

The script does not print tokens or balances, and does not initiate payments.
`CAMPAY_APP_ID` is not an authentication header: CamPay uses `Authorization: Token …`.

## Dashboard callback setting

Set the CamPay application callback method to **POST**, with this URL:

```text
https://urging-obsessed-smashing.ngrok-free.dev/api/v1/payments/campay/callback
```

The dashboard setting has **not** been changed automatically.
Keep the backend and ngrok running during development. A closed mobile app does
not stop backend polling; shutting down the development computer does.
After a backend restart, persisted due jobs resume.

CamPay supplies a `signature` JWT in the JSON callback. The API requires HS256 and
the configured application webhook key. It then retrieves the transaction using
the application's API token. Only matching reference, external reference, amount,
currency, collection endpoint, wallet phone and operator can settle an attempt.
The callback's amount/status/message are not trusted.

## Database and API

Migration `20261020000100_payments` adds:

- `payment_obligations`: server-approved rental amount, payer and booking reference.
- `payment_attempts`: idempotency key, immutable wallet details, gateway reference,
  outcome, durable poll scheduling and worker lease.
- `payment_events`: deduplicated verified provider status observations.

Authenticated endpoints:

- `GET /api/v1/payments/:obligationId`: retrieve persisted status on reconnect.
- `POST /api/v1/payments/:obligationId/attempts`: body:

```json
{
  "idempotencyKey": "a-new-uuid-v4",
  "phone": "237677777770",
  "method": "MTN"
}
```

`method` is `MTN` or `ORANGE`. No amount is accepted from the mobile app.
Reuse the same key when retrying a lost HTTP response. Reusing a key with different
details is a conflict. A different key/device/operator still returns the existing
unresolved payment instead of charging again.

The obligation row lock serializes initiation. A database partial unique index
also prevents two unresolved attempts. CamPay receives the attempt UUID as its
idempotent `external_reference`. Payment success and obligation settlement commit
together; successful attempts cannot be downgraded.

## Booking integration boundary — still required

The current rental records and booking approvals in mobile are mocks. There is
deliberately **no public API to create a payment obligation or supply its amount**.
Consequently those mocks cannot trigger a charge. No live collection has been
tested and the mobile payment sheet remains a preview.

When implementing the owner's approval flow:

1. Persist the real booking, authenticated renter, approved price and expiry.
2. In the approval transaction, create one obligation for that booking from the
   server's price calculation. Replace the unique booking reference with a real
   booking foreign key when the booking schema is introduced.
3. Return the obligation ID in the customer's rental details.
4. Wire the mobile sheet to the attempt endpoint, persist/reuse the idempotency
   key, and retrieve the obligation on resume/reconnect.
5. Use the returned provider `ussdCode` rather than assuming an Orange dial code.
6. Test an actual demo collection, dashboard callback delivery and device
   reconnection before enabling payments for users.

Rental acceptance now creates the obligation, and verified settlement confirms
the rental in the same transaction. Deadline expiry uses the obligation lock and
retains reservations with unresolved payments. Post-acceptance cancellation and
refunds still need their own workflow. See [Rental request backend](RENTAL_REQUEST_BACKEND.md).
Late successful payments against void/already-paid obligations are recorded with
`settlement_review`; they must not silently approve a canceled booking.

## Recovery rules

- A collect timeout, malformed response or unavailable provider is **unknown**,
  never proof of failure. No automatic collect replay occurs.
- If the reference was lost, the callback can recover it through the external
  reference. After two minutes without a reference, the attempt becomes `review`
  and remains locked. It requires callback recovery or operator reconciliation;
  there is no documented lookup by our external reference in this integration.
- Known references are polled with increasing delays (10, 20, 40, 80 seconds,
  continuing up to 30 minutes, with 0–4 seconds jitter). A five-second worker
  checks only due database rows; it does not call CamPay every five seconds.
- Leases and `FOR UPDATE SKIP LOCKED` coordinate multiple instances.
- Final outcomes stop polling. After 24 hours unresolved payments carry
  `reconciliation_required` and continue low-frequency status checks.
- Only verified `FAILED` allows an explicit new attempt. `successful` is permanent.
- Closing a sheet does not cancel the wallet request. There is no cancellation
  endpoint because provider cancellation has not been established.
- Provider errors are not sent verbatim to customers. Currently verified failure
  maps to `provider_declined`; more specific mappings need documented provider
  reason codes. No PINs or raw callback payloads are stored.

Production rollout still needs mobile booking API wiring, operational alerts and
a reconciliation/refund workflow, actual callback delivery tests, and live
credentials/configuration review. This implementation intentionally accepts only
the demo gateway.

## Verification

`npm run test:payments:integration` uses real PostgreSQL transactions with a fake
gateway; it never calls CamPay. It requires a development database with no payment
attempts, creates isolated fixture records and removes only those records.

Covered: concurrent keys/devices, payload conflicts, wrong-user access, missing
obligations, invalid signatures, callback body tampering, mismatched amounts,
duplicate callbacks, success monotonicity, lost collect response recovery,
worker leases, backoff and explicit retry after confirmed failure.

Official contract checked:
[CamPay API](https://documenter.getpostman.com/view/2391374/T1LV8PVA),
[CamPay SDK](https://github.com/CamPay/campay-python-sdk).
