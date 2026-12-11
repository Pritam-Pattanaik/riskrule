import crypto from 'crypto';

const ORG_CODE_REGEX = /^[A-Z0-9][A-Z0-9_-]{2,23}$/;
const ORG_LOGIN_ID_REGEX = /^[A-Z0-9][A-Z0-9._-]{1,39}$/;

const TEMP_UPPER = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const TEMP_LOWER = 'abcdefghijkmnopqrstuvwxyz';
const TEMP_DIGITS = '23456789';
const TEMP_SYMBOLS = '@#$%!*-_';
const TEMP_ALL = TEMP_UPPER + TEMP_LOWER + TEMP_DIGITS + TEMP_SYMBOLS;

/**
 * Generates a 12-character CSPRNG temporary password guaranteed to satisfy
 * password complexity rules while avoiding ambiguous or HTML-escaped chars.
 */
export function generateTemporaryPassword(length = 12): string {
  const targetLen = Math.max(12, length);
  const chars: string[] = [
    TEMP_UPPER[crypto.randomInt(TEMP_UPPER.length)],
    TEMP_LOWER[crypto.randomInt(TEMP_LOWER.length)],
    TEMP_DIGITS[crypto.randomInt(TEMP_DIGITS.length)],
    TEMP_SYMBOLS[crypto.randomInt(TEMP_SYMBOLS.length)],
  ];
  while (chars.length < targetLen) {
    chars.push(TEMP_ALL[crypto.randomInt(TEMP_ALL.length)]);
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

/**
 * Normalizes and validates a public organization handle/code (e.g. "APEX", "ALPHA-DESK").
 */
export function normalizeOrgCode(raw: string): string {
  const normalized = (raw || '').trim().toUpperCase();
  if (!ORG_CODE_REGEX.test(normalized)) {
    throw new Error('Organization code must be 3-24 characters (letters, numbers, hyphen, or underscore).');
  }
  return normalized;
}

/**
 * Normalizes an organization-scoped member login ID (e.g. "ST-104", "RAHUL_01").
 */
export function normalizeOrgLoginId(raw: string): string {
  const normalized = (raw || '').trim().toUpperCase();
  if (!ORG_LOGIN_ID_REGEX.test(normalized)) {
    throw new Error('Login ID must be 2-40 characters (letters, numbers, dot, hyphen, or underscore).');
  }
  return normalized;
}

/**
 * Generates a collision-free internal email for org-provisioned students who do not supply an email.
 */
export function buildSyntheticStudentEmail(organizationId: string, orgLoginId: string): string {
  const safeLogin = normalizeOrgLoginId(orgLoginId)
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '_');
  const orgPrefix = organizationId.replace(/[^a-z0-9]/gi, '').slice(0, 8).toLowerCase() || 'org';
  return `${safeLogin}.${orgPrefix}@student.riskrule.local`;
}

/**
 * Validates password strength consistently across B2C and Organization flows.
 */
export function validateOrgPassword(password: string): string | null {
  if (!password || password.length < 8) {
    return 'Password must be at least 8 characters';
  }
  if (password.length > 128) {
    return 'Password must be at most 128 characters';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must contain at least one uppercase letter';
  }
  if (!/[0-9]/.test(password)) {
    return 'Password must contain at least one number';
  }
  return null;
}

/**
 * Synthetic-email students cannot receive email password resets; their Org Admin/Teacher resets them.
 */
export function canUseEmailPasswordReset(user: { isSyntheticEmail?: boolean | null }): boolean {
  return !user.isSyntheticEmail;
}
