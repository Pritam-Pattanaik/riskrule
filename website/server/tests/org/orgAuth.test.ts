import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildSyntheticStudentEmail,
  canUseEmailPasswordReset,
  normalizeOrgCode,
  normalizeOrgLoginId,
  validateOrgPassword,
} from '../../src/lib/orgAuth';
import { signAccessToken, verifyAccessToken } from '../../src/lib/jwt';

test('normalizeOrgCode normalizes valid codes and rejects invalid ones', () => {
  assert.equal(normalizeOrgCode('  apex_01 '), 'APEX_01');
  assert.equal(normalizeOrgCode('alpha-desk'), 'ALPHA-DESK');
  assert.throws(() => normalizeOrgCode('ab'), /3-24 characters/);
  assert.throws(() => normalizeOrgCode('bad code!'), /3-24 characters/);
});

test('normalizeOrgLoginId normalizes student IDs consistently', () => {
  assert.equal(normalizeOrgLoginId(' st-104 '), 'ST-104');
  assert.equal(normalizeOrgLoginId('rahul.01'), 'RAHUL.01');
  assert.throws(() => normalizeOrgLoginId('a'), /2-40 characters/);
  assert.throws(() => normalizeOrgLoginId('bad id/1'), /2-40 characters/);
});

test('buildSyntheticStudentEmail isolates identical student IDs across different orgs', () => {
  const emailA = buildSyntheticStudentEmail('11111111-aaaa-bbbb-cccc-000000000001', 'ST-101');
  const emailB = buildSyntheticStudentEmail('22222222-aaaa-bbbb-cccc-000000000002', 'ST-101');

  assert.notEqual(emailA, emailB);
  assert.match(emailA, /@student\.riskrule\.local$/);
  assert.equal(canUseEmailPasswordReset({ isSyntheticEmail: true }), false);
  assert.equal(canUseEmailPasswordReset({ isSyntheticEmail: false }), true);
});

test('validateOrgPassword enforces complexity rules', () => {
  assert.ok(validateOrgPassword('short1A'));
  assert.ok(validateOrgPassword('lowercase123'));
  assert.ok(validateOrgPassword('NoNumbersHere'));
  assert.equal(validateOrgPassword('ValidPass1'), null);
});

test('JWT tokens preserve B2C compatibility and carry optional orgId claim', () => {
  const b2cToken = signAccessToken({ id: 'user-1', tokenVersion: 2 });
  const { expiresAt: retailExpiry, ...retailIdentity } = verifyAccessToken(b2cToken);
  assert.deepEqual(retailIdentity, { userId: 'user-1', v: 2 });
  assert(retailExpiry > Date.now());

  const orgToken = signAccessToken({ id: 'user-2', tokenVersion: 5, orgId: 'org-99' });
  const { expiresAt: orgExpiry, ...orgIdentity } = verifyAccessToken(orgToken);
  assert.deepEqual(orgIdentity, { userId: 'user-2', v: 5, orgId: 'org-99' });
  assert(orgExpiry > Date.now());
});
