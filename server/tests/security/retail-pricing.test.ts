import assert from 'node:assert/strict';
import test from 'node:test';
import { PRO_ANNUAL_PRICE } from '../../src/lib/affiliatePricing';
import { getPlanConfig } from '../../src/lib/razorpay';

test('yearly retail orders charge the full year at the advertised monthly rate', () => {
  assert.equal(getPlanConfig('PRO', 'annual')?.amount, 1_438_800);
  assert.equal(getPlanConfig('ELITE', 'annual')?.amount, 3_838_800);
  assert.equal(getPlanConfig('PRO', 'monthly')?.amount, 149_900);
  assert.equal(getPlanConfig('ELITE', 'monthly')?.amount, 399_900);
  assert.equal(PRO_ANNUAL_PRICE, 14_388);
});
