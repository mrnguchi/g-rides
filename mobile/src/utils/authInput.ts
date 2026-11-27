/** Keep the API format international while letting Cameroon users enter nine local digits. */
export function normalizePhone(value: string): string {
  const compact = value.trim().replace(/[\s().-]/g, "");
  if (/^\+[1-9]\d{7,14}$/.test(compact)) return compact;
  if (/^00[1-9]\d{7,14}$/.test(compact)) return `+${compact.slice(2)}`;
  if (/^237\d{9}$/.test(compact)) return `+${compact}`;
  if (/^\d{9}$/.test(compact)) return `+237${compact}`;
  throw new Error(
    "Enter a valid nine-digit phone number, or include its country code.",
  );
}

export function localCameroonPhone(value: string): string {
  const compact = value.trim().replace(/[\s().-]/g, "");
  return compact.replace(/^(?:\+237|00237|237)(?=\d{9}$)/, "");
}

export function normalizeIdentifier(value: string): string {
  const identifier = value.trim();
  return identifier.includes("@")
    ? identifier.toLowerCase()
    : normalizePhone(identifier);
}
