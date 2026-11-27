# Maintenance, repairs and parts — meeting handoff

Prepared: 13 October 2026

Purpose: review with management before further maintenance/repair development.

Status: customer UI prototype partly built; business rules and production integrations remain open.

## 1. Executive summary

We have built a customer-facing demonstration covering garage discovery, garage details, a maintenance request, Activity follow-up, quote approval/decline, and views for a confirmed visit and work in progress.

The prototype uses local sample data. No garage receives these requests, no payment is collected, and no provider payout occurs. Newly submitted requests do not receive real quotes or progress updates. Data created during a session is lost on a full app reload.

The latest requirement is to support **servicing at the customer's location as well as visits to a garage**. This is not implemented yet.

The latest payment proposal is **customer payment after quote approval, with the garage's payout delayed until service completion is confirmed, and platform commission deducted**. This is a proposal for discussion, not an implemented or provider-verified payment arrangement.

**Recommended meeting outcome:** agree the service scope, who authorises and pays, the payment/release rules, commission, and mobile-service requirements. Then resume the UI with those decisions recorded.

### Relationship to the earlier plan

The broader reference is [Maintenance and parts: connected flow and build plan](MAINTENANCE_AND_PARTS_FLOW_PLAN.md).

That file describes the original planning baseline. This handoff records subsequent implementation and discussion:

- Its original “garage visits first; mobile later” suggestion has been revised by the user's requirement to allow service at the customer's location. Launch coverage and eligible services still need agreement.
- Its original list of missing screens predates the UI now built.
- Its suggested “labour balance at completion” arrangement and the newer “pay after approval, release after completion” proposal are **different payment approaches**. Neither should be silently treated as settled policy.
- Its broader vehicle scope included personal/saved vehicles. The current request UI is limited to active rentals; that restriction is a prototype limitation, not a settled product rule.

## 2. What has been implemented

All “built” items below refer to the UI/demo only.

| Area | Current behaviour | Important limitation |
| --- | --- | --- |
| Discover → Maintenance | Garage search, service filters, area filters and full-width compact cards | Three sample garages; no live search or availability |
| Garage cards | Dedicated image, name, area, service tags, “Quote on request” and orange “Visit garage” text | Supplied images are treated as normal garage images; sample areas/services are not verified business information |
| Garage details | Large image, rounded white content area, fixed header/back navigation, About and Reviews tabs, services and visit information | Reviews show an empty state; no garage-review submission or real ratings |
| Request entry | Fixed “Request service” button opens a bottom sheet | Currently describes a visit to the garage only |
| Vehicle selection | Automatically selects the current active rental; selector supports multiple active rentals | App currently supplies the same single demo active Toyota 4Runner as Activity; no personal-vehicle fallback |
| Request form | Service choice, preferred date calendar, issue description, validation, review and submit | No time-slot selection, issue-photo upload, mobile-service address or real scheduling |
| Submission | Creates a local reference, shows confirmation and “Go to Activity” | No server submission or garage notification |
| Activity | Maintenance requests appear in All/Maintenance; opening a card shows its details | Local session state only |
| Quote review | Proposed work, visit time, estimated duration, itemised labour and total; approve/decline confirmation | One seeded quote for a no-replacement-parts diagnostic service; no quote editing/versioning or real provider response |
| Approval | Marks the demo booking confirmed and places it in Upcoming | Skips the unresolved payment and permission requirements; must change before production |
| Decline | Marks the quote declined and places the request in History | Revised-quote negotiation and any already-approved diagnostic charges are not handled |
| Visit tracking | Appointment card, progress timeline, timestamped garage updates and expandable approved quote | In-progress state is a separate seeded example, not an automatic result of approving a quote |
| Styling | App blue theme, subtle orange accents, rounded cards, regular-weight status labels, garage images | Monetary figures now use bundled Roboto SemiBold; larger balances can use Roboto ExtraBold |

### Current demo journey

