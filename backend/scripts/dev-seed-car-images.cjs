// Development fixtures only. Re-running preserves previously seeded vehicles and bookings.
require('dotenv').config({ quiet: true });
const { Client } = require('pg');
const { createHash, randomUUID } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../..');
async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Development only.');
  if (!['localhost','127.0.0.1','[::1]'].includes(new URL(process.env.DATABASE_URL).hostname)) throw new Error('This seed is restricted to a local development database.');
  const db = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
  await db.connect();
  try {
    const { rows: owners } = await db.query(`SELECT u.id,u.full_name,u.email,u.status,r.status AS owner_status
      FROM users u LEFT JOIN user_roles r ON r.user_id=u.id AND r.role='owner'
      WHERE u.full_name ILIKE '%nguchi%' OR u.email ILIKE '%nguchi%'`);
    if (process.argv.includes('--inspect')) { console.log(JSON.stringify(owners,null,2)); return; }
    const email = process.argv[2];
    const owner = owners.find(o => o.email.toLowerCase() === email?.toLowerCase());
    if (owner && process.argv.includes('--verify')) {
      const {rows} = await db.query(`SELECT v.registration,v.status AS verification,l.title,l.model_year,l.daily_rate,l.status,
        rental_availability(l.id) AS availability,l.image_url
        FROM owner_vehicles v JOIN rental_listings l ON l.id=v.id
        WHERE v.owner_id=$1 AND v.details->'developmentVerification'->>'method'='user-authorized-development-seed'
        ORDER BY v.registration`, [owner.id]);
      if (rows.length !== 11 || rows.some(r => r.verification !== 'verified' || r.status !== 'published' || r.availability !== 'available' || !r.image_url.startsWith('dev-asset:'))) throw new Error('Development fleet verification failed.');
      console.log(JSON.stringify({owner:owner.email,ownerStatus:owner.owner_status,verifiedAvailableVehicles:rows.length,uniqueImages:new Set(rows.map(r=>r.image_url)).size},null,2));
      return;
    }
    if (!owner || !process.argv.includes('--seed')) throw new Error('Specify the inspected owner email and --seed.');
    if (owner.status !== 'active') throw new Error('Owner user account is not active.');
    const fixtures = JSON.parse(fs.readFileSync(path.join(root,'catalog/development-vehicles.json'),'utf8'));
    const models = require('../../catalog/vehicles.json').models;
    const files = fs.readdirSync(path.join(root,'mobile/assets/images/cars'), {recursive:true}).filter(f => /\.(png|jpe?g|webp)$/i.test(f));
    if (files.length !== fixtures.length) throw new Error('Image directory changed; review fixture coverage.');
    await db.query('BEGIN');
    await db.query(`INSERT INTO user_roles(user_id,role,status,granted_at) VALUES($1,'owner','active',now())
      ON CONFLICT(user_id,role) DO UPDATE SET status='active',granted_at=coalesce(user_roles.granted_at,now())`, [owner.id]);
    const results = [];
    for (const [index, f] of fixtures.entries()) {
      if (!fs.existsSync(path.join(root,'mobile/assets/images/cars',f.path))) throw new Error(`Missing image ${f.path}`);
      const model = models.find(m => m.id === f.modelId);
      if (!model || f.year < model.fromYear || f.year > model.toYear) throw new Error(`Invalid model/year ${f.modelId}`);
      const hash = createHash('sha256').update(`car-image-fixtures-v1:${owner.id}:${f.path}`).digest('hex');
      const key = `${hash.slice(0,8)}-${hash.slice(8,12)}-4${hash.slice(13,16)}-a${hash.slice(17,20)}-${hash.slice(20,32)}`;
      const {rows:[existing]} = await db.query('SELECT id FROM owner_vehicles WHERE owner_id=$1 AND idempotency_key=$2',[owner.id,key]);
      if (existing) { results.push({id:existing.id,car:`${model.brand} ${model.model}`,existing:true}); continue; }
      const id = randomUUID();
      const pickup = {address:'Bonassama, Bonabéri, Douala (development pickup)',latitude:4.08215,longitude:9.66948};
      const specs = {transmission:f.transmission ?? 'Automatic',fuelType:f.fuelType ?? 'Petrol',seats:f.seats ?? 5,doors:5,drivetrain:f.drivetrain ?? 'FWD',airConditioning:true,airbags:true,reverseCamera:f.year>=2010,pushStart:f.year>=2012};
      const details = {catalogModelId:f.modelId,modelYear:f.year,registration:`DEV-NGU-${String(index+1).padStart(3,'0')}`,category:f.category,dailyRate:f.rate,pickup,mileageKm:Math.max(15000,(2026-f.year)*9500),specs,photoCount:1,developmentImageAsset:`dev-asset:${f.path}`,developmentVerification:{method:'user-authorized-development-seed',at:new Date().toISOString(),documentsWaived:true,syntheticSpecs:true,yearNote:f.note ?? 'Representative year from image filename'}};
      await db.query(`INSERT INTO owner_vehicles(id,owner_id,idempotency_key,request_hash,registration,details,status,submitted_at)
        VALUES($1,$2,$3,$4,$5,$6,'verified',now())`,[id,owner.id,key,hash,details.registration,JSON.stringify(details)]);
      await db.query(`INSERT INTO rental_listings(id,owner_id,title,daily_rate,deposit,delivery_fee,chauffeur_daily_fee,pickup_address,latitude,longitude,specs,image_url,status,catalog_model_id,model_year)
        VALUES($1,$2,$3,$4,0,3000,10000,$5,$6,$7,$8,$9,'published',$10,$11)`,[id,owner.id,`${model.brand} ${model.model}`,f.rate,pickup.address,pickup.latitude,pickup.longitude,JSON.stringify(specs),details.developmentImageAsset,f.modelId,f.year]);
      results.push({id,car:`${model.brand} ${model.model}`,year:f.year,rate:f.rate,existing:false});
    }
    await db.query('COMMIT');
    console.log(JSON.stringify({owner:owner.email,vehicles:results},null,2));
  } catch(e) { await db.query('ROLLBACK'); throw e; }
  finally { await db.end(); }
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
