-- Pixoshot Postgres schema (Better Auth + application data)
-- Run once on your database: psql "$DATABASE_URL" -f backend/postgres_schema.sql

-- ---------------------------------------------------------------------
-- Better Auth core tables
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS "user" (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    "emailVerified" BOOLEAN NOT NULL DEFAULT FALSE,
    image TEXT,
    "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
    "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS "session" (
    id TEXT PRIMARY KEY,
    token TEXT NOT NULL UNIQUE,
    "userId" TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
    "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_session_userId ON "session"("userId");

CREATE TABLE IF NOT EXISTS "account" (
    id TEXT PRIMARY KEY,
    "userId" TEXT NOT NULL REFERENCES "user"(id) ON DELETE CASCADE,
    "providerId" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "accessToken" TEXT,
    "refreshToken" TEXT,
    "idToken" TEXT,
    "accessTokenExpiresAt" TIMESTAMP,
    "refreshTokenExpiresAt" TIMESTAMP,
    scope TEXT,
    password TEXT,
    "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
    "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_account_userId ON "account"("userId");

CREATE TABLE IF NOT EXISTS "verification" (
    id TEXT PRIMARY KEY,
    identifier TEXT NOT NULL,
    value TEXT NOT NULL,
    "expiresAt" TIMESTAMPTZ NOT NULL,
    "createdAt" TIMESTAMP,
    "updatedAt" TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_verification_identifier ON "verification"(identifier);

-- ---------------------------------------------------------------------
-- Application tables (documents stored in JSONB)
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT,
    data JSONB NOT NULL DEFAULT '{}'::jsonb,
    "createdAt" TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

CREATE TABLE IF NOT EXISTS images (
    id TEXT PRIMARY KEY,
    "userId" TEXT NOT NULL,
    data JSONB NOT NULL DEFAULT '{}'::jsonb,
    "createdAt" TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_images_userId ON images("userId");

CREATE TABLE IF NOT EXISTS generations (
    id TEXT PRIMARY KEY,
    "userId" TEXT NOT NULL,
    data JSONB NOT NULL DEFAULT '{}'::jsonb,
    "createdAt" TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_generations_userId ON generations("userId");

CREATE TABLE IF NOT EXISTS credit_transactions (
    id TEXT PRIMARY KEY,
    "transactionId" TEXT UNIQUE,
    "userId" TEXT NOT NULL,
    data JSONB NOT NULL DEFAULT '{}'::jsonb,
    "createdAt" TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_credit_tx_userId ON credit_transactions("userId");
CREATE INDEX IF NOT EXISTS idx_credit_tx_transactionId ON credit_transactions("transactionId");

CREATE TABLE IF NOT EXISTS legal_consents (
    id TEXT PRIMARY KEY,
    "userId" TEXT NOT NULL,
    version TEXT NOT NULL,
    data JSONB NOT NULL DEFAULT '{}'::jsonb,
    "acceptedAt" TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_consent_userId ON legal_consents("userId");

CREATE TABLE IF NOT EXISTS user_templates (
    id TEXT PRIMARY KEY,
    "userId" TEXT NOT NULL,
    data JSONB NOT NULL DEFAULT '{}'::jsonb,
    "createdAt" TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_templates_userId ON user_templates("userId");
