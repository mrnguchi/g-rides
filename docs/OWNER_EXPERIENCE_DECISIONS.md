# Car Owner experience

## Agreed direction

### Next implementation: booking requests and notifications

- Continue from the existing owner Dashboard and Bookings screens.
- Replace session/mock request decisions with persisted requests and authorized
  owner accept/decline actions; distinguish approval from payment confirmation.
- New requests notify the owner; acceptance/decline notifies the customer.
- The full event catalogue, recipients, delivery rules and staged implementation
  are documented in [Notification events](NOTIFICATION_EVENTS.md).
- Notification timing policies and real push delivery remain to be implemented.

## Owner Profile implementation

- Dedicated owner Profile keeps the light layout, rounded profile/menu cards, blue icons, role switcher and logout. Removed customer Saved cars, Payment methods, personal My Vehicles shortcut and redundant settings gear from the owner view. Customer Profile remains separate.
- Owner information edits photo, name, private email/phone, optional public business/display name, city and introduction. Public preview excludes email, phone, identity documents and payout details; no reviews are fabricated. Name/photo changes also update the owner Dashboard.
- Owner verification starts Not submitted. Local ID/passport PDF selection can set a clearly labelled prototype Under review state; nothing is sent to a server or automatically verified. Verified is supported in the data model for eventual real results. Existing Add Vehicle document requirements remain until verification is integrated across flows.
- Payout methods support MTN MoMo / Orange Money, holder name, number validation, masked display, default selection and removal. Saved methods remain unverified. Balances stay in My Earnings.
- Pickup/return address settings, six owner notification toggles and a language preference save during the app session, including tab/role switches. Currency stays XAF. Actual translations, push delivery and payout processing remain pending.
- Contact G-Rides opens the owner support chat. Help Center has owner workflow guidance. Security and legal sections explicitly indicate unavailable backend actions/documents; no fake password changes or invented policies.
- TypeScript reports no new errors, with the existing unrelated compatibility errors still present. Device visual review is pending.

- Navigation: Dashboard, Fleet, Bookings, Messages, Profile.
- Match the customer app's typography, blue theme, rounded cards, and navy floating navigation with a white selected tab.
- Dashboard will cover earnings, requests needing action, active rentals, fleet availability, and recent activity. Detailed earnings and payouts belong on a separate screen.
- Fleet cards will reuse the customer Discover card design, adding restrained availability, booking count, earnings, and manage details. Include search, availability filters, and Add vehicle.
- Build the Dashboard next, before implementing the other operational tabs.

## Implemented: workspace connection

