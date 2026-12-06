import "server-only";

import { getPrismaClient } from "@/lib/prisma";

const WINDOW_MS = 15 * 60 * 1000;
const DEFAULT_MAX_ATTEMPTS = 5;

function encodeBase64Url(value: Uint8Array) {
  let binary = "";
  for (const byte of value) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export async function makeThrottleKey(scope: string, identifier: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(`${scope}:${identifier}`),
  );
  return encodeBase64Url(new Uint8Array(digest));
}

export async function reserveAuthAttempt(
  key: string,
  maxAttempts = DEFAULT_MAX_ATTEMPTS,
) {
  const prisma = getPrismaClient();
  const now = new Date();
  const windowStartedAt = new Date(now.getTime() - WINDOW_MS);
  const blockedUntil = new Date(now.getTime() + WINDOW_MS);
  const records = await prisma.$queryRaw<Array<{ attempts: number }>>`
    INSERT INTO "AuthThrottle" ("key", "attempts", "windowStartedAt", "blockedUntil")
    VALUES (${key}, 1, ${now}, NULL)
    ON CONFLICT ("key") DO UPDATE SET
      "attempts" = CASE
        WHEN "AuthThrottle"."blockedUntil" > ${now}
          THEN GREATEST("AuthThrottle"."attempts", ${maxAttempts} + 1)
        WHEN "AuthThrottle"."windowStartedAt" <= ${windowStartedAt}
          THEN 1
        ELSE "AuthThrottle"."attempts" + 1
      END,
      "windowStartedAt" = CASE
        WHEN "AuthThrottle"."blockedUntil" > ${now}
          THEN "AuthThrottle"."windowStartedAt"
        WHEN "AuthThrottle"."windowStartedAt" <= ${windowStartedAt}
          THEN ${now}
        ELSE "AuthThrottle"."windowStartedAt"
      END,
      "blockedUntil" = CASE
        WHEN "AuthThrottle"."blockedUntil" > ${now}
          THEN "AuthThrottle"."blockedUntil"
        WHEN "AuthThrottle"."windowStartedAt" <= ${windowStartedAt}
          THEN NULL
        WHEN "AuthThrottle"."attempts" + 1 >= ${maxAttempts}
          THEN ${blockedUntil}
        ELSE NULL
      END
    RETURNING "attempts";
  `;

  return records[0].attempts <= maxAttempts;
}

export async function clearAuthFailures(key: string) {
  await getPrismaClient().authThrottle.deleteMany({ where: { key } });
}
