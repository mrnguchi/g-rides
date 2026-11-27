// Export native icon sizes; keep the original logo silhouette for system masks.
const fs = require('node:fs');
const path = require('node:path');
const sharp = require('../backend/node_modules/sharp');
const root = path.resolve(__dirname, '..');
const output = path.join(root, 'mobile/assets/branding');

async function main() {
  await sharp(path.join(output, 'launcher-source.png')).resize(1024, 1024).flatten({ background: '#FFFFFF' }).png().toFile(path.join(output, 'app-icon.png'));
  const logo = fs.readFileSync(path.join(root, 'mobile/assets/images/logo-blue.png')).toString('base64');
  // SVG alpha masks preserve the supplied mark, including its road cutouts.
  const mask = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024"><defs><filter id="white"><feColorMatrix type="matrix" values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0"/></filter></defs><image href="data:image/png;base64,${logo}" x="246" y="236" width="532" height="552" filter="url(#white)"/></svg>`;
  fs.writeFileSync(path.join(output, 'system-logo.svg'), mask);
  await sharp(Buffer.from(mask)).png().toFile(path.join(output, 'monochrome-icon.png'));
  await sharp(Buffer.from(mask)).resize(96, 96).png().toFile(path.join(output, 'notification-icon.png'));
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
