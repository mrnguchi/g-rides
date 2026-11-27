// Read-only credential check. Never print credentials or signed URLs.
require('dotenv').config({ quiet: true });
const { v2: cloudinary } = require('cloudinary');
const { CLOUDINARY_CLOUD_NAME: cloud_name, CLOUDINARY_API_KEY: api_key, CLOUDINARY_API_SECRET: api_secret } = process.env;
if (!cloud_name || !api_key || !api_secret) {
  console.error('Cloudinary credentials are incomplete.');
  process.exitCode = 1;
} else {
  cloudinary.api.ping({ cloud_name, api_key, api_secret, timeout: 15000 })
    .then(result => {
      if (result.status !== 'ok') throw new Error();
      console.log('Cloudinary authentication succeeded. No files were uploaded.');
    })
    .catch(error => {
      console.error(`Cloudinary authentication check failed (HTTP ${error.http_code ?? 'unavailable'}).`);
      process.exitCode = 1;
    });
}
