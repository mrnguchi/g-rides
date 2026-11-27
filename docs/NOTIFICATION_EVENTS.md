# Rental notification plan

Agreed product scope, 20 October 2026. This is a notification specification, not
a claim that push delivery or the listed workflows are implemented.

Implementation update: request submission, acceptance, decline, pending
cancellation, expiry and verified payment now save notification inbox entries
and queued push jobs. Push transport remains disabled until device registration
and Expo credentials are configured. The remaining events below are still planned.
See [Rental request backend](RENTAL_REQUEST_BACKEND.md) for endpoints and boundaries.

## Booking requests

| Event | Customer | Owner | Tap destination |
| --- | --- | --- | --- |
| Request successfully submitted | In-app confirmation | Push: New booking request | Request details |
| Owner accepts | Push: Request accepted — complete payment | In-app confirmation | Request/rental details |
| Owner declines | Push: Request declined | No push | Request details |
| Customer cancels pending request | In-app confirmation | Push: Request canceled | Request details |
| Request expires unanswered | Push: Request expired | Push: Request expired | Request details |
| Pending request needs attention | No push | Push: Review your booking request | Request details |

Acceptance means the owner has approved the request; it does not mean payment
has succeeded. Keep approval, payment and rental confirmation distinct.

## Payments

| Event | Customer | Owner | Tap destination |
| --- | --- | --- | --- |
| Payment verified successful | Push: Payment received — booking confirmed | Push: Booking paid and confirmed | Rental details |
| Payment definitively fails | Push: Payment unsuccessful — check payment details | No push | Existing payment details |
| Payment deadline approaching | Push: Payment reminder | No push | Existing payment details |
| Booking expires due to nonpayment | Push: Booking expired | Push: Booking expired | Rental details |
| Refund completed or needs attention | Push: Refund update | Notify only when earnings are affected | Refund/rental details |

Unknown, pending, timed-out or disconnected payments must never generate a
“payment failed” notification or encourage a second payment. Only verified
provider outcomes drive payment notifications. Callback and polling observations
of the same outcome must generate one logical notification.

Do not expire a booking or advertise the car as available while an unresolved
payment can still settle without a defined reconciliation policy. After a
confirmed expiration releases availability, the owner may be told the car is
available again. A late settlement against a canceled/expired booking requires
review; do not send the normal “booking confirmed” notification.

## Pickup, rental and return

| Event | Customer | Owner | Tap destination |
| --- | --- | --- | --- |
| Pickup approaching | Push: Upcoming pickup reminder | Push: Upcoming handover reminder | Rental details/map |
| Delivery dispatched, when supported | Push: Your car is on its way | No push | Delivery/rental details |
| Delivery arrival recorded | Push: Your car has arrived | No push | Delivery/rental details |
| Handover confirmed | Push: Rental started | Push: Rental started | Rental details |
| Return approaching | Push: Return reminder | Push: Upcoming return reminder | Rental details/map |
| Return overdue | Push: Return overdue — contact the owner | Push: Vehicle return overdue | Rental details |
| Return confirmed | Push: Rental completed | Push: Rental completed | Rental details |
| Completed rental eligible for review | Optional push: Review your experience | Optional customer-review prompt | Review form |

Dispatch, arrival, handover and return must come from explicit, persisted actions.
Do not infer them from a scheduled time or unverified location. Review prompts
are optional and should not arrive simultaneously with completion notifications.

## Changes, cancellations and communication

| Event | Recipient | Tap destination |
| --- | --- | --- |
| New message | Recipient; suppress push while viewing that conversation | Conversation |
| Rental extension requested | Owner | Extension request |
| Extension accepted or declined | Customer | Rental/extension details |
| Booking change proposed | Other party | Proposed change |
| Change accepted or declined | Proposer | Rental/change details |
| Confirmed booking canceled | Other party, with the relevant next step | Rental details |
| Dispute opened or updated | Relevant customer/owner | Dispute details |
| Support replies | Person awaiting support | Support conversation |

