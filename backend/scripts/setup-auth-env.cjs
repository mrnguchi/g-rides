const fs = require('node:fs');
const { randomBytes } = require('node:crypto');
if (!fs.existsSync('.env'))
  throw new Error('Create .env from .env.example first.');
let content = fs.readFileSync('.env', 'utf8');
for (const key of ['AUTH_JWT_SECRET', 'AUTH_OTP_SECRET']) {
  const line = new RegExp(`^${key}=([^\\r\\n]*)`, 'm');
  const current = content.match(line);
  if (current && current[1].trim() && current[1].trim() !== '""') continue;
  const replacement = `${key}=${randomBytes(48).toString('hex')}`;
  content = current
    ? content.replace(line, replacement)
    : `${content.trimEnd()}\n${replacement}\n`;
}
if (!/^AUTH_DELIVERY_MODE=/m.test(content))
  content += '\nAUTH_DELIVERY_MODE=local\n';
fs.writeFileSync('.env', content);
console.log(
  'Local auth secrets are configured. Existing values were preserved.',
);
