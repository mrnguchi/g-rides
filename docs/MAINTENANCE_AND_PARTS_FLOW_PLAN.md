# Maintenance and parts: connected flow and build plan

Planning date: 13 October 2026. Status: discussion draft, not implemented functionality.

## 1. Agreed direction

- Maintenance can finish without replacement parts. Never force a parts order to complete a job.
- One maintenance booking is the customer's main record; any parts orders are linked to it.
- Customers approve the scope and price before paid work or parts purchases proceed. Extra work needs a new approval.
- Keep Maintenance and Parts inside Discover, follow-up inside Activity, and the existing navigation.
- Garages and parts sellers need their own operational tools. They are separate provider capabilities, not automatically Car Owner or Driver permissions.
- Retain the app's blue theme, rounded cards, clear regular-weight status labels and provided icon assets.
- Current phase is UI with explicit mock data. Production payments, provider operations and permissions follow later.

This plan gives maintenance and parts priority over the older roadmap's towing-first sequence. Other services remain later work.

## 2. What exists and what is missing

Existing foundations: shared UserVehicle records; role/service access constants; maintenance and parts types; provider/product/request/order fixtures; read-only mock repositories; Discover category navigation; Activity service filters.

Missing: real Maintenance/Parts Discover content, provider details, request submission, diagnosis, itemised/versioned quotes, approval, linked parts procurement, fulfilment, payment state, service history, provider workspaces and administration. Current Activity UI is largely rental-specific; the service activity repository still needs integration.

The existing maintenance request has only a total quote field. Parts compatibility is basic make/model/year matching, and stock is a boolean. Neither is sufficient for the connected production flow.

## 3. Recommended initial boundaries — to confirm

- Start with appointments at garages; mobile mechanics can follow.
- Begin with inspections, diagnostics and routine servicing. Do not promise every repair category at launch.
- Support two paths: a known service with a quote before arrival, or a diagnosis followed by a repair quote.
- Any diagnostic fee is disclosed and approved separately, including whether it is credited toward repairs.
- A garage can quote its own parts or source them from a platform seller.
- Start with one seller per parts order; allow multiple linked orders for a booking when necessary.
- Linked orders go to the garage by an explicitly selected delivery or collection method. Standalone orders can use customer pickup or delivery if offered.
- Customer-supplied parts and complex multi-seller checkout can follow once responsibility and return rules are agreed.
- Towing/insurance integrations and automated compatibility guarantees are outside this first build.

## 4. Customer journey

### Discovery and request

1. Open Maintenance; choose a saved vehicle or add a personal vehicle.
2. Browse garages by service, area and available appointment options. Location permission is optional; allow manual area selection.
3. Open garage details: photos, services, address, opening hours, verified reviews where available, and booking terms.
4. Request service: vehicle, service or issue description, optional photos, preferred time and garage visit details.
5. Review and submit. A preferred time is a request, not a confirmed appointment.
6. Receive acceptance with a confirmed/proposed appointment, or a decline with the option to choose another garage.

### Known service / no replacement parts

Request → quote approved → applicable payment requirement satisfied → appointment confirmed → vehicle received → work in progress → ready for collection → handover/completion → receipt, review and vehicle service record.

The quote can contain only labour or an approved service package. Consumables such as oil must be included or itemised clearly; they do not automatically require a separate marketplace parts order.

### Diagnosis required

Approved diagnostic terms → appointment → inspection → findings/photos → repair quote → customer decision.

If no repair is needed, record the findings and complete the diagnostic service. If the customer declines repairs, show only the diagnostic charges already agreed and arrange return of the vehicle.

### Optional replacement parts branch

1. Mechanic specifies the required part: quantity, specification/part number, suitable alternatives and reason for replacement.
2. Garage proposes its own stock or obtains a seller offer; seller confirms stock, price, lead time and fulfilment.
3. Mechanic checks compatibility for the actual vehicle. Make/model matching alone is a suggestion, not a guarantee.
4. Customer receives one itemised quote: labour, parts, consumables, delivery, applicable fees and total. Clearly distinguish estimates from confirmed amounts.
5. Customer approves that exact quote version and meets the agreed payment requirement.
6. Garage-stock parts are recorded as booking line items. Marketplace parts generate linked order(s), not a duplicate customer charge for the same part.
7. Track fulfilment and receipt/inspection at the garage. Delivery is not the same as successful installation.
8. Install, finish the work, perform final checks and complete handover.