Extension, change, dispute and delivery events are conditional on those workflows
being implemented. Do not create simulated notifications for unavailable actions.

## Account, documents and earnings

| Event | Recipient | Tap destination |
| --- | --- | --- |
| Driving licence approved or rejected | Customer | Driving licence |
| Licence nearing expiry | Customer | Driving licence |
| Vehicle document nearing expiry or requiring action | Owner | Vehicle documents |
| Listing approved, rejected or suspended | Owner | Vehicle details/status |
| Payout completed or failed | Owner | Payout details |
| Important account security change | Account holder; also cover through email | Security settings |

Security events should be explicitly defined when their workflows are connected,
for example password changes or a verified contact change. Never include secrets,
verification codes, full wallet numbers or document details in lock-screen copy.

## Delivery and persistence rules

1. **Commit the business change first.** Write its event/outbox entry in the same
   database transaction. A background worker sends notifications after commit.
   A push provider outage must not undo a valid booking action.
2. **Deduplicate logical events.** Use a unique combination of event ID, recipient
   and channel, with per-device delivery records. Retries must not create new
   inbox entries. Network failures can make push delivery uncertain, so avoid
   claiming exactly-once delivery; use provider collapse/deduplication support
   where available.
3. **Persist an in-app inbox.** Keep important updates and unread badges available
   even when push permission is denied. Track read state on the server.
4. **Navigate to the exact item.** Include stable resource identifiers and the
   intended owner/customer role. Authenticate and authorize again when opening;
   refresh current state instead of trusting stale notification content.
5. **Handle device lifecycle.** Register tokens against authenticated users,
   support multiple devices, update rotated tokens, remove invalid tokens and
   detach registrations on logout/account changes.
6. **Use preferences and OS permissions.** Separate optional review prompts,
   reminders and promotions from transactional/security updates. Respect OS
   denial and applicable preferences; preserve essential information in-app.
7. **Schedule reminders from current state.** Cancel or reschedule reminders when
   dates, approval, payment or cancellation state changes. Recheck eligibility
   immediately before sending. Avoid repeated overdue pushes without a cap.
8. **Keep copy brief and private.** Prefer one title, one short sentence and a
   clear destination. Localize for the recipient. Avoid sensitive lock-screen
   details; never display raw provider errors.
9. **Handle foreground use.** Update the inbox/badge and relevant screen; avoid
   duplicating a visible confirmation with an intrusive notification. Suppress
   message pushes for the conversation currently being viewed.
10. **Monitor delivery.** Retry transient failures with backoff, stop retrying
    invalid tokens, and retain delivery results for operational troubleshooting.
    Provider acceptance does not prove the device displayed the notification.

## Reminder decisions still to make

Exact request expiry, payment deadline, reminder lead times, overdue cadence,
quiet hours and review-prompt delay are not yet agreed. Define these alongside
booking policies rather than hard-coding arbitrary times. Transactional timing
must use server timestamps and the booking's relevant timezone.

## Implementation order

1. Real booking request persistence and owner authorization.
2. New request → owner push/inbox; accept/decline → customer push/inbox.
3. Verified payment updates, connected to the existing CamPay payment foundation.
4. Pickup/return reminders and explicit handover/completion events.
5. Messages, documents, earnings and remaining supported workflows.

## Current application boundary

- Owner Dashboard, Bookings, Fleet, Messages and Profile screens already exist.
- Owner booking decisions currently operate on session/mock data.
- Mobile notification types currently have customer tab destinations, not
  resource-specific owner/customer deep links.
- Existing notification preferences are not proof of push delivery.
- Backend outbox, device registration, push transport and persistent inbox still
  need implementation.

See [owner experience decisions](OWNER_EXPERIENCE_DECISIONS.md) and
[CamPay payment foundation](CAMPAY_PAYMENTS.md).
