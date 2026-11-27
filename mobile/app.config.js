const fs = require("node:fs");

module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    // Expo Go and local JS development remain usable before Firebase setup.
    ...(fs.existsSync("./google-services.json")
      ? { googleServicesFile: "./google-services.json" }
      : {}),
  },
});
