/**
 * Cookie Consent Preferences & First-Party Storage Utilities.
 *
 * Pure browser/SSR-safe helpers for storing, validating, and withdrawing
 * cookie consent without external dependencies.
 */

export type CookieCategoryId = 'essential' | 'analytics';

export interface CookiePreferences {
  essential: true;
  analytics: boolean;
  version: string;
  updatedAt: string;
}

export interface CookieCategoryMeta {
  id: CookieCategoryId;
  name: string;
  description: string;
  required: boolean;
  examples: string[];
}

export const CONSENT_COOKIE_NAME = 'riskrule_cookie_consent';
export const CONSENT_POLICY_VERSION = '1.0';
export const CONSENT_EXPIRY_DAYS = 180;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const DEFAULT_COOKIE_PREFERENCES: CookiePreferences = {
  essential: true,
  analytics: false,
  version: CONSENT_POLICY_VERSION,
  updatedAt: '',
};

export const COOKIE_CATEGORIES: CookieCategoryMeta[] = [
  {
    id: 'essential',
    name: 'Essential cookies',
    description:
      'Required for core site functionality, authentication sessions, CSRF security protection, and remembering your cookie choices. These cannot be turned off.',
    required: true,
    examples: ['token', 'csrf', CONSENT_COOKIE_NAME],
  },
  {
    id: 'analytics',
    name: 'Analytics cookies',
    description:
      'Optional Google Analytics 4 (GA4) cookies that help us understand aggregate page visits and navigation patterns so we can improve RiskRule. Disabled by default and never used for advertising.',
    required: false,
    examples: ['_ga', '_ga_*'],
  },
];

/**
 * Validates that a parsed value matches the strict CookiePreferences contract,
 * matches the active policy version, and has not expired.
 */
export function isValidConsentRecord(
  candidate: unknown,
  expectedVersion = CONSENT_POLICY_VERSION,
  maxAgeDays = CONSENT_EXPIRY_DAYS,
  nowMs = Date.now(),
): candidate is CookiePreferences {
  if (!candidate || typeof candidate !== 'object') return false;
  const record = candidate as Record<string, unknown>;

  if (record.essential !== true) return false;
  if (typeof record.analytics !== 'boolean') return false;
  if (record.version !== expectedVersion) return false;
  if (typeof record.updatedAt !== 'string' || !record.updatedAt.trim()) return false;

  const updatedMs = Date.parse(record.updatedAt);
  if (!Number.isFinite(updatedMs)) return false;

  // Reject future-skewed (> 5 min) or expired records
  if (updatedMs > nowMs + 5 * 60 * 1000) return false;
  if (nowMs - updatedMs > maxAgeDays * MS_PER_DAY) return false;

  return true;
}

/**
 * Parses a raw `document.cookie` string and returns validated consent preferences,
 * or `null` if absent, malformed, outdated, or expired.
 */
export function parseConsentCookie(
  rawCookieHeader: string | undefined | null,
  expectedVersion = CONSENT_POLICY_VERSION,
  maxAgeDays = CONSENT_EXPIRY_DAYS,
  nowMs = Date.now(),
): CookiePreferences | null {
  if (!rawCookieHeader) return null;

  const pairs = rawCookieHeader.split(';');
  const prefix = `${CONSENT_COOKIE_NAME}=`;

  for (const part of pairs) {
    const trimmed = part.trim();
    if (!trimmed.startsWith(prefix)) continue;

    const encodedValue = trimmed.slice(prefix.length);
    if (!encodedValue) return null;

    try {
      const parsed: unknown = JSON.parse(decodeURIComponent(encodedValue));
      if (isValidConsentRecord(parsed, expectedVersion, maxAgeDays, nowMs)) {
        return {
          essential: true,
          analytics: parsed.analytics,
          version: parsed.version,
          updatedAt: parsed.updatedAt,
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  return null;
}

export function readStoredConsent(): CookiePreferences | null {
  if (typeof document === 'undefined') return null;
  return parseConsentCookie(document.cookie);
}

export function buildConsentCookieString(
  preferences: CookiePreferences,
  options: { expiryDays?: number; isHttps?: boolean } = {},
): string {
  const expiryDays = options.expiryDays ?? CONSENT_EXPIRY_DAYS;
  const maxAgeSeconds = Math.max(1, Math.floor(expiryDays * 24 * 60 * 60));
  const payload = encodeURIComponent(JSON.stringify(preferences));
  const parts = [
    `${CONSENT_COOKIE_NAME}=${payload}`,
    'Path=/',
    `Max-Age=${maxAgeSeconds}`,
    'SameSite=Lax',
  ];

  if (options.isHttps) {
    parts.push('Secure');
  }

  return parts.join('; ');
}

export function writeStoredConsent(
  analytics: boolean,
  expiryDays = CONSENT_EXPIRY_DAYS,
): CookiePreferences {
  const preferences: CookiePreferences = {
    essential: true,
    analytics: Boolean(analytics),
    version: CONSENT_POLICY_VERSION,
    updatedAt: new Date().toISOString(),
  };

  if (typeof document !== 'undefined') {
    const isHttps = typeof window !== 'undefined' && window.location?.protocol === 'https:';
    document.cookie = buildConsentCookieString(preferences, { expiryDays, isHttps });
  }

  return preferences;
}

/**
 * Generates candidate Domain attributes to clear first-party GA cookies
 * regardless of whether gtag set them on the exact host or apex domain.
 */
export function getCookieDeletionDomains(hostname: string): string[] {
  const cleanHost = hostname.trim().toLowerCase();
  if (!cleanHost || cleanHost === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(cleanHost)) {
    return [''];
  }

  const domains = new Set<string>(['', cleanHost, `.${cleanHost}`]);
  const labels = cleanHost.split('.');
  if (labels.length >= 2) {
    const apex = labels.slice(-2).join('.');
    domains.add(apex);
    domains.add(`.${apex}`);
  }
  if (labels.length >= 3) {
    const sub = labels.slice(-3).join('.');
    domains.add(sub);
    domains.add(`.${sub}`);
  }

  return Array.from(domains);
}

export function isAnalyticsCookieName(name: string): boolean {
  const trimmed = name.trim();
  return (
    trimmed === '_ga' ||
    trimmed === '_gid' ||
    trimmed === '_gat' ||
    trimmed.startsWith('_ga_') ||
    trimmed.startsWith('_gat_') ||
    trimmed.startsWith('_gac_')
  );
}

/**
 * Best-effort removal of first-party Google Analytics cookies when consent
 * is withdrawn or rejected.
 */
export function clearAnalyticsCookies(
  cookieReader: () => string = () => (typeof document !== 'undefined' ? document.cookie : ''),
  cookieWriter: (cookieStr: string) => void = (str) => {
    if (typeof document !== 'undefined') document.cookie = str;
  },
  hostname = typeof window !== 'undefined' ? window.location.hostname : '',
): string[] {
  const raw = cookieReader();
  const names = new Set<string>(['_ga', '_gid', '_gat']);

  for (const part of raw.split(';')) {
    const eqIndex = part.indexOf('=');
    const name = (eqIndex >= 0 ? part.slice(0, eqIndex) : part).trim();
    if (name && isAnalyticsCookieName(name)) {
      names.add(name);
    }
  }

  const domains = getCookieDeletionDomains(hostname);
  const cleared: string[] = [];

  for (const name of names) {
    for (const domain of domains) {
      const domainAttr = domain ? `; Domain=${domain}` : '';
      cookieWriter(`${name}=; Path=/${domainAttr}; Max-Age=0; Expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax`);
    }
    cleared.push(name);
  }

  return cleared;
}

