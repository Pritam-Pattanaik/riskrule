import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidPhoneNumber,
  normalizePhoneNumber,
  validatePhone,
} from '../src/lib/phoneValidation';

test('client phone validator normalizes E.164 and rejects VoIP, toll-free, landline, and public SMS numbers', () => {
  assert.equal(normalizePhoneNumber('098201 98201'), '+919820198201');
  assert.equal(isValidPhoneNumber('+91 9820198201'), true);
  assert.equal(isValidPhoneNumber('+1 415 858 6273'), true);
  assert.equal(validatePhone('+91 9820198201'), null);

  for (const invalid of [
    '+33950123456',   // VoIP
    '+445601234567',  // VoIP
    '+18005551234',   // Toll-Free
    '+911123456789',  // Landline
    '+915123456789',  // Non-mobile Indian prefix
    '+12018577757',   // Public temp-SMS inbox
    '1234567890',     // Ascending dummy
    '9999999999',     // Repeated digits
    '9898989898',     // Alternating pair
  ]) {
    assert.equal(isValidPhoneNumber(invalid), false, `Expected client rejection for ${invalid}`);
    assert.ok(validatePhone(invalid), `Expected error message for ${invalid}`);
  }
});

