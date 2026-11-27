// Read-only: never calls collect/withdraw and never prints credentials/balances.
require('dotenv').config({ quiet: true });
async function main() {
  if (
    process.env.CAMPAY_ENVIRONMENT !== 'demo' ||
    process.env.CAMPAY_BASE_URL !== 'https://demo.campay.net'
  )
    throw new Error('Demo configuration required.');
  const base = process.env.CAMPAY_BASE_URL;
  const auth = await fetch(`${base}/api/token/`, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      username: process.env.CAMPAY_APP_USERNAME,
      password: process.env.CAMPAY_APP_PASSWORD,
    }),
  });
  if (!auth.ok)
    throw new Error(
      `CamPay username/password authentication rejected (HTTP ${auth.status}).`,
    );
  const data = await auth.json();
  if (!data.token || typeof data.token !== 'string')
    throw new Error('Authentication response did not contain a token.');
  console.log('Demo username/password authentication: OK');
  for (const [label, token] of [
    ['Issued token', data.token],
    ['Permanent token', process.env.CAMPAY_PERMANENT_ACCESS_TOKEN],
  ]) {
    if (!token) continue;
    const response = await fetch(`${base}/api/balance/`, {
      headers: { Authorization: `Token ${token}` },
      redirect: 'error',
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok)
      throw new Error(`${label} rejected (HTTP ${response.status}).`);
    const balance = await response.json();
    if (balance.currency !== 'XAF' || !Object.hasOwn(balance, 'total_balance'))
      throw new Error('Unexpected balance response.');
    console.log(`${label} authenticated read-only request: OK`);
  }
  console.log('No payment was initiated.');
}
main().catch((error) => {
  // Only our own bounded messages; network exceptions can include request details.
  const safe =
    /^(CamPay |Demo configuration|Authentication response|Issued token rejected|Permanent token rejected|Unexpected balance)/.test(
      error.message,
    );
  console.error(
    safe
      ? error.message
      : 'CamPay authentication check could not connect. No payment was initiated.',
  );
  process.exitCode = 1;
});
