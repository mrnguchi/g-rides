# Rental continuation and refresh — 23 October 2026

Update: the simplified handover/return flow approved afterward is now implemented. See [implementation and verification](RENTAL_HANDOVER_IMPLEMENTATION.md). The proposal below is historical; mandatory condition photos/checklists were explicitly removed from the agreed scope.

## Current boundary

The backend currently handles request, acceptance, payment and confirmation. Request submission queues an owner notice; acceptance queues a renter notice. Verified payment queues confirmation notices. These inbox/outbox events are implemented; device delivery must be tested separately with push enabled, registered device tokens and configured Expo credentials.

## Proposed next workflow (not implemented)

1. **Confirmed / awaiting pickup**: retain the reserved dates, payment receipt and agreed handover location. Notify both parties; offer messaging and directions.
2. **Handover**: both parties confirm the handover (for example, an owner-entered renter code), with timestamp, condition photos, fuel and mileage recorded. Starting the rental must be a server-authorized, idempotent action, not an automatic consequence of payment or clock time.
3. **Active rental**: display the agreed return time, support and return instructions. Any location sharing requires explicit permission. Extensions require owner approval, availability checks and payment for the extra period.
4. **Return**: notify both parties before the agreed time. Capture return condition, mileage and fuel, and obtain confirmation from both parties. A disagreement enters review instead of silently charging a customer.
5. **Completed**: finalize the receipt, deposit release/refund or reviewed adjustment, owner earnings and review prompts. Avoid declaring a deposit refunded before payment-provider confirmation.

Additional notifications: pickup reminder, handover confirmed, return reminder, extension requested/decided, return confirmed, deposit/refund update. Timing, cancellation/no-show rules, dispute handling and payout timing still need product decisions.

## Implemented refresh changes

- One in-memory rental store serves all screens for the signed-in account. Switching accounts clears it and rejects late responses from the previous session.
- Automatic foreground refresh interval: two minutes, previously 30 seconds. Returning to the app only reloads rental data if stale. No background app polling; payment reconciliation remains a backend responsibility.
- Manual pull-to-refresh bypasses freshness and coalesces overlapping requests. Existing content stays visible during loading and on errors.
- Pull controls: customer Home's inner scroller below the search/header, Explore cars, Activity, owner Dashboard, Bookings and Fleet. Spinner state belongs to the pulled screen; background updates do not show an Updating label.
- Notification inbox refresh: two minutes while foregrounded, with freshness checks on resume. Received pushes still trigger immediate refresh. Successful push registration is reused for ten minutes; token changes force re-registration.
- Mutations update shared state from API responses. Existing explicit refresh calls after actions still bypass the cache freshness window.

This is a session cache, not offline persistence. A rental refresh still fetches the account's applicable collection pages (up to five collections for an owner), so query cost depends on pagination. Resource-specific invalidation, delta feeds and push-driven updates are possible follow-ups as usage grows.