- Profile > Switch profile > Car Owner opens the owner Dashboard shell.
- All five owner navigation tabs are selectable. Operational sections currently show placeholders, not customer data.
- Owner Profile uses the existing profile UI and the owner navigation bar. Switch profile > Customer returns to the customer Home screen.
- Customer and owner roles are enabled in this session-based UI prototype. Production owner registration, verification, permissions, and persistence remain pending.
- Shared navigation keeps the same styling for both workspaces. No new errors were reported in changed files by TypeScript; existing compatibility errors elsewhere still prevent a clean project check.
Navigation icons: Dashboard now uses the four-square grid previously used for Bookings. Bookings uses the Iconoir calendar-check icon, matching the shared SVG icon library.
Dashboard first section: shorter navy header with rounded bottom corners, greeting and notification button. An earnings card overlaps the header by 48 points and uses the supplied card background.png with a subtle contrast overlay. Monthly earnings, available funds and pending payouts use sample UI amounts; deposits remain separate. View earnings currently opens a summary panel; the dedicated Earnings screen and remaining dashboard sections are pending. Notifications open an empty panel. No backend or withdrawal functionality added.
Dashboard revision: replaced the overlapping dark header/card design with the approved light overview: avatar/greeting/notifications, compact monthly earnings, four quick-action tiles and three recent activity previews. See all opens all four sample events. The background-image card now lives on a separate My Earnings screen with back navigation and balance details. Earnings amounts share a mock fixture. Add vehicle opens the existing owner form and saves to session vehicle state; Fleet and Bookings are still placeholder tabs awaiting their UI. Dashboard remains blue-accented with the shared navy navigation. TypeScript reports only existing errors in unrelated files; Expo Go visual review remains pending.
Dashboard quick actions: removed borders from all four tiles and applied the shared soft shadow, retaining their dimensions and rounded corners.
Dashboard typography refinement: larger headings, names, action labels and activity text; explicit semibold/bold weights for emphasis, including Android; darker supporting text and increased line spacing. Scoped to the Dashboard and its panels.
Owner messaging: reused MessagesScreen and ChatScreen with owner navigation and renter/driver/support copy. Added separate sample owner conversations using supplied car images. Search, unread/support filters, read clearing, navigation badges, local sending and simulated delivery/read states work through shared UI. Owner chat state lives in App so role switching preserves it during the session. Back from chat returns to the owner inbox. Vehicle context is informational until owner vehicle details exist; customer View car behavior remains. Calls, attachments and reporting retain existing UI placeholders. No backend delivery added. TypeScript reports no errors in the changed messaging files; existing unrelated compatibility errors remain.
Dashboard visual refinement: earnings figure and XAF now use primary blue, paired with a matching Iconoir GraphUp icon. Quick-action icons increased from 23 to 30 with a stronger stroke; increased icon-to-text spacing and tile minimum height to balance the layout.
Quick-action icon refinement: reduced stroke weight to 1.65 and placed 28-point icons in 48-point rounded containers with a faint blue background.
Earnings timeframe: added an anchored rounded dropdown with five periods (this week, this month, last month, this year, all time), selected checkmark, soft shadow, outside-tap/back dismissal, and scrollable options. This month is the default. Selected period and sample total persist across owner tabs and carry into My Earnings and its balance details. Available funds/pending payouts remain current balances. Selection is session UI state; no backend aggregation yet. TypeScript reports only existing unrelated compatibility errors.
Dashboard notifications empty state: added a bell in layered soft-blue circles, a clear heading, centered explanatory text and more vertical spacing. Both dashboard sheets now have a subtle handle supporting swipe-down dismissal. Content still sizes naturally within the 80-percent maximum, with scrolling for overflow.
Dashboard layout refinement: moved greeting/profile/notifications and earnings summary outside the vertical ScrollView. Only quick actions and recent activity scroll. Added a persistent circular avatar container with a profile-icon fallback for absent or failed photos, preserving the profile button. Existing unrelated TypeScript errors remain; no errors reported in this screen.
Fleet UI implemented: Discover-style wide cards retain image height, rounded geometry, daily price, specification row and angled CTA; added subtle availability, booking counts and earnings. Search matches names, years and registration, with counted All/Available/Rented/Maintenance filters and an empty state. The header Add vehicle action uses the existing form. New session vehicles appear first under All as pending verification with missing price/photo shown honestly; adding resets search/filters so the new entry is visible. Four sample listings use only supplied backgroundless car images. The initial overview sheet has been superseded by the full details page below.

## Fleet vehicle details

- Fleet cards open a full page with a backgroundless hero, rounded white content container, daily price, description, four specifications, owner photos, rental settings and document status.
- Edit supports daily price, description, transmission, fuel type, air conditioning, seats and available/maintenance status. Price and seats are validated; Cancel discards changes. Rented and pending-verification statuses cannot be overridden by this form.
- Saved edits update Fleet cards and filters and survive role switching during the current app session. Backend persistence, photo/document uploads and rental-setting management remain future work.
- Vehicle summary (bookings, earnings and rental status) sits immediately before the map. Existing demo figures remain sample data.
- Reused customer CarRouteMap with a location-only mode: same map styling and controls, without route directions or travel estimates. No phone reports exist yet, so the owner page shows sharing status and timestamp as unavailable, with no vehicle marker. The map center is an area preview, not a reported location. Future renter-phone reports must remain distinct from vehicle GPS tracking.
- Verification: TypeScript reports no errors in the changed Fleet/navigation/map files; existing errors in NearbyCarsMap, other sheets and MyVehiclesScreen still block a clean project check. Device visual review remains pending.

## Owner Bookings

## Add vehicle: two-step owner flow

Photo upload added as the final section of Step 1: rounded upload card, multi-select phone gallery, two-column thumbnails, per-photo removal and a full-size preview with close/remove actions. Requires at least one photo, allows up to ten, and rejects reported file sizes above 10 MB. Selection survives Next/Back; closing and reopening resets the draft. Photos are saved with the session vehicle and appear in its owner-photo gallery, separate from official hero imagery. Uses Expo ImagePicker; no backend upload or durable file storage yet. TypeScript reports only the existing unrelated errors; on-device picker and preview testing remain pending.

