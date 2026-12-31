import { parsePhoneNumberFromString, type CountryCode, type NumberType, type PhoneNumber } from 'libphonenumber-js/max';

/**
 * Known public "receive SMS online" / disposable inbox numbers and sandbox numbers
 * commonly abused for throwaway signups. Normalized to E.164.
 */
export const PUBLIC_TEMP_SMS_NUMBERS = new Set<string>([
  // US / Canada public receive-SMS & sandbox numbers
  '+12018577757',
  '+12018994162',
  '+12029671819',
  '+12058829642',
  '+12138057249',
  '+12242310726',
  '+12513193280',
  '+13125849284',
  '+13134061547',
  '+13233100253',
  '+13478998486',
  '+14046204037',
  '+14155550100',
  '+14697028191',
  '+15005550006',
  '+16463689578',
  '+16502530000',
  '+17865224653',
  '+19179001234',
  // UK public receive-SMS inbox numbers
  '+447400000000',
  '+447400123456',
  '+447418310582',
  '+447441421000',
  '+447441906544',
  '+447451277001',
  '+447520631954',
  '+447520635190',
  '+447537150912',
  '+447700900077',
  '+447893927841',
  // Europe / India well-known public SMS inbox / dummy numbers
  '+3197010240000',
  '+33644630100',
  '+46726410000',
  '+917042000000',
  '+919000000000',
  '+919800000000',
]);

/** Line types from libphonenumber-js metadata that should never be accepted as personal mobile numbers. */
const BLOCKED_LINE_TYPES = new Set<NonNullable<NumberType>>([
  'VOIP',
  'FIXED_LINE',
  'TOLL_FREE',
  'PREMIUM_RATE',
  'SHARED_COST',
  'PERSONAL_NUMBER',
  'PAGER',
  'UAN',
  'VOICEMAIL',
]);

/** Fictional / regulatory test ranges (US 555-01xx, Twilio 500-555, UK Ofcom drama, AU ACMA drama). */
const RESERVED_TEST_PATTERNS: RegExp[] = [
  /^\+1\d{3}55501\d{2}$/,
  /^\+1500555\d{4}$/,
  /^\+447700900\d{3}$/,
  /^\+441632960\d{3}$/,
  /^\+442079460\d{3}$/,
  /^\+6149157[01]\d{3}$/,
];

export interface PhoneValidationResult {
  valid: boolean;
  normalized: string | null;
  country?: CountryCode;
  lineType?: NumberType;
  error?: string;
}

export interface PhoneValidationOptions {
  defaultCountry?: CountryCode;
}

/**
 * Allows the fixed QA staging fixture (`9876543210` / `+919876543210`) ONLY inside isolated
 * loopback staging runs (`RISK_STAGING_LOCAL=1` with a loopback DB) or Vitest/Node test runs (`NODE_ENV=test`).
 */
