# Development image fleet

Created for **Mr Nguchi — mrnguchi01@gmail.com**, with explicit user authorization on 31 October 2026. The account now has an active owner role. Existing customer data is retained.

- 11 verified owner vehicles and 11 published listings, one per image in `mobile/assets/images/cars`.
- Registrations `DEV-NGU-001` through `DEV-NGU-011` identify these fixtures.
- Prices range from 15,000 to 90,000 XAF/day. Deposit is zero; delivery is 3,000 XAF and driver service is 10,000 XAF/day.
- Pickup: Bonassama, Bonabéri, Douala. Coordinates and specifications are development fixtures, not claims about actual vehicles.
- Document/photo-upload checks were waived for these records. No fabricated identity documents or Cloudinary uploads were created. The dedicated bundled image appears on the car cards and details screens.
- GLE uses the supplied coupe image for a 2022 test listing. The undated 4Runner uses a synthetic 2015 year. Neither assignment changes general catalogue image coverage.
- Sign out and back in to refresh the account's roles, then switch to Owner. Use a different account to book these cars: self-booking remains prohibited.

Source: `catalog/development-vehicles.json`. Image references are generated with `node scripts/sync-development-vehicle-images.cjs`.

From `backend`, run:

```sh
node scripts/dev-seed-car-images.cjs mrnguchi01@gmail.com --seed
node scripts/dev-seed-car-images.cjs mrnguchi01@gmail.com --verify
```

Seeding is restricted to a local non-production database. Per-owner, per-image idempotency keys preserve existing fixtures on reruns. Verification expects the initial available state; it will intentionally fail once a test rental occupies a car.
