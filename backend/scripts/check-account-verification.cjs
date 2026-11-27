const path = require('node:path');
require('dotenv').config({ path: path.join(__dirname, '../.env'), quiet: true });
const { Client } = require('pg');

async function main() {
  const identifiers = process.argv.slice(2).map(value => value.trim().toLowerCase());
  if (!identifiers.length) throw new Error('Pass the account email or international phone number.');
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    // Read only. Never print passwords, codes, tokens, or connection credentials.
    const { rows } = await client.query(`
      SELECT u.id, u.email, u.status,
        u.email_verified_at IS NOT NULL AS email_verified,
        u.phone_verified_at IS NOT NULL AS phone_verified,
        u.last_login_at,
        (SELECT count(*)::int FROM verification_challenges c WHERE c.user_id = u.id AND c.purpose = 'signup' AND c.consumed_at IS NOT NULL) AS completed_signup_verifications,
        (SELECT count(*)::int FROM auth_sessions s WHERE s.user_id = u.id) AS sessions_created
      FROM users u WHERE u.email = ANY($1::text[]) OR u.phone = ANY($1::text[])
    `, [identifiers]);
    console.log(JSON.stringify(rows.map(({ email, ...row }) => ({ ...row, email: email.slice(0, 2) + '***@' + email.split('@')[1] })), null, 2));
  } finally { await client.end(); }
}
main().catch(() => { console.error('Account check failed. Verify the local database configuration and identifier.'); process.exitCode = 1; });
