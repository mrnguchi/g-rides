# Customer experience decisions

## September 2026 discussion

- Simplify the Customer Home screen. Remove its embedded map and lead with a horizontal Brands section followed by compact car cards inspired by the supplied references.
- Brand logos come from `mobile/assets/images/brands`. Tapping a brand filters the Home car cards; See All opens Discover.
- Car cards show the brand, model, clean official car image, daily price in XAF, and an action to open details. Rental prices throughout the Customer flow are per day.
- Organize official images by `cars/<brand>/<model>/` with model, year, trim, and color in the filename. Keep owner-uploaded photos separate by listing ID. Official images represent the model; gallery photos represent the actual listed car.
- Car Details opens on About. Its official hero image and every top thumbnail switch to Gallery and scroll to the tab content. Gallery exclusively reads the selected vehicle's `ownerPhotos`; it never substitutes official images or unrelated photos. Reviews displays full-width cards in a vertical list.
- Prefer supplied icon assets where appropriate, otherwise use the installed Iconoir vector icons for consistent rendering across devices.
- Soften the primary brand blue. The current implementation uses `#4A8FE7`; visual review on devices remains pending.
- Home car cards should closely follow the supplied compact reference: white rounded surface, subtle shadow, car image as the focus, and a bottom-corner button with a diagonal up-right arrow.
- Every Customer Home car card must use a car image supplied under `mobile/assets/images/cars`. Do not fill Home with legacy car photos from the general images folder.
- On Customer Home, keep the dark header, search field, and bottom navigation fixed. Scroll only the Brands and car content within the white container.
- Present rental discovery as two sections: Available Cars for vehicles ready to rent and Popular Cars for frequently booked or viewed vehicles. Both use the same card design and supplied `cars` assets. Popularity is mocked until real usage data exists.
- Add a Services row after Popular Cars, using circular supplied icons for Maintenance, Spare Parts, Roadside Help, and Insurance. Oil changes and car washes belong under Maintenance rather than separate Home shortcuts.
- Add a final Activity section. Show wide, low-profile rental cards with a car image, well-spaced dates and status, and only a chevron as the action cue. See all opens the Activity tab; each card opens rental details.

## Implementation progress

- Activity rental records now use only the supplied Yaris and 4Runner catalogue images, with matching vehicle identities. Activity date grouping explicitly parses mock display dates and ISO timestamps instead of relying on platform-dependent date parsing; invalid values display Date to be confirmed.

- Activity redesigned with a fixed navy header, rounded light content area, All/Rentals/Maintenance/Parts/Towing/Insurance tabs, and Ongoing/Upcoming/History filters with counts.
- Ongoing combines active rentals and pending requests; Upcoming shows confirmed rentals; History includes completed rentals and canceled requests. Cards are grouped by relevant date and display vehicle, reference, dates, status, and a detail action.
- Needs your attention provides rental-return and imminent-pickup shortcuts when relevant to the selected filters. No payment-due status is invented for the current paid mock rentals.
- Pending requests reopen the booking sheet with messaging/cancellation, rentals open existing Rental Details, and canceled requests open a read-only summary. Other service tabs use empty states until those flows supply records.

- Booking UI now follows Plan → Review → Request sent. Pending is a follow-up status, not a fourth booking step. The completion screen explains that no payment is due and offers Go to Activity.
- A month calendar selects pickup and return dates, with a minimum one-day rental. Review retains the daily price calculation and uses the pickup time for return as well.
- Delivery requires an address; pickup shows the listing's pickup location. The handover address is retained in the review and pending-request summary.
- Mock listing terms supply deposit, pickup location, and optional delivery/chauffeur prices. Unsupported delivery and chauffeur choices are hidden. Yaris and 4Runner have sample terms for UI preview.
- Activity receives session booking requests, shows Awaiting approval, reopens their details, supports owner messaging, and retains canceled requests in Canceled. Returning from owner chat returns to Activity.
- Removed the fixed five-minute response promise and automatic notification claims from booking confirmation. Real submission, payments, availability, notifications, persisted history, and business rules remain backend work.

- Reviews now includes reviewer initials/name, date, star rating, and comment in rounded full-width cards. Leave review opens a keyboard-aware bottom sheet with a required 1–5 star rating and a 10–1000 character comment. The user's existing review can be edited.
- Reviews use fictional samples and session-only app state, scoped by vehicle ID. Saving updates the list and Car Details rating without publishing to a backend. Persistence, completed-rental eligibility, and moderation remain backend work.

- Car Details specifications are limited to transmission, fuel type, air conditioning, and number of seats, arranged in two columns. Missing values display Not specified; fuel and AC values await listing data.

- Car Details About/Gallery layout implemented with the official hero, thumbnail previews, owner messaging, vehicle information, pickup map near the bottom of About, and a fixed daily-XAF booking bar. Existing booking-sheet callbacks are preserved.
- Added optional per-vehicle `ownerPhotos` and `description`. No owner photo sets are assigned to the current supplied cars, so Gallery displays an honest empty state. The old shared gallery images and fabricated photo counts were removed.

