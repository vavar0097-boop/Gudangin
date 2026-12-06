DO $$
BEGIN
  CREATE TYPE "UserRole" AS ENUM (
    'PENDING',
    'OWNER',
    'SALES',
    'SALES_ADMIN',
    'FINANCE',
    'COLLECTION',
    'DELIVERY',
    'WAREHOUSE'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS "UserProfile" (
  "id" TEXT NOT NULL,
  "fullName" TEXT,
  "email" TEXT,
  "passwordHash" TEXT,
  "role" "UserRole" NOT NULL DEFAULT 'PENDING',
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "UserProfile_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "UserProfile"
  ADD COLUMN IF NOT EXISTS "passwordHash" TEXT;

ALTER TABLE "UserProfile"
  DROP COLUMN IF EXISTS "clerkUserId";

CREATE UNIQUE INDEX IF NOT EXISTS "UserProfile_email_key"
  ON "UserProfile"("email");

CREATE TABLE IF NOT EXISTS "AuthSession" (
  "id" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AuthSession_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AuthSession_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "UserProfile"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX IF NOT EXISTS "AuthSession_tokenHash_key"
  ON "AuthSession"("tokenHash");

CREATE INDEX IF NOT EXISTS "AuthSession_userId_idx"
  ON "AuthSession"("userId");

CREATE INDEX IF NOT EXISTS "AuthSession_expiresAt_idx"
  ON "AuthSession"("expiresAt");

CREATE TABLE IF NOT EXISTS "AuthSetupState" (
  "key" TEXT NOT NULL,
  "completedAt" TIMESTAMP(3),
  CONSTRAINT "AuthSetupState_pkey" PRIMARY KEY ("key")
);

INSERT INTO "AuthSetupState" ("key", "completedAt")
VALUES ('first-owner', NULL)
ON CONFLICT ("key") DO NOTHING;

CREATE TABLE IF NOT EXISTS "AuthThrottle" (
  "key" TEXT NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "windowStartedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "blockedUntil" TIMESTAMP(3),
  CONSTRAINT "AuthThrottle_pkey" PRIMARY KEY ("key")
);