If the part, price, quantity or work changes, show the difference and obtain fresh approval before committing the change. Unaffected approved work may continue; pending work must not be silently added.

### Standalone Parts journey

Parts tab → optional vehicle selection → product/vendor details → compatibility check → quantity/cart → delivery or pickup → cost review → payment → order tracking → receipt/return support.

Shopping for a part must not require a maintenance booking. Offer “Need installation?” as an optional link to a new maintenance request; do not silently create one.

## 5. Screens and components to build

| Area | Screens / components |
| --- | --- |
| Maintenance discovery | Garage cards, service/area filters, search, empty/loading/error states |
| Garage details | Photos, services, hours, location, reviews, Request service action |
| Request flow | Vehicle picker/add vehicle, issue/photos, preferred appointment, review and confirmation |
| Maintenance follow-up | Booking summary, next action, timeline, appointment, garage messages, cancellation/help |
| Diagnosis and quotes | Findings/photos, itemised pricing, quote expiry/version, approve/decline, change comparison |
| Parts discovery | Categories, search, stock, compatible/suggested products, seller details |
| Parts details/checkout | Specifications, condition/brand, quantity, fulfilment, itemised total, payment outcome |
| Linked procurement | Parts-required proposal, seller offer, compatibility confirmation, order progress within booking |
| Completion | Work performed, parts used, collection confirmation, receipt, vehicle maintenance history, review |
| Activity | Maintenance and Parts cards, unified booking detail with child orders, clear pending-action indicators |
| Shared | Contact/messages, notifications/settings, uploads, payment status, retry states, support/dispute entry |

Linked parts appear inside their maintenance booking. The Parts filter may expose the same child order with a “For maintenance booking…” link, but never create a second independent copy. Standalone orders have their own main Activity record.

## 6. Roles and provider tools

| Actor | Responsibilities |
| --- | --- |
| Customer / payer | Request, approve prices/changes, pay, track, confirm handover, review or raise an issue |
| Car owner | Authorise fleet work and expenses, view history, manage vehicle availability around confirmed servicing |
| Driver | Report an issue on an assigned vehicle and track authorised work; no spending authority by default |
| Garage / mechanic | Maintain listing and availability, accept requests, diagnose, quote, source/check parts, update work, record completion |
| Parts seller | Manage catalogue, stock and pricing; confirm orders; fulfil; handle returns and view payouts |
| Platform operations | Onboard/verify providers, resolve disputes, oversee quotes/orders/payments/refunds, reconcile payouts |

For a rental or assigned vehicle, record the requester, vehicle owner, authorised approver and payer separately. A renter or driver must not authorise owner-funded repairs simply because they can view the vehicle.

Provider UI can initially be a simple portal. Its tools must exist before claiming the customer journey works end to end; mock provider responses are acceptable for the UI stage.

## 7. State and record design

Keep separate state for the job, quote, parts order and payment. Show a simplified combined timeline to customers.

- Maintenance: requested, appointment pending, confirmed, vehicle received, diagnosing, awaiting approval, awaiting parts, in progress, ready for collection, completed; declined/cancelled exceptions.
- Quote: draft, sent, accepted, declined, expired, superseded. An accepted version is immutable.
- Parts order: awaiting payment/confirmation, confirmed, preparing, dispatched/ready for pickup, received; cancelled/return requested/returned exceptions.
- Payment: pending, processing, paid, failed, partially refunded, refunded; provider settlement tracked separately.
- Dispute: separate case linked to affected line items/provider, with its own outcome.

Add or extend records for: MaintenanceBooking, DiagnosticReport, QuoteVersion/QuoteLine, QuoteApproval, PartRequirement, SellerOffer, PartsOrder and fulfilment events, payment allocations, platform fee entries, provider payable/payout, MaintenanceRecord, conversation, notifications and audit events.

