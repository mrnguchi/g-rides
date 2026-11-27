// Local development fallback. An explicit .env.local URL (including ngrok) takes priority.
// Release builds must supply their own server URL and never fall back to this computer.
export const DEVELOPMENT_API_URL = "https://urging-obsessed-smashing.ngrok-free.dev/api/v1";

const configuredUrl = process.env.EXPO_PUBLIC_API_URL?.trim();
export const API_BASE_URL = (
  configuredUrl || (__DEV__ ? DEVELOPMENT_API_URL : "")
).replace(/\/+$/, "");
