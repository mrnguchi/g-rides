# Development licence fixtures

On 2026-10-22, `mrnguchi01@gmail.com` received a synthetic approved licence record valid through 2027-10-22, at the user's request, to exercise self-drive bookings. This does not represent verification of a real licence. No identity document was fabricated or uploaded.

The reviewer foreign key identifies `licence-fixture@example.invalid` (Development licence fixture), not a real reviewer. No reviewer privileges or login credentials were granted to that fixture account. Production licence checks remain unchanged.

The explicit-account helper `backend/scripts/dev-approve-licence.cjs <email>` refuses `NODE_ENV=production`. It is for the local development database only.