1. Discover → Maintenance → choose a garage → Request service.
2. Active rental is selected automatically; choose service/date and describe the issue.
3. Review → Submit request → Go to Activity.
4. The new request remains **Awaiting garage response**.
5. A separate sample **MNT-1042** offers a **15,000 XAF** diagnostic quote: 10,000 for a scan and 5,000 for inspection/findings. These are demonstration prices, not approved pricing policy.
6. Approving that sample moves it to Upcoming; declining moves it to History.
7. A separate sample **MNT-1041** appears in Ongoing with “Track service,” showing check-in and diagnostic work updates.

Reload the app to initialise the sample scenarios. Approve/decline changes and newly created requests reset on a full reload.

## 3. What is not built yet

- Service at the customer's location: eligibility, address/pin, instructions, call-out fees, dispatch and arrival tracking.
- Garage-side request acceptance, quote preparation, appointment management, progress updates and completion tools.
- Real vehicle ownership, permission checks, authorised approver and payer selection.
- Diagnostic findings/photos, quote expiry, revised quotes and approval of an exact quote version.
- Payment checkout, payment confirmation, failed/pending payments, refunds, commission accounting or payouts.
- Ready-for-collection/completed state transitions, work report, handover confirmation, receipt, maintenance review submission and vehicle service history. “Ready for collection” is currently only a future timeline step.
- Maintenance conversations, notifications, rescheduling, cancellation and dispute/help workflows.
- Customer Parts catalogue/checkout and linked parts procurement. The Parts tab remains a placeholder despite foundational types/fixtures in the repository.
- Persistent storage, APIs, provider onboarding/verification and operational administration.

## 4. Latest requirement: service at the customer's location

Customers must be able to request either:

| Option | Proposed customer experience |
| --- | --- |
| Visit garage | Select a proposed appointment and take the car to the garage |
| Service at my location | Choose an eligible service/provider, provide the service address or map pin, preferred date/time and access instructions |

Show mobile service only when that garage offers it, the selected service is suitable, and the address is within its service area. Request location permission only when useful; allow manual address entry.

The quote should clearly show any call-out/travel charge. Do not assume the trip is free or that every repair can be performed on site.

Proposed mobile-service timeline:

**Request → quote/authorisation → required payment → appointment confirmed → mechanic on the way → mechanic arrived → work in progress → work completed → customer confirmation.**

The existing garage timeline must use different wording for mobile work: “mechanic arrived” replaces “vehicle received,” and there is no “ready for collection” step when the vehicle remains with the customer.

Decisions needed: eligible services, coverage areas, travel pricing, availability windows, site requirements, customer absence, and what happens if diagnosis shows the car needs workshop equipment or towing. Any change in scope or price needs a fresh quote/approval.

## 5. Proposed checkout and payment flow

### Latest proposal to discuss

1. **Garage sends an itemised quote.** Show labour, diagnostic charges, consumables, optional replacement parts, delivery/call-out charges and any customer-facing fees. State what is included and excluded.
2. **The authorised person approves the quote.** Record the exact version, vehicle, requester, approver and payer.
3. **The payer checks out in the app.** Display the amount due now, any remaining balance, cancellation/refund terms and proposed appointment. Finalise payment methods after provider capabilities are confirmed.
4. **The payment provider confirms payment.** Show payment received separately from garage payout status. The intended arrangement keeps garage payout pending until the agreed release conditions are satisfied.
5. **Confirm the appointment once applicable requirements are satisfied.** Quote approval alone must not bypass required payment, owner permission or provider availability.
6. **Garage performs the approved service.** Additional work or parts require a revised quote and approval; no silent price changes.
7. **Garage marks the work finished and supplies a work summary.** Include relevant findings, evidence and parts used, if any.
8. **Customer confirms completion or reports a problem.** Completion acknowledgement should be separate from an optional star rating/review.
9. **Release the eligible garage payout.** Calculate the garage's net amount after the agreed commission and applicable disclosed deductions. Send it to a verified, supported payout destination the garage has selected.
10. **Provide receipt and service history.** Keep payment, commission, refund and payout records linked to the booking.

