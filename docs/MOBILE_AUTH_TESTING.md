# Mobile authentication and phone testing

## Connected flows

- Registration submits name, email, international phone number, password, selected role, and email/SMS preference.
- Signup verification accepts six digits, supports resend and changing channels, and opens the workspace only after the API succeeds.
- Signing in to an unverified account opens verification; tap Send code or choose the channel to resume.
- Password recovery accepts an email or phone. The code screen collects the code; the backend checks and consumes it together with the new password. Invalid codes can be corrected by going back.
- Login/session restoration uses the current API profile. The profile screen shows the account name and email.
- Tokens are stored with Expo SecureStore. Refresh calls are serialized and replacement tokens are saved before retrying protected requests. A lost refresh response requires signing in again rather than replaying an already rotated token.
- Logout revokes the server session, removes device credentials, and clears local workspace state. If the server is unreachable, logout shows an error so it can be retried.
- Only active memberships open workspaces. New owner/driver memberships show an approval screen; approval endpoints are not implemented yet. Renter signup activates the renter membership.
- Social sign-in buttons are hidden until their backend flow exists.

Bookings, payments, fleet data, messaging, and other non-auth features still use demo data. This integration does not connect those modules or implement identity-document approval. Contact verification does not mean identity verification.

## Run on a physical phone

1. Connect the phone and computer to the same trusted Wi-Fi network. Keep PostgreSQL running on the computer.
2. In `backend/.env`, check `HOST=0.0.0.0`, `PORT=3000`, and `AUTH_DELIVERY_MODE=local`. Keep the existing database URL and auth secrets. Never copy these secrets into the mobile project.
3. Start the backend in one terminal:

   ```bash
   cd backend
   npm run start:dev
   ```

4. Run `ipconfig` on Windows. Find the IPv4 address of the connected Wi-Fi/Ethernet adapter (for example `192.168.1.25`). Do not use localhost, a VPN adapter, or the PostgreSQL port.
5. Open `http://192.168.1.25:3000/api/v1/health` in the phone's browser, substituting your actual IP. If it cannot connect, check Windows Firewall access for Node on the private network, Wi-Fi client isolation, and VPN settings. Do not expose PostgreSQL to the phone or forward router ports.
6. Create `mobile/.env.local` from `mobile/.env.example` and set:

   ```dotenv
   EXPO_PUBLIC_API_URL=http://192.168.1.25:3000/api/v1
   ```

   This is the API address, not the Expo server address. The file is ignored by Git. Expo public variables are bundled into the app, so store only the public server URL here. See [Expo environment variables](https://docs.expo.dev/guides/environment-variables/).

   The shared URL is resolved in `mobile/src/config/api.ts`. `.env.local` takes priority; development builds fall back to `http://192.168.100.28:3000/api/v1` if the variable is missing. Update `.env.local` when changing networks or using ngrok. Release builds require an explicit URL and never use this fallback.

7. In a second terminal:

   ```bash
   cd mobile
   npx expo start --go --lan
   ```

   Scan the QR code in Expo Go. Restart Expo and reload the app after changing its API URL. The phone must run an Expo Go version compatible with the project's Expo SDK. A Metro tunnel does not expose the backend.

Local HTTP is only for development on the trusted LAN; deployment needs HTTPS. Native Expo Go requests do not need browser CORS changes. The API already defaults to listening on all interfaces; this task does not open firewall ports automatically.

## Test checklist

1. Choose Renter and register with a valid email, real-format international phone, and a 8–128-character password. Select Email.
2. Open the newest matching JSON file in `backend/.local/otp-outbox/` on the computer. Match its destination/channel and expiry, then enter its six-digit code on the phone. No email or SMS is sent in local delivery mode. Do not share or commit the outbox.
3. Try one incorrect code before the correct code. Confirm inline error feedback. Resend after the countdown and confirm the previous code no longer works.
4. Confirm the renter home opens and Profile shows your account name/email. Restart the app and confirm the session restores.
5. Log out, then log in using email/password and phone/password separately.
6. Request password recovery using the verified email. Read the new local code, enter it, set a new password, and sign in again. The old password must fail. An unverified phone intentionally does not receive a recovery code.
7. Repeat signup with a different email/phone and SMS selected. Confirm only phone verification is recorded.
8. Register an owner or driver account with fresh contacts. Confirm contact verification leads to the awaiting-approval screen.
9. Stop the backend and submit a request. Confirm a connection error rather than navigation into a workspace. Restart the backend and retry.

Use fresh contacts for separate test accounts. Database rate limits remain active, including one signup code per minute and five per hour. Deleting the Expo app does not delete the database account.

## Automated checks

From `mobile/`: `npm run test:auth` tests the actual auth client with mocked HTTP and secure storage: refresh serialization, credential persistence, invalidation, logout, network failure, validation messages, server changes, and lost refresh responses.

From `backend/`: `npm run test:auth:integration` tests the real development database and HTTP auth flow with temporary fixture accounts.

Phone interaction and secure storage behavior still need the manual checks above. iOS export validates bundling, not physical-device networking or visual layout.
