import { isValidPassword } from "@/lib/auth-validation";

// Cloudflare Workers rejects PBKDF2 iteration counts above 100,000.
const ITERATIONS = 100_000;
const FORMAT = "pbkdf2-sha256";
const VERIFIER_CONTEXT = new TextEncoder().encode("gudangin-password-verifier-v1");

function encodeBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeBase64Url(value: string): Uint8Array<ArrayBuffer> | null {
  try {
    const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(base64);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
  } catch {
    return null;
  }
}

async function deriveVerifier(
  password: string,
  salt: Uint8Array<ArrayBuffer>,
  iterations: number,
) {
  const passwordKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const derivedBits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    passwordKey,
    256,
  );
  const verifierKey = await crypto.subtle.importKey(
    "raw",
    derivedBits,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return crypto.subtle.sign("HMAC", verifierKey, VERIFIER_CONTEXT);
}

export async function hashPassword(password: string) {
  if (!isValidPassword(password)) {
    throw new Error("Password must contain between 12 and 128 characters.");
  }

  const salt = crypto.getRandomValues(new Uint8Array(16));
  const verifier = await deriveVerifier(password, salt, ITERATIONS);
  return `${FORMAT}$${ITERATIONS}$${encodeBase64Url(salt)}$${encodeBase64Url(new Uint8Array(verifier))}`;
}

export async function verifyPassword(password: string, encodedHash: string) {
  const [format, iterationsText, saltText, verifierText, extra] = encodedHash.split("$");
  const iterations = Number(iterationsText);
  const salt = decodeBase64Url(saltText ?? "");
  const verifier = decodeBase64Url(verifierText ?? "");

  if (
    extra !== undefined ||
    format !== FORMAT ||
    !Number.isSafeInteger(iterations) ||
    iterations < ITERATIONS ||
    iterations > ITERATIONS ||
    !salt ||
    salt.length !== 16 ||
    !verifier ||
    verifier.length !== 32
  ) {
    return false;
  }

  const passwordKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const derivedBits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations, hash: "SHA-256" },
    passwordKey,
    256,
  );
  const verifierKey = await crypto.subtle.importKey(
    "raw",
    derivedBits,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  return crypto.subtle.verify("HMAC", verifierKey, verifier, VERIFIER_CONTEXT);
}

export const DUMMY_PASSWORD_HASH =
  "pbkdf2-sha256$600000$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA";
