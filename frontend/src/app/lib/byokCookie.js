import crypto from 'node:crypto';

export const BYOK_COOKIE_NAME = 'pixoshot_byok';
export const ALLOWED_BYOK_PROVIDERS = ['gemini', 'bfl', 'openai'];

function getSecret() {
  const secret = (process.env.BYOK_COOKIE_SECRET || process.env.BETTER_AUTH_SECRET || '').trim();
  if (!secret) {
    if (process.env.NODE_ENV === 'production' && process.env.NEXT_PHASE !== 'phase-production-build') {
      throw new Error('BETTER_AUTH_SECRET is required to encrypt BYOK cookies.');
    }
    return 'dev-only-insecure-secret-change-me';
  }
  return secret;
}

function deriveKey() {
  return crypto.createHash('sha256').update(getSecret(), 'utf8').digest();
}

export function encryptByokPayload(payload) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveKey(), iv);
  const plaintext = Buffer.from(JSON.stringify(payload || {}), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptByokPayload(cookieValue) {
  if (!cookieValue || typeof cookieValue !== 'string') return {};
  try {
    const parts = cookieValue.split('.');
    if (parts.length !== 3) return {};
    const iv = Buffer.from(parts[0], 'base64url');
    const tag = Buffer.from(parts[1], 'base64url');
    const encrypted = Buffer.from(parts[2], 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', deriveKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    const parsed = JSON.parse(decrypted.toString('utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function configuredMapFromPayload(payload) {
  return {
    gemini: Boolean(payload?.gemini),
    bfl: Boolean(payload?.bfl),
    openai: Boolean(payload?.openai),
  };
}
