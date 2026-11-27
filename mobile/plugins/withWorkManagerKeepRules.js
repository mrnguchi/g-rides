const fs = require('node:fs/promises');
const path = require('node:path');
const { withDangerousMod } = require('@expo/config-plugins');

// WorkManager creates its Room implementation through reflection at startup.
// Keep its generated constructor in optimized release APKs.
const rules = `
# G-Rides: preserve WorkManager's reflected Room implementation.
-keep class androidx.work.impl.WorkDatabase { *; }
-keep class androidx.work.impl.WorkDatabase_Impl { public <init>(); }
`;

module.exports = config => withDangerousMod(config, ['android', async config => {
  const file = path.join(config.modRequest.platformProjectRoot, 'app', 'proguard-rules.pro');
  const existing = await fs.readFile(file, 'utf8');
  if (!existing.includes('# G-Rides: preserve WorkManager')) {
    await fs.writeFile(file, existing.trimEnd() + '\n' + rules);
  }
  return config;
}]);
