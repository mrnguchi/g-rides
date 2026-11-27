# Mobile rental API wiring

## Connected

- Home and Explore load published backend listings, preserving their actual pins.
- Booking submission and pending cancellation call authenticated rental endpoints.
  The sending state only becomes successful after the server responds.
- Submission keys and their original payloads survive timeouts and app restarts in
  SecureStore, scoped by account/listing. Retrying an unresolved submission resolves
  that original request before changed details can be submitted.
- Activity loads saved customer requests and accepted/confirmed rentals. Declined,
  expired and canceled requests remain visible in History.
- Owner dashboard and inbox load real owner requests. Accept/decline waits for the
  backend; acceptance displays **Awaiting payment**, not a paid booking.
- Fleet shows backend listings and saves their rate/specification/availability edits.
- Rental details opens the existing payment obligation. Initiation uses a persisted
  idempotency key, and the UI reads status on reopen/reconnect. Only verified failure
  exposes retry; a disconnected/unknown wallet outcome is not shown as failed.
- Rental lists refresh while foregrounded every 30 seconds and on app resume.
  The backend remains responsible for payment polling and expiry.
- Customer and owner notification inboxes read persisted notices. Foreground push
  refreshes data; tapping a push fetches the rental with authorization checks before
  opening the appropriate workspace/details. Cold-start responses are handled too.

The UI development profile switch does not grant an active server owner role.
Live owner actions need an approved owner account, and the marketplace needs
published backend listings. An empty database displays empty lists, not mock cars.

## Boundaries

Vehicle onboarding/document uploads and publication review remain the existing
separate workflow; adding a vehicle in that UI is not yet a published backend
listing. Document edits are still local UI data, not server document uploads.
Owner earnings/payouts, messaging and maintenance remain their existing workflows.
No completion/return status is inferred from the calendar: backend confirmation
does not imply that pickup or return occurred.

## Android push setup

Linked Expo project: `@mrnguchi/g-rides`.
Project ID: `e52762c4-1eec-4579-b68a-d5b43f59a040`.
Android application ID: `com.mrnguchi.grides`.

1. Create a Firebase project and register an Android app with that application ID.
2. Download its **google-services.json** to `mobile/google-services.json`.
   `app.config.js` includes it when present. This is public app configuration.
3. In Firebase **Project settings → Service accounts**, generate a private key.
   Store it outside the repository; do not add it to the mobile build.
4. From `mobile`, run:

   ```powershell
   npx eas-cli@latest credentials --platform android
   ```

   Choose the development profile, then **Google Service Account → Manage your
   Google Service Account Key for Push Notifications (FCM V1)** and upload that key.
   The Expo project dashboard's Credentials page can also upload it.
5. After the Firebase app config and FCM credential are ready:

   ```powershell
   npx eas-cli@latest build --platform android --profile development
   ```

   Let EAS generate an Android signing keystore if needed. Install the resulting
   APK on the Android phone. Start Metro with `npx expo start --dev-client`.
6. Sign in and allow notifications. Device registration is tied to that user's
   active backend session and retries on app resume. Expo Go is skipped gracefully.
7. Set `PUSH_ENABLED=true` in `backend/.env` and restart the backend. If Expo push
   access-token security is enabled, set the backend-only `EXPO_ACCESS_TOKEN` too.
   Keep ngrok and the backend running for incoming payment callbacks/background jobs.
8. Using separate customer/owner accounts and a real published listing, submit a
   request with the owner app backgrounded. Verify the owner push opens that request;
   accept it and verify the customer's push opens the saved payment obligation.
   Reopen both apps and check the same state persists. Never use a paid wallet to
   test the demo gateway.

No Android cloud build or real-device push delivery has been performed by the
automated checks. Firebase config/FCM credentials are required before that check.

Sources: [Expo FCM credentials](https://docs.expo.dev/push-notifications/fcm-credentials/),
[push setup](https://docs.expo.dev/push-notifications/push-notifications-setup/).

## Checks

- `npx tsc --noEmit`: mobile TypeScript integration.
- `npm run test:rentals`: saved retry keys, account isolation, status/amount mapping,
  and unmodified listing coordinates, using fake storage/transport.
- `npx expo config --type public`: plugin/project/package configuration.

No check initiates a real payment or sends a real notification.