- Customer Home embedded map and old category strip removed.
- Brand row and compact daily-price cards added. Home currently uses the supplied Yaris 2010, 2012, 2013, and 4Runner images. Legacy discovery and rental mock records remain separate.
- The former Trending Cars section is now Available Cars, followed by a Popular Cars carousel using a mocked ranking.
- Home controls use Iconoir through `AppIcon`.
- Discover now opens on Cars with wide vertically stacked cards, official images, daily XAF prices, vehicle specifications, and the Home-style blue diagonal-arrow corner action. Search, brand/type/daily-price filters, and price sorting are implemented with mock data.
- Discover has Cars, Maintenance, Parts, Towing, and Insurance tabs. Home service shortcuts open the corresponding tab; service flows currently display Coming soon.
- Discover Cars initially shows four results. View more appends the next four without removing earlier cards. Search, filter, and sort changes reset the visible count to four. The button disappears when all matching cars are visible; the current four-car mock catalogue therefore needs no button.
- Discover no longer contains a map. The agreed future Car Details map belongs near the bottom, showing approximate pickup location before booking and live location only when available and authorized. Live tracking remains unimplemented.
- Home now uses an inner vertical scroll area for Brands and cars, while the header and search field remain fixed.
- The Services row uses assets from `mobile/assets/images/service icons` and opens the matching Discover category. The individual service workflows remain pending.
- Home Activity now shows three sample rentals: completed Yaris 2010, upcoming 4Runner, and canceled Yaris 2012. Their images come from the `cars` folder and the records also appear in Activity. The cards open Rental Details and See all opens Activity.
- TypeScript check has existing errors elsewhere in the project; none were reported in the changed Home screen, colors, or mock vehicle files.

## Next decisions and work

### Discover rental FAQs

- A Rental FAQs section sits below the car listings and the optional View more button.
- Four questions cover documents, delivery, deposits, and cancellation. Answers direct customers to the chosen rental's terms without inventing platform-wide fees or requirements.
- Cards use soft backgrounds and small white buttons with blue plus icons. One answer opens at a time; tapping it again closes it. The plus rotates into a close mark while the answer height and opacity animate over 260 ms.
- Reduced-motion settings disable the transition. Screen readers receive each question's expanded state; collapsed answers and hidden measuring text are excluded.

- Confirm visual treatment of the new Home layout on a physical device.
- Wire additional official images as they arrive, with a deliberate fallback for missing images.
- Supply owner photos for individual listings and connect reviews to the eventual backend.
- Align booking and detail pricing labels to daily rental everywhere.
Typography: increased small labels by two points and body text up to 14 points by one across Home, Discover, Car Details, reviews, FAQs, booking and date selection. Increased line spacing and room for card and service labels. Activity retains its earlier increase.

### Rental Details layout

- Show the supplied backgroundless car image fully above a curved white content sheet. Keep the title and bottom actions fixed while the image and details scroll together.
- Group the car identity, rental status, and reference at the top of the sheet. Shorten the primary-blue Next step guidance.
- Pair pickup and return dates, then show duration, pickup type, driving option, and insurance as simple rows. Remove raised boxes around location, payment, and owner information.
- Increase small text and line spacing; use rounded primary and secondary bottom buttons with room for wrapping labels.
- TypeScript reports no errors in RentalDetailsScreen after this update; existing compatibility errors remain elsewhere. Physical-device visual review is still needed.
Activity next steps: removed the shared reminder banner. Rental Details now uses a primary-blue Next step card for active returns and confirmed bookings awaiting payment, using the selected rental dates. Completed/canceled bookings retain their status summaries; pending requests retain their approval guidance in the booking sheet. TypeScript check remains blocked by existing React Native/StatusBar compatibility errors.
Profile: preserved the existing layout, replaced the renter workspace card with a primary-blue My bookings shortcut to Activity, hid vehicle management for renters, and added a driving-licence/document entry. Account, saved cars, payment preferences, addresses and support remain. Small text and line spacing now match the recent readability updates. Unbuilt account destinations remain UI placeholders; other roles retain their existing workspace controls.
Profile refinement: removed the blue My bookings card from the renter Profile at user request. The account sections now follow the profile identity card directly.
Profile switch: expanded the top identity card with a separated bottom row showing the active profile, short explanatory text, and a rounded primary-blue Switch profile button. It opens the existing Customer, Car Owner and Driver selector; additional stakeholder roles await their defined flows. Removed the duplicate standalone workspace card for other roles.
Messages: increased inbox labels and conversation previews by 1-2 points, with extra line spacing and badge space. Chat conversation typography is unchanged.
Visual direction update (2026-09-30): adopted soft monochrome styling with off-white backgrounds, white cards, near-black primary actions and neutral decorative tints. Home, Discover and Activity headers are now light with dark text. The shared bottom navigation is a floating black pill with five existing tabs, gray inactive icons and a subtle selected-tab highlight. Home and Discover car-card geometry, images, shadows and interactions are preserved. Success, warning and error colors retain their meaning. The legacy primaryBrandBlue token now maps to near-black for compatibility. TypeScript reports only existing map/React Native compatibility errors; device visual review remains pending.
Theme revision (2026-09-30): restored primary blue, navy headers and soft blue accents at user request. Kept the upgraded black pill navigation and lowered it by 8 points by reducing extra bottom padding from 10 to 2, preserving safe-area clearance. The monochrome theme decision above is superseded.
Navigation refinement: changed the floating pill to primary blue with pale inactive labels and a translucent white selected tab. Removed the remaining 2-point bottom padding and shifted the pill down up to 6 additional points, capped by the bottom inset.
Navigation colors: the floating bar now matches the Home header navy (primaryDark). The selected tab has a white background with navy icon and text. Retained the lowered position.
