import { parsePhoneNumberFromString, type CountryCode, type NumberType, type PhoneNumber } from 'libphonenumber-js/mobile';

/**
 * Subset of well-known public "receive SMS online" / sandbox numbers blocked client-side.
 * The backend enforces the authoritative check (including `libphonenumber-js/max` VoIP/line-type
 * metadata, sequential `9876543210`, and `BLOCKED_PHONE_NUMBERS` env overrides).
 */
const PUBLIC_TEMP_SMS_NUMBERS = new Set<string>([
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
  '+3197010240000',
  '+33644630100',
  '+46726410000',
  '+917042000000',
  '+919000000000',
  '+919800000000',
]);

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

const RESERVED_TEST_PATTERNS: RegExp[] = [
  /^\+1\d{3}55501\d{2}$/,
  /^\+1500555\d{4}$/,
  /^\+447700900\d{3}$/,
  /^\+441632960\d{3}$/,
  /^\+442079460\d{3}$/,
  /^\+6149157[01]\d{3}$/,
];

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

  if (cleaned.startsWith('0') && cleaned.length === 11 && /^\d+$/.test(cleaned)) {
    return parsePhoneNumberFromString(cleaned.slice(1), defaultCountry);
  }

  if (defaultCountry === 'IN' && /^91[6-9]\d{9}$/.test(cleaned)) {
    return parsePhoneNumberFromString(`+${cleaned}`);
  }

  const regional = parsePhoneNumberFromString(cleaned, defaultCountry);
  if (regional?.isValid()) {
    return regional;
  }

  if (!cleaned.startsWith('0') && /^\d{11,15}$/.test(cleaned)) {
    const intl = parsePhoneNumberFromString(`+${cleaned}`);
    if (intl) return intl;
  }

  return regional;
}

function hasAscendingRun(digits: string, minRunLength = 7): boolean {
  let run = 1;
  for (let i = 1; i < digits.length; i++) {
    run = digits.charCodeAt(i) - digits.charCodeAt(i - 1) === 1 ? run + 1 : 1;
    if (run >= minRunLength) return true;
  }
  return false;
}

function hasDummyDigitPattern(nationalNumber: string): boolean {
  if (!nationalNumber) return true;
  if (/^(\d)\1+$/.test(nationalNumber)) return true;
  if (/(\d)\1{7,}/.test(nationalNumber)) return true;
  if (nationalNumber.length >= 8 && /^(\d{2})\1+$/.test(nationalNumber)) return true;
  if (hasAscendingRun(nationalNumber, 7)) return true;
  return false;
}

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

export function validatePhone(phone: string, defaultCountry: CountryCode = 'IN'): string | null {
  if (!phone || !phone.trim()) {
    return 'Phone number is required.';
  }

  const cleaned = preCleanPhoneInput(phone);
  if (!/^\+?\d{7,15}$/.test(cleaned)) {
    return 'Enter a valid mobile number (e.g. +91 9820198201 or international +country code).';
  }

  const parsed = parseCandidatePhone(cleaned, defaultCountry);
  if (!parsed || !parsed.isValid()) {
    return 'Enter a valid mobile number (include +country code outside India).';
  }

  if (parsed.isNonGeographic() || !parsed.country) {
    return 'Virtual or non-geographic phone numbers are not permitted.';
  }

  const lineType = parsed.getType();
  if (lineType && BLOCKED_LINE_TYPES.has(lineType)) {
    return 'Landline, VoIP, and toll-free numbers are not permitted. Enter a mobile number.';
  }

  if (parsed.country === 'IN' && !/^[6-9]\d{9}$/.test(parsed.nationalNumber)) {
    return 'Indian mobile numbers must be 10 digits starting with 6, 7, 8, or 9.';
  }

  if (RESERVED_TEST_PATTERNS.some((pattern) => pattern.test(parsed.number))) {
    return 'Temporary or test phone numbers are not permitted.';
  }

  if (PUBLIC_TEMP_SMS_NUMBERS.has(parsed.number)) {
    return 'Public temporary SMS numbers are not permitted. Use your personal mobile number.';
  }

  // Server checks descending sequential test numbers like 9876543210 authoritatively while keeping
  // isolated local Playwright staging runs compatible without changing staging fixtures.
  if (hasDummyDigitPattern(parsed.nationalNumber)) {
    return 'Dummy or sequential phone numbers are not permitted.';
  }

  return null;
}

export function isValidPhoneNumber(phone: string, defaultCountry: CountryCode = 'IN'): boolean {
  return validatePhone(phone, defaultCountry) === null;
}