export function isLoopbackStagingPhoneExempt(): boolean {
  if (process.env.NODE_ENV === 'test') return true;
  if (process.env.RISK_STAGING_LOCAL !== '1') return false;
  try {
    const dbUrl = new URL(process.env.DATABASE_URL || '');
    return ['localhost', '127.0.0.1', '[::1]', '::1'].includes(dbUrl.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function getRuntimeBlockedPhones(): Set<string> {
  const raw = process.env.BLOCKED_PHONE_NUMBERS;
  if (!raw) return PUBLIC_TEMP_SMS_NUMBERS;
  const combined = new Set(PUBLIC_TEMP_SMS_NUMBERS);
  for (const entry of raw.split(',')) {
    const cleaned = entry.trim().replace(/[\s\-().\u00A0]/g, '');
    if (cleaned) {
      combined.add(cleaned.startsWith('+') ? cleaned : `+${cleaned}`);
    }
  }
  return combined;
}

function preCleanPhoneInput(phone: string): string {
  if (!phone || typeof phone !== 'string') return '';
  let cleaned = phone.trim().replace(/[\s\-().\u00A0]/g, '');
  if (cleaned.startsWith('00')) {
    cleaned = '+' + cleaned.slice(2);
  }
  return cleaned;
}

function parseCandidatePhone(cleaned: string, defaultCountry: CountryCode): PhoneNumber | undefined {
  if (!cleaned) return undefined;

  if (cleaned.startsWith('+')) {
    return parsePhoneNumberFromString(cleaned);
  }

  // Strip a single domestic trunk leading zero for 11-digit Indian-style entries like 09820198201
  if (cleaned.startsWith('0') && cleaned.length === 11 && /^\d+$/.test(cleaned)) {
    return parsePhoneNumberFromString(cleaned.slice(1), defaultCountry);
  }

  // Country-code prefix entered without '+' (e.g. 919820198201)
  if (defaultCountry === 'IN' && /^91[6-9]\d{9}$/.test(cleaned)) {
    return parsePhoneNumberFromString(`+${cleaned}`);
  }

  const regional = parsePhoneNumberFromString(cleaned, defaultCountry);
  if (regional?.isValid()) {
    return regional;
  }

  // International numbers >= 11 digits entered without leading '+' (e.g. 447911123456)
  if (!cleaned.startsWith('0') && /^\d{11,15}$/.test(cleaned)) {
    const intl = parsePhoneNumberFromString(`+${cleaned}`);
    if (intl) return intl;
  }

  return regional;
}

function hasSequentialDigitRun(digits: string, minRunLength = 7): boolean {
  if (digits.length < minRunLength) return false;
  let asc = 1;
  let desc = 1;
  for (let i = 1; i < digits.length; i++) {
    const diff = digits.charCodeAt(i) - digits.charCodeAt(i - 1);
    asc = diff === 1 ? asc + 1 : 1;
    desc = diff === -1 ? desc + 1 : 1;
    if (asc >= minRunLength || desc >= minRunLength) {
      return true;
    }
  }
  return false;
}

function hasDummyDigitPattern(nationalNumber: string): boolean {
  if (!nationalNumber) return true;
  // All digits identical (e.g. 9999999999, 6666666666)
  if (/^(\d)\1+$/.test(nationalNumber)) return true;
  // 8 or more identical consecutive digits (e.g. 9000000000, 700000000)
  if (/(\d)\1{7,}/.test(nationalNumber)) return true;
  // Strict 2-digit repeating pair across the entire number (e.g. 9898989898)
  if (nationalNumber.length >= 8 && /^(\d{2})\1+$/.test(nationalNumber)) return true;
  // Long ascending/descending runs (e.g. 1234567890, 9876543210, 6789012345)
  if (hasSequentialDigitRun(nationalNumber, 7)) return true;
  return false;
}

/**
 * Normalizes a phone number to canonical E.164 (e.g. `+919820198201`) when parseable,
 * or returns the stripped dial string otherwise.
 */
export function normalizePhoneNumber(phone: string, defaultCountry: CountryCode = 'IN'): string {
  const cleaned = preCleanPhoneInput(phone);
  if (!cleaned) return '';

  const parsed = parseCandidatePhone(cleaned, defaultCountry);
  if (parsed?.isValid()) {
    return parsed.number;
  }

  if (cleaned.startsWith('0') && cleaned.length === 11 && /^\d+$/.test(cleaned)) {
    return cleaned.slice(1);
  }
  return cleaned;
}

/**
 * Validates a phone number using `libphonenumber-js/max`, rejects VoIP/toll-free/landline/non-geographic
 * ranges, blocks fictional/dummy sequences and public temp-SMS inbox numbers, and returns E.164 output.
 */
export function validatePhoneDetailed(
  phone: string,
  options: PhoneValidationOptions = {},
): PhoneValidationResult {
  const defaultCountry = options.defaultCountry ?? 'IN';
  if (!phone || typeof phone !== 'string' || !phone.trim()) {
    return { valid: false, normalized: null, error: 'Phone number is required.' };
  }

  const cleaned = preCleanPhoneInput(phone);
  if (!/^\+?\d{7,15}$/.test(cleaned)) {
    return {
      valid: false,
      normalized: null,
      error: 'Please enter a valid mobile number (e.g. +91 9820198201 or international +country code).',
    };
  }

  const parsed = parseCandidatePhone(cleaned, defaultCountry);
  if (!parsed || !parsed.isValid()) {
    return {
      valid: false,
      normalized: null,
      error: 'Please enter a valid mobile phone number with a valid country/area format.',
    };
  }

  if (parsed.isNonGeographic() || !parsed.country) {
    return {
      valid: false,
      normalized: null,
      error: 'Virtual or non-geographic phone numbers are not permitted.',
    };
  }

  const e164 = parsed.number;
  const lineType = parsed.getType();

  if (lineType === 'VOIP') {
    return {
      valid: false,
      normalized: null,
      country: parsed.country,
      lineType,
      error: 'VoIP and virtual phone numbers are not permitted. Please enter a real mobile number.',
    };
  }

  if (lineType && BLOCKED_LINE_TYPES.has(lineType)) {
    const label = lineType === 'FIXED_LINE' ? 'Landline' : 'Toll-free or service';
    return {
      valid: false,
      normalized: null,
      country: parsed.country,
      lineType,
      error: `${label} phone numbers are not permitted. Please enter a mobile number.`,
    };
  }

  if (parsed.country === 'IN' && !/^[6-9]\d{9}$/.test(parsed.nationalNumber)) {
    return {
      valid: false,
      normalized: null,
      country: parsed.country,
      lineType,
      error: 'Indian mobile numbers must be 10 digits starting with 6, 7, 8, or 9.',
    };
  }

  if (RESERVED_TEST_PATTERNS.some((pattern) => pattern.test(e164))) {
    return {
      valid: false,
      normalized: null,
      country: parsed.country,
      lineType,
      error: 'Temporary, fictional, or test phone numbers are not permitted.',
    };
  }

  if (getRuntimeBlockedPhones().has(e164)) {
    return {
      valid: false,
      normalized: null,
      country: parsed.country,
      lineType,
      error: 'Temporary or public SMS inbox numbers are not permitted. Please use your personal mobile number.',
    };
  }

  const isStagingFixture = e164 === '+919876543210' && isLoopbackStagingPhoneExempt();
  if (!isStagingFixture && hasDummyDigitPattern(parsed.nationalNumber)) {
    return {
      valid: false,
      normalized: null,
      country: parsed.country,
      lineType,
      error: 'Dummy or sequential phone numbers are not permitted. Please enter your real mobile number.',
    };
  }

  return {
    valid: true,
    normalized: e164,
    country: parsed.country,
    lineType,
  };
}

export function isValidPhoneNumber(phone: string, options?: PhoneValidationOptions): boolean {
  return validatePhoneDetailed(phone, options).valid;
}

export function validatePhone(phone: string, options?: PhoneValidationOptions): string | null {
  return validatePhoneDetailed(phone, options).error ?? null;
}
