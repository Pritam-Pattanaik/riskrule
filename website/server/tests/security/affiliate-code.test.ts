import assert from 'node:assert/strict';
import test from 'node:test';
import { generateReferralCode } from '../../src/domain/affiliate';

test('generateReferralCode avoids TEST prefixes and falls back to RISK prefix', () => {
  const testTraderCode = generateReferralCode('Test Trader', 'trader@riskrule.in');
  assert.match(testTraderCode, /^TRADER\d{4}$|^RISK\d{4}$/);
  assert.equal(testTraderCode.startsWith('TEST'), false);

  const testBothCode = generateReferralCode('Test User', 'test@example.com');
  assert.match(testBothCode, /^RISK\d{4}$/);

  const normalCode = generateReferralCode('S Akash Dora', 'akash@riskrule.in');
  assert.match(normalCode, /^SAKASH\d{4}$/);
});

