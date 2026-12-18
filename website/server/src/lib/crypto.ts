import crypto from 'crypto';
import { config } from '../config/env';

const ENCRYPTED_PREFIX = 'enc:v1:';
const IV_BYTES = 12;

function deriveAes256Key(keyMaterial: string): Buffer {
  if (!keyMaterial || keyMaterial.length < 16) {
    throw new Error('BROKER_ENCRYPTION_KEY is missing or too short for credential encryption.');
  }
  return crypto.createHash('sha256').update(keyMaterial, 'utf8').digest();
}

/**
 * Returns true when a stored credential already uses RiskRule's AES-256-GCM envelope.
 */
export function isEncryptedSecret(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.startsWith(ENCRYPTED_PREFIX);
}

/**
 * Encrypts a sensitive broker credential using AES-256-GCM with a random 96-bit IV.
 * Fails closed when encryption key material is not configured.
 */
export function encryptSecret(
  plaintext: string,
  keyMaterial: string = config.brokerEncryptionKey,
): string {
  if (!plaintext) return plaintext;
  if (isEncryptedSecret(plaintext)) return plaintext;

  const key = deriveAes256Key(keyMaterial);
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${ENCRYPTED_PREFIX}${iv.toString('base64url')}:${authTag.toString('base64url')}:${encrypted.toString('base64url')}`;
}

/**
 * Encrypts optional nullable credential strings; returns null for null/undefined/empty values.
 */
export function encryptOptionalSecret(
  value: string | null | undefined,
  keyMaterial: string = config.brokerEncryptionKey,
): string | null {
  if (value === undefined || value === null || value === '') return null;
  return encryptSecret(value, keyMaterial);
}

/**
 * Encrypts broker credentials before persistence.
 * In production, fails closed if BROKER_ENCRYPTION_KEY is missing.
 */
export function protectBrokerField(
  value: string | null | undefined,
  keyMaterial: string = config.brokerEncryptionKey,
  isProd: boolean = config.isProd,
): string | null {
  if (value === undefined || value === null || value === '') return null;
  if (!keyMaterial) {
    if (isProd) {
      throw new Error('BROKER_ENCRYPTION_KEY is required in production to persist broker credentials.');
    }
    return value;
  }
  return encryptSecret(value, keyMaterial);
}

/**
 * Decrypts an AES-256-GCM credential envelope.
 * Legacy plaintext rows (without `enc:v1:` prefix) pass through for backward compatibility.
 */
export function decryptSecret(
  stored: string | null | undefined,
  keyMaterial: string = config.brokerEncryptionKey,
): string | null {
  if (stored === undefined || stored === null || stored === '') return null;
  if (!isEncryptedSecret(stored)) return stored;

  const payload = stored.slice(ENCRYPTED_PREFIX.length);
  const parts = payload.split(':');
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted credential envelope.');
  }

  const [ivB64, tagB64, dataB64] = parts;
  const key = deriveAes256Key(keyMaterial);
  const iv = Buffer.from(ivB64, 'base64url');
  const authTag = Buffer.from(tagB64, 'base64url');
  const ciphertext = Buffer.from(dataB64, 'base64url');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

/**
 * Masks any secret for safe logging/UI display without leaking key material.
 */
export function maskSecret(value: string | null | undefined): string | null {
  if (!value) return null;
  if (value.length <= 4) return '••••';
  return `••••${value.slice(-4)}`;
}

export interface BrokerConnectionLike {
  id: string;
  broker: string;
  accountAlias?: string | null;
  clientId?: string | null;
  isActive?: boolean | null;
  lastSyncedAt?: Date | null;
  createdAt?: Date | null;
  apiKey?: string | null;
  apiSecret?: string | null;
  accessToken?: string | null;
  refreshToken?: string | null;
  metadata?: string | null;
  user?: unknown;
}

/**
 * Strips all secret credential fields from a BrokerConnection record before sending to any client or admin.
 */
export function sanitizeBrokerConnection(conn: BrokerConnectionLike) {
  return {
    id: conn.id,
    broker: conn.broker,
    accountAlias: conn.accountAlias ?? null,
    clientId: conn.clientId ?? null,
    isActive: Boolean(conn.isActive),
    lastSyncedAt: conn.lastSyncedAt ?? null,
    createdAt: conn.createdAt ?? null,
    hasApiKey: Boolean(conn.apiKey),
    hasAccessToken: Boolean(conn.accessToken),
    ...(conn.user !== undefined ? { user: conn.user } : {}),
  };
}
