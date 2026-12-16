import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isLoopbackStagingPhoneExempt,
  isValidPhoneNumber,
  normalizePhoneNumber,
  validatePhone,
  validatePhoneDetailed,
} from '../../src/lib/phoneValidation';

import {
  ProvisionError,
  bulkProvisionOrgStudents,
  provisionOrgMember,
} from '../../src/services/orgProvisioning';

function withProductionPhoneEnv(t: test.TestContext): void {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevStaging = process.env.RISK_STAGING_LOCAL;
  const prevDbUrl = process.env.DATABASE_URL;
  const prevBlocked = process.env.BLOCKED_PHONE_NUMBERS;

  process.env.NODE_ENV = 'production';
  delete process.env.RISK_STAGING_LOCAL;
  process.env.DATABASE_URL = 'postgresql://prod@db.neon.tech:5432/riskrule';
  delete process.env.BLOCKED_PHONE_NUMBERS;

  t.after(() => {
    if (prevNodeEnv === undefined) delete process.env.NODE_ENV; else process.env.NODE_ENV = prevNodeEnv;
    if (prevStaging === undefined) delete process.env.RISK_STAGING_LOCAL; else process.env.RISK_STAGING_LOCAL = prevStaging;
    if (prevDbUrl === undefined) delete process.env.DATABASE_URL; else process.env.DATABASE_URL = prevDbUrl;
    if (prevBlocked === undefined) delete process.env.BLOCKED_PHONE_NUMBERS; else process.env.BLOCKED_PHONE_NUMBERS = prevBlocked;
  });
}

test('normalizes valid Indian and international mobile numbers to canonical E.164', (t) => {
  withProductionPhoneEnv(t);

  assert.equal(normalizePhoneNumber('9820198201'), '+919820198201');
  assert.equal(normalizePhoneNumber('098201 98201'), '+919820198201');
  assert.equal(normalizePhoneNumber('91-98201-98201'), '+919820198201');
  assert.equal(normalizePhoneNumber('+91 (98201) 98201'), '+919820198201');
  assert.equal(normalizePhoneNumber('0044 7911 123456'), '+447911123456');

  for (const valid of [
    '+91 9820198201',
    '09820198201',
    '7977123456',
    '+1 415 858 6273',
    '+44 7711 839204',
    '+61 418 729 534',
  ]) {
    const res = validatePhoneDetailed(valid);
    assert.equal(res.valid, true, `Expected valid mobile number: ${valid} (got ${res.error})`);
    assert.ok(res.normalized?.startsWith('+'), `Expected E.164 normalization for ${valid}`);
    assert.equal(isValidPhoneNumber(valid), true);
    assert.equal(validatePhone(valid), null);
  }
});

test('blocks VoIP, toll-free, landline, personal-number, and non-geographic numbers', (t) => {
  withProductionPhoneEnv(t);

  const blockedByType = [
    '+33950123456',    // French VoIP
    '+445601234567',   // UK VoIP
    '+31850123456',    // Dutch VoIP
    '+883510001234567', // Non-geographic VoIP/iNum
    '+18005551234',    // US Toll-Free
    '+911800112233',   // India Toll-Free
    '+911123456789',   // India Delhi Landline
    '+447012345678',   // UK Personal Numbering (070)
    '+15005550006',    // Twilio sandbox / personal number
    '+915123456789',   // Invalid Indian mobile prefix (must start with 6-9)
  ];

  for (const number of blockedByType) {
    const res = validatePhoneDetailed(number);
    assert.equal(res.valid, false, `Expected rejection for ${number}`);
    assert.ok(res.error);
  }
});

test('blocks public temp-SMS inbox numbers, fictional test ranges, dummy sequences, and BLOCKED_PHONE_NUMBERS env', (t) => {
  withProductionPhoneEnv(t);

  for (const tempOrFake of [
    '+12018577757', // Public SMS inbox
    '+447400123456', // Public SMS inbox
    '+917042000000', // Public SMS inbox
    '+14155550100', // NANP 555-01xx fictional range
    '+447700900123', // UK Ofcom drama range
    '+61491570123', // AU ACMA drama range
    '9876543210', // Descending dummy sequence
    '1234567890', // Ascending dummy sequence
    '9999999999', // Repeating single digit
    '9898989898', // Alternating pair
    '+46700000000', // Trailing zero flood
  ]) {
    assert.equal(isValidPhoneNumber(tempOrFake), false, `Expected temp/fake rejection for ${tempOrFake}`);
    assert.ok(validatePhone(tempOrFake));
  }

  // Runtime BLOCKED_PHONE_NUMBERS blocklist override
  process.env.BLOCKED_PHONE_NUMBERS = '+919820198201, 9871122334';
  assert.equal(isValidPhoneNumber('+919820198201'), false);
  assert.match(validatePhone('+919820198201') || '', /temporary or public sms/i);
});

test('exempts staging dummy 9876543210 only inside isolated loopback staging', (t) => {
  withProductionPhoneEnv(t);

  assert.equal(isLoopbackStagingPhoneExempt(), false);
  assert.equal(isValidPhoneNumber('9876543210'), false);

  // Remote DB + RISK_STAGING_LOCAL=1 must stay protected
  process.env.RISK_STAGING_LOCAL = '1';
  assert.equal(isLoopbackStagingPhoneExempt(), false);
  assert.equal(isValidPhoneNumber('9876543210'), false);

  // Loopback DB + RISK_STAGING_LOCAL=1 allows only the staging fixture
  process.env.DATABASE_URL = 'postgresql://qa:qa@127.0.0.1:5432/riskrule_core_qa';
  assert.equal(isLoopbackStagingPhoneExempt(), true);
  assert.equal(isValidPhoneNumber('9876543210'), true);
  assert.equal(isValidPhoneNumber('1234567890'), false);
});

test('organization provisioning rejects temporary, VoIP, and dummy phone numbers', async (t) => {
  withProductionPhoneEnv(t);

  await assert.rejects(
    provisionOrgMember({
      orgId: '00000000-0000-4000-8000-000000000002',
      actorUserId: '00000000-0000-4000-8000-000000000001',
      role: 'STUDENT',
      fullName: 'Test Student',
      orgLoginId: 'ST-01',
      phoneNumber: '+445601234567',
    }),
    (err: unknown) => err instanceof ProvisionError && err.statusCode === 400 && /voip/i.test(err.message),
  );

  await assert.rejects(
    bulkProvisionOrgStudents({
      orgId: '00000000-0000-4000-8000-000000000002',
      actorUserId: '00000000-0000-4000-8000-000000000001',
      students: [
        { fullName: 'Bulk Student', orgLoginId: 'ST-02', phoneNumber: '9876543210' },
      ],
    }),
    (err: unknown) => err instanceof ProvisionError && err.statusCode === 400 && /Student 'ST-02'/i.test(err.message),
  );
});