- Owner Add vehicle now opens a rounded two-step sheet with progress indicators, readable labels and pill actions. Existing customer/driver forms and vehicle editing retain their existing flow.
- Step 1 uses uniform searchable custom dropdowns for make, dependent model, year, category, fuel and transmission. Changing make resets model; Other supports makes/models outside the prototype catalogue. Registration is required and mileage is optional.
- Step 2 provides four PDF cards using the supplied pdf-icon.png: Carte grise, insurance certificate, visite technique, and national ID or passport. All four slots are required in this prototype. Expo DocumentPicker selects local PDFs, with a 10 MB per-file limit, filename/size display, replace/remove controls and cancellation/error handling.
- Back preserves fields and attachments; closing resets the form on reopening. Save retains file metadata and cache URIs in session vehicle documents and marks the new fleet vehicle pending verification. Files are selected locally, not sent to a backend; production storage/verification remain pending.
- TypeScript reports no new errors; the existing unrelated compatibility errors remain. On-device dropdown, keyboard and file-picker visual checks are pending.

## My Earnings redesign

Transaction accordions: tapping a card header expands its ID, full date, reference, payment/payout method, status and short description. Plus/minus controls show expansion, amount remains visible, and only one card opens at a time. Filter/timeframe changes reset expansion. Measured content height animates over 260ms and respects reduced-motion settings; hidden content is excluded from accessibility. Unspecified methods remain explicitly unavailable. TypeScript reports only existing unrelated errors; device review pending.

Card refinement and monetary typography: removed the white balance boxes in favor of a secondary two-column text row, increased card height and added a compact bottom-right Withdraw button. The image overlay now uses primaryDark navy. Withdraw currently explains that withdrawals are unavailable; it does not move funds. Bundled Nunito SemiBold loads at app startup on both platforms and is exposed through shared moneyText styling. Applied to monetary figures across customer prices, booking/payment summaries, rental details, map prices, and owner earnings, balances, bookings and fleet. Regular labels retain their existing font. TypeScript reports only the existing unrelated errors; phone visual review remains pending.

Latest visual refinement: screen and fixed title row are white with dark icons/status bar. The earnings card uses a 48-percent black overlay on the supplied background, a larger left-aligned amount, restrained timeframe control and compact white balance containers. The explanatory note sits outside the card. Transaction section remains unchanged. Whitespace check passed; device appearance still needs review.

Follow-up card refinement: the back/title/wallet row now stays outside the ScrollView. Earnings use the supplied `my earning card bg.jpg` in a rounded, compact card with left-aligned timeframe and total, plus smaller rounded white available-balance and pending-payout containers. Period summary and transactions remain below. TypeScript reports only the existing unrelated errors; device visual review is pending.

- Replaced the background-image card with a navy earnings overview, timeframe picker, available balance and pending payouts. No chart. Current balances are distinguished from period totals; refundable deposits remain separate.
- Rounded light content section contains received/withdrawn summaries and date-grouped, borderless transaction cards with soft shadows, signed amounts, references and status. All/Incoming/Outgoing filters include empty states.
- Selected timeframe is shared with Dashboard. Totals derive from the same transaction fixture used for the list, with a clearly labelled fixed sample reporting date of 18 October 2026. Historical settlement entries aggregate older sample payments. No payment backend or real withdrawals are implemented.
- TypeScript reports only existing unrelated errors; device visual review remains pending.

Dashboard header revision: fixed navy top section with light status bar, profile and notification controls, white earnings figure and contrasting timeframe trigger. Available balance uses the shared earnings fixture and a white rounded View earnings button. Quick actions and recent activity scroll in a white container with rounded top corners. Header remains outside the scroll view; balances remain sample UI data. The timeframe menu retains its existing light appearance. Device visual review pending.

- Horizontal white booking cards use soft shadows, rounded corners, supplied backgroundless images, renter/date details, status and rental total.
- Counted All, Requests, Upcoming, Ongoing and History filters include empty states.
- Card tap opens a rounded detail sheet capped at 90 percent height, with scrolling, close/backdrop/Android-back dismissal and swipe-down handle. Grouped fields cover status, renter, dates, pickup and payment; rounded actions stay below the scroll area.
- Accept and confirmed Decline update sample booking status and counts in app session state. Acceptance leaves payment awaiting payment. Message renter opens the corresponding owner chat; back returns to Bookings.
- Five fixtures cover requested, confirmed, in-progress, completed and cancelled bookings. Operations remain UI prototypes without backend booking, payment or fleet synchronization.
- TypeScript reports no errors in the new booking files or wiring; existing unrelated errors remain. Device visual review pending.
