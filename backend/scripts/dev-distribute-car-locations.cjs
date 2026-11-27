// Synthetic pickup points for the local development fleet, not real handover addresses.
require('dotenv').config({ quiet: true });
const { Client } = require('pg');
const { createHash } = require('node:crypto');

const areas = [
  { town: 'Limbe', address: 'Mile 2, Limbe', latitude: 4.027, longitude: 9.218 },
  { town: 'Buea', address: 'Molyko, Buea', latitude: 4.157, longitude: 9.29 },
  { town: 'Douala', address: 'Bonamoussadi, Douala', latitude: 4.088, longitude: 9.741 },
  { town: 'Limbe', address: 'Bota, Limbe', latitude: 4.016, longitude: 9.188 },
  { town: 'Buea', address: 'Muea, Buea', latitude: 4.166, longitude: 9.321 },
  { town: 'Douala', address: 'Akwa, Douala', latitude: 4.051, longitude: 9.698 },
  { town: 'Limbe', address: 'Mile 4, Limbe', latitude: 4.043, longitude: 9.232 },
  { town: 'Buea', address: 'Great Soppo, Buea', latitude: 4.147, longitude: 9.263 },
  { town: 'Douala', address: 'Bonaberi, Douala', latitude: 4.083, longitude: 9.672 },
];

async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Development only.');
  if (!['localhost', '127.0.0.1', '[::1]'].includes(new URL(process.env.DATABASE_URL).hostname)) {
    throw new Error('Only a local development database is supported.');
  }
  const db = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
  await db.connect();
  try {
    await db.query('BEGIN');
    const { rows } = await db.query(`SELECT v.id, v.registration FROM owner_vehicles v
      JOIN users u ON u.id=v.owner_id JOIN rental_listings l ON l.id=v.id
      WHERE lower(u.email)=$1
      AND v.details->'developmentVerification'->>'method'='user-authorized-development-seed'
      ORDER BY v.registration FOR UPDATE OF v,l`, ['mrnguchi01@gmail.com']);
    if (!rows.length) throw new Error('No seeded development cars found.');
    const counts = {};
    for (const [index, car] of rows.entries()) {
      const area = areas[index % areas.length];
      // Stable pseudo-random offsets keep repeat runs identical and points near each neighbourhood.
      const hash = createHash('sha256').update(car.id).digest();
      const pickup = {
        address: area.address,
        latitude: area.latitude + (hash.readUInt16BE(0) / 65535 - 0.5) * 0.003,
        longitude: area.longitude + (hash.readUInt16BE(2) / 65535 - 0.5) * 0.003,
      };
      await db.query(`UPDATE owner_vehicles SET details=jsonb_set(details,'{pickup}',$2::jsonb),updated_at=now() WHERE id=$1`, [car.id, JSON.stringify(pickup)]);
      await db.query(`UPDATE rental_listings SET pickup_address=$2,latitude=$3,longitude=$4,
        version=version+1,updated_at=now() WHERE id=$1`, [car.id, pickup.address, pickup.latitude, pickup.longitude]);
      counts[area.town] = (counts[area.town] ?? 0) + 1;
    }
    const { rows: [verification] } = await db.query(`SELECT count(*)::int AS total,
      count(DISTINCT (l.latitude,l.longitude))::int AS unique_locations,
      bool_and(l.latitude=(v.details->'pickup'->>'latitude')::float8
        AND l.longitude=(v.details->'pickup'->>'longitude')::float8
        AND l.pickup_address=v.details->'pickup'->>'address') AS records_match
      FROM owner_vehicles v JOIN rental_listings l ON l.id=v.id WHERE v.id=ANY($1::uuid[])`, [rows.map(car => car.id)]);
    if (!verification.records_match || verification.unique_locations !== rows.length) throw new Error('Location verification failed.');
    await db.query('COMMIT');
    console.log(JSON.stringify({ towns: counts, ...verification }, null, 2));
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    await db.end();
  }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