Key links: shared vehicle ID; booking ID on child orders; seller/provider IDs; approved quote version on orders/payments; requester/approver/payer IDs; order line references on repairs/returns.

Store money as integer XAF. Snapshot accepted descriptions, quantities, prices, fees and totals so catalogue edits cannot change historical invoices. Store timestamps and display local appointment times consistently.

## 8. Revenue and payment design — business decisions still open

Proposed revenue model: commission on completed garage services and fulfilled marketplace parts sales. No rate is agreed yet.

- Define the commission base separately for labour, garage-supplied parts and marketplace parts. Do not levy duplicate parts-sale commission on the same item because it appears in both a booking and order.
- Specify who pays each fee, how it is displayed, treatment of delivery/consumables, and what happens on cancellation/return.
- Itemise customer charges and provider net amounts. Keep provider payout eligibility separate from the customer's paid status.
- Decide diagnostic payment, deposits, parts payment and final balance timing before finalising checkout screens.
- Recommended candidate: any agreed diagnostic fee separately; parts funded after approval and before procurement; labour balance at completion. This remains a proposal, not an agreed rule.
- Payment integration must support reliable confirmation, allocation, reconciliation and refunds for the chosen arrangement. Do not promise escrow, holds or split settlement until the payment partner supports that exact flow.
- A parts seller should not necessarily wait for an unrelated lengthy repair to finish before payout; define fulfilment/return/dispute rules per provider.
- In-app messaging and receipts support platform bookings. Phone-number reveal after confirmation is a proposed product rule; hiding numbers alone does not ensure revenue.

## 9. Failures and operational policies

Design and provide support actions for: garage decline/no response; appointment reschedule/no-show; quote expiry; customer decline after diagnosis; unavailable part; wrong/incompatible or damaged item; delayed delivery; partial fulfilment; failed/duplicated payment; cancelled work after parts purchase; incomplete repair; customer dispute; refund in progress.

Never silently substitute a part, change an accepted price or call payment complete based only on the device screen. Reconfirm expired stock/quotes before charging. Define who handles collection, return shipping, warranties and installed-part disputes; these are open operating policies.

Completion needs evidence (work summary, parts used, provider confirmation, handover acknowledgement) and an escalation route when the parties disagree. An automatic completion deadline is a business decision, not a hidden default.

## 10. Backend and operational prerequisites

- Provider onboarding, capabilities, service coverage, hours/appointment capacity and review eligibility.
- Permission checks on every vehicle/job/quote/order/document, including delegated approvals and provider-scoped access.
- Stateful service APIs, version checks, stock reservation, booking slot conflict prevention and idempotent submission/payment handling.
- Payment webhooks verified and replay-safe; an auditable ledger for fees, refunds and provider balances.
- Secure uploads for issue photos and documents, controlled access and retention rules.
- Notification events and conversations linked to bookings/orders; retries must not duplicate actions.
- Support/admin tools for exceptions, provider access, refunds and payout reconciliation.
- Monitoring for stuck requests, stale quotes, overdue appointments, fulfilment failures and unreconciled payments.

## 11. Build order and completion checks

1. Agree first-release services, garage-only/mobile scope, approver rules, payment stages and fee model.
2. Extend typed models and mock repositories; define the status/permission transitions and fixture scenarios.
3. Build customer Maintenance discovery and garage details.
4. Build request/appointment/quote flow and Activity follow-up; complete the no-parts scenario first.
5. Build Parts catalogue, compatibility, single-seller checkout and standalone tracking.
6. Connect optional parts requirements, quote revisions, child orders, receipt and maintenance completion.
7. Build garage/seller operational views and platform support controls using the same records.
8. Integrate backend, payment partner and provider operations; run end-to-end checks before launch.

UI acceptance scenarios: service without parts; diagnostics only; garage-stock parts; marketplace part delivered to garage; standalone part purchase; revised quote rejected; driver request awaiting owner approval; wrong part/return; payment failure/retry; cancellation after procurement; completed work visible in vehicle history.

Production acceptance additionally requires authorised transitions, no duplicate charges/orders, correct commission/refund allocation, stock/appointment concurrency checks, provider isolation and traceable dispute/payout outcomes.
