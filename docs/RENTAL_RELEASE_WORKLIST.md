# Rental release worklist

Assessment and first changes: 12 November 2026.

## Applied

- Discover distance control lives in Filters. Location search stays compact.
- Rental details use the lifecycle card for confirmed, active and completed status; repeated status panels are removed.
- Footer actions scroll directly to handover, return or receipt on the current screen.
- Removed the completed-rental rating prompt that saved only local screen state.
- Owner dashboard shows actual paid booking charges, excluding deposits, rather than mock earnings or a fabricated available balance.
- Owner payment history lists paid API bookings. This represents gross collected charges, not net earnings or withdrawable funds. Payout accounting is required before displaying a wallet balance.

## Next implementation batches

1. **Messaging:** replace the general mock inbox with rental conversations, server unread counts, real support destination and message notifications. Preserve participant authorization and per-rental context. Verify account switching clears cached data.
2. **Operational rental controls:** staff review UI for vehicle/licence approvals, dispute resolution with audit records, post-acceptance cancellation policy and server-controlled refund workflow. No automatic damage deductions.
3. **Payment readiness:** real demo collections for both networks, callback/reconnect/late-success checks, reconciliation queue and alerts. Implement owner ledger and payouts before enabling withdrawal.
4. **Identity delivery:** implement production email/SMS verification and password recovery delivery, with provider failure handling and rate limits.
5. **Maps:** Google Cloud project and restricted keys, shared Google provider in development builds, place suggestions and routes. Server-side radius/filter pagination as inventory grows. Do not add live tracking until its permissions and operational purpose are defined.
6. **Rental reminders and reviews:** state-aware pickup/return reminders, persistent verified-rental reviews and aggregate ratings. Avoid asking users to repeat already completed actions.
7. **Vehicle drafts:** persist partial form progress and upload recovery; show missing requirements before submit.
8. **Release operations:** stable API hosting, migrations, backups/restore check, monitoring and a two-account device test covering request through receipt and failure recovery.

## Product direction

- Activity is the renter's rental hub; booking-related notifications open its rental detail.
- Owner dashboard prioritizes requests, handovers and returns requiring attention.
- Offer one stage-specific rental action; message and car details remain secondary.
- Keep unfinished extra services clearly unavailable until their backend workflows are ready.

This list records remaining work, not release certification. Device push delivery, live payment collection and payout readiness require separate evidence.
