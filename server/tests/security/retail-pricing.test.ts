import assert from 'node:assert/strict';
import test from 'node:test';
import { MONTHLY_REWARD_PER_PRO, PRO_ANNUAL_PRICE, computeCommission } from '../../src/lib/affiliatePricing';
import { getPlanConfig } from '../../src/lib/razorpay';

test('yearly retail orders charge the full year at the advertised monthly rate', () => {
  assert.equal(getPlanConfig('PRO', 'annual')?.amount, 1_438_800);
  assert.equal(getPlanConfig('ELITE', 'annual')?.amount, 3_838_800);
  assert.equal(getPlanConfig('PRO', 'monthly')?.amount, 149_900);
  assert.equal(getPlanConfig('ELITE', 'monthly')?.amount, 399_900);
  assert.equal(PRO_ANNUAL_PRICE, 14_388);
  assert.equal(MONTHLY_REWARD_PER_PRO, 300);
  assert.equal(computeCommission(3999), 800);
});
