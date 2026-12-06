const SETUP_CHALLENGE = new TextEncoder().encode("gudangin-first-owner-setup-v1");

export async function verifyOwnerSetupToken(expected: string, provided: string) {
  if (expected.length < 32 || provided.length > 256) {
    return false;
  }

  const expectedKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(expected),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", expectedKey, SETUP_CHALLENGE);
  const providedKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(provided),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  return crypto.subtle.verify("HMAC", providedKey, signature, SETUP_CHALLENGE);
}
