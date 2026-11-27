require('dotenv').config({ quiet: true });
const { Client } = require('pg');
async function main() {
  if (process.env.NODE_ENV === 'production') throw new Error('Development only.');
  const email = process.argv[2];
  if (!email) throw new Error('Provide the development account email.');
  const client = new Client({ connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 5000 });
  await client.connect();
  try {
    await client.query('BEGIN');
    const {rows: [user]} = await client.query('SELECT id,status FROM users WHERE lower(email)=lower($1) FOR UPDATE', [email]);
    if (!user || user.status !== 'active') throw new Error('Active account not found.');
    const {rows: [reviewer]} = await client.query("INSERT INTO users(full_name,email,phone) VALUES('Development licence fixture','licence-fixture@example.invalid','+19995550991') ON CONFLICT(email) DO UPDATE SET full_name=EXCLUDED.full_name RETURNING id");
    const {rows: [existing]} = await client.query('SELECT id FROM licence_submissions WHERE user_id=$1 ORDER BY submitted_at DESC,id DESC LIMIT 1', [user.id]);
    // Synthetic development approval only. No real licence or document verification is asserted.
    const result = existing
      ? await client.query("UPDATE licence_submissions SET status='approved',expires_on=CURRENT_DATE + INTERVAL '1 year',reviewed_at=now(),reviewed_by=$2,rejection_reason=NULL WHERE id=$1 RETURNING id,status,expires_on", [existing.id,reviewer.id])
      : await client.query("INSERT INTO licence_submissions(user_id,status,expires_on,reviewed_at,reviewed_by) VALUES($1,'approved',CURRENT_DATE + INTERVAL '1 year',now(),$2) RETURNING id,status,expires_on", [user.id,reviewer.id]);
    await client.query('COMMIT');
    console.log(JSON.stringify({email,developmentOnly: true,...result.rows[0]}));
  } catch(error) { await client.query('ROLLBACK'); throw error; }
  finally { await client.end(); }
}
main().catch(error => { console.error(error.message); process.exitCode=1; });
