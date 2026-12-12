import crypto from 'node:crypto';
import {
  PROVIDER_IDS,
  type ByokPayload,
  type ConfiguredProvidersMap,
  type ProviderId,
} from '../../types/providers';

export const BYOK_COOKIE_NAME = 'pixoshot_byok';
export const ALLOWED_BYOK_PROVIDERS: readonly ProviderId[] = PROVIDER_IDS;

/**
 * Browsers silently drop a cookie whose `name=value` pair exceeds ~4 KB. Keep a safety
 * margin for the other cookie attributes, and fail loudly instead of losing every key.
 */
export const MAX_BYOK_COOKIE_BYTES = 3800;

export function isProviderId(value: string): value is ProviderId {
  return (ALLOWED_BYOK_PROVIDERS as readonly string[]).includes(value);
}

function getSecret(): string {
  const secret = (process.env.BYOK_COOKIE_SECRET || '').trim();
  if (!secret) {
    if (process.env.NODE_ENV === 'production' && process.env.NEXT_PHASE !== 'phase-production-build') {
      throw new Error('BYOK_COOKIE_SECRET is required to encrypt BYOK cookies.');
    }
    return 'dev-only-insecure-secret-change-me';
  }
  return secret;
}

function deriveKey(): Buffer {
  return crypto.createHash('sha256').update(getSecret(), 'utf8').digest();
}

export function encryptByokPayload(payload: ByokPayload): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveKey(), iv);
  const plaintext = Buffer.from(JSON.stringify(payload || {}), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

export function decryptByokPayload(cookieValue: string): ByokPayload {
  if (!cookieValue || typeof cookieValue !== 'string') return {};
  try {
    const parts = cookieValue.split('.');
    if (parts.length !== 3) return {};
    const [ivPart, tagPart, encryptedPart] = parts;
    if (!ivPart || !tagPart || !encryptedPart) return {};
    const iv = Buffer.from(ivPart, 'base64url');
    const tag = Buffer.from(tagPart, 'base64url');
    const encrypted = Buffer.from(encryptedPart, 'base64url');
    const decipher = crypto.createDecipheriv('aes-256-gcm', deriveKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    const parsed: unknown = JSON.parse(decrypted.toString('utf8'));
    if (!parsed || typeof parsed !== 'object') return {};
    const result: ByokPayload = {};
    for (const provider of ALLOWED_BYOK_PROVIDERS) {
      const val = (parsed as Record<string, unknown>)[provider];
      if (typeof val === 'string' && val.trim()) {
        result[provider] = val;
      }
    }
    return result;
  } catch {
    return {};
  }
}

/** Returns the cookie byte length, so callers can reject a value a browser would drop. */
export function byokCookieByteLength(value: string): number {
  return Buffer.byteLength(`${BYOK_COOKIE_NAME}=${value}`, 'utf8');
}

export function isByokCookieTooLarge(value: string): boolean {
  return byokCookieByteLength(value) > MAX_BYOK_COOKIE_BYTES;
}

export function configuredMapFromPayload(payload: ByokPayload): ConfiguredProvidersMap {
  const configured = {} as ConfiguredProvidersMap;
  for (const provider of PROVIDER_IDS) {
    configured[provider] = Boolean(payload?.[provider]);
  }
  return configured;
}
