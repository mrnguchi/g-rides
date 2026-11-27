require('dotenv').config({ quiet: true });
const { Client } = require('pg');
// Explicit IDs only: never bulk-approve vehicles or run against production.
async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Development only.');
  const [id, action] = process.argv.slice(2);
  if (!/^[0-9a-f-]{36}$/i.test(id ?? '')) throw new Error('Provide a vehicle UUID.');
  const client = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
  await client.connect();
  try {
    const { rows: [vehicle] } = await client.query('SELECT id,status,details FROM owner_vehicles WHERE id=$1', [id]);
    if (!vehicle) throw new Error('Vehicle not found.');
    console.log(JSON.stringify({ id, status: vehicle.status, details: vehicle.details }));
    const { rows: [published] } = await client.query("SELECT l.id,l.status,l.daily_rate,l.deposit,l.pickup_address,l.latitude,l.longitude FROM rental_listings l JOIN users u ON u.id=l.owner_id JOIN user_roles r ON r.user_id=l.owner_id AND r.role='owner' AND r.status='active' WHERE l.id=$1 AND l.status='published' AND u.status='active'", [id]);
    console.log(JSON.stringify({ customerVisibleListing: published ?? null }));
    if (action !== '--publish') return;
    await client.query('BEGIN');
    const { rows: [row] } = await client.query('SELECT * FROM owner_vehicles WHERE id=$1 FOR UPDATE', [id]);
    if (!['pending_verification', 'verified'].includes(row.status)) throw new Error('Submit all files before verification.');
    const { rows: [owner] } = await client.query("SELECT u.id FROM users u JOIN user_roles r ON r.user_id=u.id AND r.role='owner' AND r.status='active' WHERE u.id=$1 AND u.status='active'", [row.owner_id]);
    if (!owner) throw new Error('Owner account must be active.');
    const d = row.details;
    const model = require('../../catalog/vehicles.json').models.find(model => model.id === d.catalogModelId);
    if (!model || !Number.isInteger(d.dailyRate) || d.dailyRate < 1 || !d.pickup?.address || !Number.isFinite(d.pickup.latitude) || !Number.isFinite(d.pickup.longitude)) throw new Error('Complete the vehicle price and pickup details first.');
    const { rows: files } = await client.query('SELECT slot FROM owner_vehicle_files WHERE vehicle_id=$1', [id]);
    const required = ['registration','insurance','roadworthiness','other', ...Array.from({length: d.photoCount}, (_, i) => `photo-${i}`)];
    if (required.some(slot => !files.some(file => file.slot === slot))) throw new Error('Required files are missing.');
    // Same ID links the published listing to its private onboarding record; no duplicate on retry.
    await client.query(`INSERT INTO rental_listings(id,owner_id,title,daily_rate,deposit,pickup_address,latitude,longitude,specs,status,catalog_model_id,model_year)
      VALUES($1,$2,$3,$4,0,$5,$6,$7,$8,'published',$9,$10) ON CONFLICT(id) DO NOTHING`,
      [id,row.owner_id,`${model.brand} ${model.model}`,d.dailyRate,d.pickup.address,d.pickup.latitude,d.pickup.longitude,JSON.stringify(d.specs),d.catalogModelId,d.modelYear]);
    const { rows: [listing] } = await client.query('SELECT owner_id,status FROM rental_listings WHERE id=$1', [id]);
    if (listing.owner_id !== row.owner_id || listing.status !== 'published') throw new Error('Existing listing is not eligible for development publication.');
    await client.query("UPDATE owner_vehicles SET status='verified',details=details || $2::jsonb,updated_at=now() WHERE id=$1", [id,JSON.stringify({developmentVerification: {at: new Date().toISOString(), method: 'manual-development', depositXaf: 0}})]);
    await client.query('COMMIT');
    console.log('Verified and published for development. Deposit: 0 XAF.');
  } finally { await client.end(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
