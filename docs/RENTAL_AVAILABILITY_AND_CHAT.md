# Rental availability and booking conversations

Implemented 24 October 2026.

## Availability

The API derives the current state from the listing, account, reservations, and handover records. A verified submission alone does not mean a car is available.

| State | Meaning |
| --- | --- |
| Available | Published by an active owner, without a current reservation or unfinished physical rental. |
| Reserved | An accepted/payment-pending or paid booking covers the current time, before physical handover. |
| Rented | Handover started; return is pending, or the owner reported a problem. This remains true after the scheduled end. |
| Unavailable | Listing or owner is inactive, or the verified submission has no published listing. |

- Pending requests do not reserve dates. Acceptance reserves the interval; payment confirms it.
- Future reservations do not mark the car rented today. Submission and acceptance both check date overlap. PostgreSQL also enforces non-overlapping reservations.
- Unresolved payment attempts keep their reservation until reconciled; existing expiry processing does not free a potentially paid booking.
- Overdue unfinished rentals block new requests/acceptance. A second physical handover is blocked while any previous rental remains active, returning, or disputed.
- Both return confirmations release the reservation atomically, including unused booked dates after an early return. This does not change payment/refund amounts.
- A dispute does not release the car automatically. Administrative dispute resolution remains a separate workflow.
- Current-state UI uses the existing two-minute account cache and pull-to-refresh. Handover actions refresh it immediately. The server checks remain authoritative even when a client has stale data.

## Rental conversations

The rental-detail owner button and owner booking-detail renter button open the same persisted conversation, keyed by rental ID. The header uses the actual participant profile and that rental's vehicle and dates.

- `GET /api/v1/rentals/requests/:id/messages`: newest 50 messages, with `before=<message UUID>` for earlier history.
- `POST /api/v1/rentals/requests/:id/messages`: text plus a client UUID. Repeated sends with that UUID return the same message.
- Only the booking's owner and renter can read or send. Messages in another rental are excluded even for the same pair of users.
- Maximum 4,000 characters, whitespace-only messages rejected, authenticated rate limits applied.
- Foreground polling every five seconds only while the conversation is open; background polling stops. No simulated delivery/read statuses.
- Text is retained on uncertain send; retry uses the same key while the screen remains mounted.

This connects the two booking entry points. The general demo messaging inbox, message push notifications, attachments, read receipts, and calls have not been migrated by this change.

## Verification

`node scripts/check-handover-flow.cjs` uses isolated development fixtures to verify lifecycle transitions, current/future/overdue availability, release on completion, second-handover protection, authorized chat access, rental isolation, and concurrent duplicate send retries. Fixtures are removed afterwards. No gateway calls are made.

Migration: `20261024000100_rental_availability_chat`. Restart the API after building; refresh Activity/Bookings/Fleet to replace cached responses.