### What “money held” means here

This describes the desired product behaviour. We have not selected or verified a payment arrangement that supports it for Cameroon/XAF and the intended payment methods.

Do not assume that collecting money, splitting a commission, delaying a payout, authorising a card payment and operating escrow are interchangeable. Do not promise an escrow service before confirming the provider's actual capabilities and applicable requirements.

The provider documentation reviewed during discussion describes Flutterwave split payments settling according to its settlement cycle. That is not confirmation of a customer-completion-controlled release feature. This was an example to explain the distinction, **not a provider selection or endorsement**. Reference: [Flutterwave split payments](https://developer.flutterwave.com/docs/split-payments).

Questions for prospective payment providers: supported markets/currencies/payment methods; ability and permitted duration to delay transfer/payout; verified bank/mobile-money payout destinations; release controls; partial refunds; disputes; payment confirmation; fees and reconciliation. Provider payout may take time after it is authorised; the UI should not imply instant receipt.

### Payment policies that still require management decisions

- Full payment after approval versus deposit/staged payment; when a final balance is due.
- Separate diagnostic fee, whether payable before a visit, and whether credited toward an eventual repair.
- Who funds parts purchases if garage payout is delayed until service completion.
- When a parts seller is paid; it need not be the same release event as the garage's labour payout.
- Customer confirmation window, reminders and what happens if the customer does not respond. No automatic-release deadline has been agreed.
- Who reviews disputes, what evidence is required, whether/how release can be paused, and the refund/partial-refund process.
- Treatment of call-out fees, failed visits, cancellations, no-shows, unusable parts and incomplete work.
- Commission rate and base, who bears processing/payout fees, and whether any separate customer service fee applies. **No percentages or fee amounts are agreed.**

## 6. Vehicle ownership and approval

Automatically selecting the current rental is a convenience; it does not establish spending authority.

For every service request, distinguish:

- **Requester:** person reporting the issue or arranging the visit.
- **Vehicle owner:** person responsible for the car.
- **Authorised approver:** person allowed to approve this work and expense.
- **Payer:** person/account paying the bill.

Management must decide which routine services a renter can authorise, which repairs require owner approval, who pays for wear versus damage, and how emergency work is handled. Drivers should not acquire spending authority merely through vehicle assignment.

Also decide whether customers without an active rental may service their personal cars. The earlier plan allowed this; the current prototype blocks submission without an active rental.

## 7. Maintenance and parts remain connected but optional

- A service can finish without replacing parts. Diagnostics alone may be a complete paid service.
- Oil and other consumables can be part of the approved service package; they do not automatically require a separate Parts order.
- When parts are needed, the garage specifies what is needed and why, checks compatibility, and includes the proposed cost in a quote.
- Garage-supplied parts become line items. Marketplace-sourced parts create linked orders under the maintenance booking.
- The customer should not be charged twice because a part appears in both a service quote and a linked order.
- A changed part, price or scope needs renewed approval before purchase/work proceeds.
- Standalone Parts purchases should remain possible without a maintenance booking.

For mobile service, delivery/collection destination must follow the agreed job location or provider arrangement; do not assume every part is delivered to a garage.

## 8. Meeting decision checklist

Record the decision and any conditions in the last column. Blank entries mean unresolved, not approved defaults.

| Topic | Decision required | Meeting decision / responsible person |
| --- | --- | --- |
| Service scope | Which services launch at garages and at customer locations? | |
| Vehicle eligibility | Active rentals only, or personal/owner/assigned vehicles too? | |
| Permissions | Who requests, approves and pays for each vehicle relationship? | |
| Mobile service | Coverage, scheduling, site requirements and call-out pricing? | |
| Diagnosis | Fee, payment timing and credit toward repairs? | |
| Checkout | Full prepayment, deposit or staged payment? | |
| Release | Completion evidence, customer response window and non-response policy? | |
| Disputes | Who reviews issues; release pause, escalation and refund rules? | |
| Commission | Rate/base, fee bearer, parts allocation and refunds? | |
| Payment partner | Who validates delayed-release support and payout destinations? | |
| Parts funding | Who purchases parts; when is each seller paid? | |
| Exceptions | Cancellation, failed visit, no-show, changed quote and workshop transfer? | |
| Provider operations | Garage/seller onboarding and minimum operational workspace? | |
| Completion | Receipt, work record, review eligibility and warranty/support terms? | |

## 9. Proposed work when we resume

1. Record meeting decisions and reconcile them with the earlier plan, especially mobile service, payment timing and vehicle permissions.
2. Update the request UI with **Visit garage / Service at my location**, location/access details, eligible services and preferred time.
3. Separate booking, quote, authorisation, payment and payout states. Replace the current approval-to-confirmation shortcut with the agreed requirements.
4. Build checkout and pending/success/failure/retry states in the UI using explicit mock payment outcomes, with no real charging until integration is authorised.
5. Adapt confirmed/in-progress views for garage and mobile visits. Keep progress updates provider-driven; the customer should not mark garage work started.
6. Complete work summary, completion confirmation, report-an-issue, receipt, review and service history. Add release/refund/payout states matching the agreed rules.
7. Finish and validate the no-replacement-parts path, including diagnostic-only and unsuccessful/cancelled cases.
8. Build Parts discovery, standalone checkout and tracking; then connect optional parts and quote revisions to maintenance.
9. Add provider/admin tools and backend/payment integration with the same approved rules.

Before considering the flow complete, demonstrate: garage visit, mobile visit, no parts required, owner approval required, failed payment, revised quote rejected, customer dispute, no customer response, linked parts purchase and a completed service with receipt.

## 10. Technical handoff for development

| File | Role |
| --- | --- |
| `mobile/src/components/MaintenanceListings.tsx` | Garage discovery cards/search/filters and detail entry |
| `mobile/src/screens/GarageDetailScreen.tsx` | About/Reviews, image and service-request CTA |
| `mobile/src/components/MaintenanceRequestSheet.tsx` | Active-rental selection, preferred date, issue, review and submission |
| `mobile/src/components/MaintenanceFlowProvider.tsx` | Session-only request state, seeded quotes/progress and approval/decline |
| `mobile/src/components/MaintenanceDetailsSheet.tsx` | Request/quote detail, approval confirmation and expandable approved quote |
| `mobile/src/components/MaintenanceVisitProgress.tsx` | Confirmed/in-progress appointment, timeline and garage updates |
| `mobile/src/screens/RentalsScreen.tsx` | Customer Activity, maintenance filters/status grouping and detail entry |
| `mobile/src/components/RentalDatePicker.tsx` | Shared calendar with a single-date mode for maintenance |
| `mobile/src/constants/mockMaintenance.ts` | Sample garages and their supplied images |
| `mobile/src/types/maintenance.ts` | Earlier maintenance types; reconcile with the newer prototype booking/quote model |
| `mobile/src/App.tsx` | Provider wiring and the demo active rental supplied to the flow |
| `mobile/src/theme/typography.ts` | Shared Roboto monetary fonts and regular status typography |

Technical limitations to address on resumption:

- Two maintenance model representations exist; consolidate them around shared vehicle IDs and explicit quote/payment records before backend work.
- Demo active-rental selection follows fixture status, not live rental dates or authenticated ownership checks.
- Quote/version expiry, provider permissions and server-authoritative state transitions are absent.
- Prior TypeScript checks reported existing errors in map/status-bar and `StyleSheet.absoluteFillObject` usage elsewhere; the project does not currently have a clean full typecheck. No new maintenance errors were reported in those checks.
- Latest timeline/layout changes have not undergone a full device walkthrough in this work session. Device QA remains necessary, especially bottom-sheet scrolling, keyboard behaviour, safe areas and small-screen layouts.

**Resume point:** discuss and record the business decisions first. Mobile servicing and the payment/release flow are the next design work; the present demo should not be treated as the final operating policy.
