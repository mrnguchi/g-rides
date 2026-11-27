# Handover, return and payment UI — 23 October 2026

## Implemented

- `POST /api/v1/rentals/requests/:id/handover`, body `{action: 'handover' | 'return' | 'report', problem?: string}`.
- Only the two rental participants can act. The backend derives owner/renter from the authenticated user, never from a client role.
- A confirmed booking and paid obligation are required. Handover opens at the booked pickup time. Both confirmations start the rental; no checklist, photos or condition attestation is required.
- Either participant can confirm return first. Owner action is **Accept return**; renter action is **Confirm return**. Both confirmations complete the rental. Their original timestamps are retained on retries.
- Only the owner can report a problem, while the rental is active or awaiting the second return confirmation. A 10–1,000 character description is required. Reporting pauses completion. No automatic charge, dispute resolution or refund is triggered.
- Every transition locks the rental row. Lifecycle data, final receipt and notification jobs commit together. Duplicate actions return current state without generating duplicate events or changing receipt timestamps.
- Completion stores an immutable receipt snapshot with original booked dates/charges, actual handover/return timestamps and total paid. Both workspaces display it and can share a text receipt. Deposits say **Refund not confirmed** or **No deposit**; no unverified refund claims.
- Owner booking details and renter rental details expose the shared handover component. Active and completed rentals appear in the appropriate Activity/Bookings groups.
- Main payment screens no longer display payment/reference IDs. Success uses a reduced-motion-aware animated check, booking confirmation, car/pickup summary, amount paid and **View rental**. Result sheets use the consistent 88% screen-height layout with scroll overflow.
- Payment-initiation errors use safe customer-facing descriptions. Existing unknown-payment and duplicate-payment protections are retained.

## Storage and notifications

Migration `20261023000100_rental_handover` adds `rental_handovers`. Payment/reservation status remains separate from physical lifecycle (`awaiting_handover`, `active`, `return_pending`, `disputed`, `completed`). The original booked reservation interval remains unchanged, including after an early return; no extra charges are computed from delayed confirmation.

First confirmations notify the other party; rental start/completion notify both. An owner report notifies the renter. Push dispatch recognizes the new events and skips obsolete lifecycle prompts. Device receipt still requires push configuration and permissions; backend tests do not send real device pushes.

## Checks and boundaries

- Six transition unit tests cover either confirmation order, idempotency, premature return, reporting permissions and disputed completion protection.
- `node scripts/check-handover-flow.cjs` exercises real database ownership/payment checks, concurrent confirmations/retries, immutable receipts, notification counts and owner-only reports using isolated fixtures, removed in `finally`.
- Production support/dispute resolution, damage charges, automated refunds, owner payouts, extensions and reminders are separate workflows. This change records and displays reported problems, with support guidance; it does not decide them.
- Visual layout, gestures and actual push delivery still require device testing.
