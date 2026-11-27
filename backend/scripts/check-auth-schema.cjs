require('dotenv').config({ quiet: true });
const { Client } = require('pg');
const { randomUUID } = require('node:crypto');
const assert = require('node:assert/strict');

// Run against a development database only. Every fixture is rolled back.
async function main() {
  if (process.env.NODE_ENV === 'production')
    throw new Error('Development check only');
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 5000,
  });
  await client.connect();
  let checks = 0;
  async function rejects(sql, params, code) {
    await client.query('SAVEPOINT constraint_check');
    let actual;
    try {
      await client.query(sql, params);
    } catch (error) {
      actual = error.code;
    }
    await client.query('ROLLBACK TO SAVEPOINT constraint_check');
    await client.query('RELEASE SAVEPOINT constraint_check');
    assert.equal(actual, code);
    checks++;
  }
  try {
    await client.query('BEGIN');
    const id = randomUUID();
    const email = `${id}@example.invalid`;
    const phone = '+19995550123';
    await client.query(
      'INSERT INTO users (id, full_name, email, phone) VALUES ($1, $2, $3, $4)',
      [id, 'Schema check', email, phone],
    );
    await rejects(
      'INSERT INTO users (full_name, email, phone) VALUES ($1, $2, $3)',
      ['Duplicate', email, '+19995550124'],
      '23505',
    );
    await rejects(
      'INSERT INTO users (full_name, email, phone) VALUES ($1, $2, $3)',
      ['Duplicate', `${randomUUID()}@example.invalid`, phone],
      '23505',
    );
    await rejects(
      "UPDATE users SET status = 'active' WHERE id = $1",
      [id],
      '23514',
    );
    await rejects(
      "UPDATE users SET phone = 'not-a-phone' WHERE id = $1",
      [id],
      '23514',
    );
    await rejects(
      "INSERT INTO user_roles (user_id, role) VALUES ($1, 'renter')",
      [randomUUID()],
      '23503',
    );
    await rejects(
      "INSERT INTO user_roles (user_id, role, status) VALUES ($1, 'owner', 'active')",
      [id],
      '23514',
    );
    await client.query(
      "UPDATE users SET status = 'active', email_verified_at = CURRENT_TIMESTAMP, updated_at = '2000-01-01' WHERE id = $1",
      [id],
    );
    const result = await client.query(
      'SELECT phone_verified_at, updated_at > $2::timestamptz AS touched FROM users WHERE id = $1',
      [id, '2000-01-01'],
    );
    assert.equal(result.rows[0].phone_verified_at, null);
    assert.equal(result.rows[0].touched, true);
    checks += 2;
    await client.query(
      'INSERT INTO password_credentials (user_id, password_hash) VALUES ($1, $2)',
      [id, 'test-fixture-not-a-real-password'],
    );
    await rejects('DELETE FROM users WHERE id = $1', [id], '23001');
    await rejects(
      "INSERT INTO auth_sessions (user_id, expires_at) VALUES ($1, CURRENT_TIMESTAMP - INTERVAL '1 second')",
      [id],
      '23514',
    );
    await rejects(
      "INSERT INTO verification_challenges (user_id, channel, purpose, destination, code_digest, digest_key_id, expires_at, attempt_count) VALUES ($1, 'email', 'signup', $2, $3, 'test', CURRENT_TIMESTAMP + INTERVAL '5 minutes', 6)",
      [id, email, 'a'.repeat(64)],
      '23514',
    );
    const session = randomUUID();
    await client.query(
      "INSERT INTO auth_sessions (id, user_id, expires_at) VALUES ($1, $2, CURRENT_TIMESTAMP + INTERVAL '1 day')",
      [session, id],
    );
    await client.query(
      "INSERT INTO refresh_tokens (session_id, token_hash, expires_at) VALUES ($1, $2, CURRENT_TIMESTAMP + INTERVAL '1 hour')",
      [session, 'b'.repeat(64)],
    );
    await client.query('DELETE FROM auth_sessions WHERE id = $1', [session]);
    assert.equal(
      (
        await client.query(
          'SELECT count(*)::int AS total FROM refresh_tokens WHERE session_id = $1',
          [session],
        )
      ).rows[0].total,
      0,
    );
    checks++;
    console.log(
      `${checks} database constraint checks passed; fixtures will be rolled back.`,
    );
  } finally {
    await client.query('ROLLBACK');
    await client.end();
  }
}

main().catch((error) => {
  console.error(
    'Schema verification failed. Check the local connection and applied migration. No fixtures were committed.',
  );
  console.error({
    code: error.code,
    constraint: error.constraint,
    expected: error.expected,
    actual: error.actual,
  });
  process.exitCode = 1;
});
