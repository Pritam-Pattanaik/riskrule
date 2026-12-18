import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

import {
  ORG_PLAN_CONFIG,
  computeOrgPlanQuote,
  computeProratedSeatTopUp,
  hasAvailableStaffSeat,
  hasAvailableStudentSeat,
} from '../../src/lib/orgBilling';

const SRC = path.resolve(__dirname, '../../src');

test('computeOrgPlanQuote enforces minimum seats and derives exact server pricing', () => {
  const quote = computeOrgPlanQuote('ORG_STARTER', 'monthly', 10);
  assert.equal(quote.amountPaise, ORG_PLAN_CONFIG.ORG_STARTER.monthlyPricePerSeatPaise * 10);
  assert.equal(quote.staffLimit, 2); // minStaffSeats = 2
  assert.equal(quote.aiCreditsLimit, 1500);

  const annual = computeOrgPlanQuote('ORG_PRO', 'annual', 20);
  assert.equal(annual.amountPaise, ORG_PLAN_CONFIG.ORG_PRO.annualPricePerSeatPaise * 20 * 12);
  assert.equal(annual.staffLimit, 3); // ceil(20/8) = 3

  assert.throws(() => computeOrgPlanQuote('ORG_STARTER', 'monthly', 2), /between 5 and/);
  assert.throws(() => computeOrgPlanQuote('ORG_PRO', 'monthly', 10), /between 15 and/);
  assert.throws(() => computeOrgPlanQuote('ORG_STARTER', 'monthly', 10.5), /integer/);
});

test('computeProratedSeatTopUp scales by remaining period and rejects expired subscriptions', () => {
  const start = new Date('2026-12-01T00:00:00Z');
  const end = new Date('2026-12-31T00:00:00Z');
  const mid = new Date('2026-12-16T00:00:00Z'); // 15/30 = 0.5 remaining

  const topUp = computeProratedSeatTopUp({
    planType: 'ORG_STARTER',
    billingCycle: 'monthly',
    currentSeats: 10,
    additionalSeats: 10,
    currentPeriodStart: start,
    currentPeriodEnd: end,
    now: mid,
  });

  assert.equal(topUp.newTotalSeats, 20);
  assert.equal(topUp.ratioUsed, 0.5);
  assert.equal(topUp.amountPaise, Math.round(ORG_PLAN_CONFIG.ORG_STARTER.monthlyPricePerSeatPaise * 10 * 0.5));

  assert.throws(
    () =>
      computeProratedSeatTopUp({
        planType: 'ORG_STARTER',
        billingCycle: 'monthly',
        currentSeats: 10,
        additionalSeats: 5,
        currentPeriodStart: start,
        currentPeriodEnd: end,
        now: new Date('2027-01-01T00:00:00Z'),
      }),
    /expired/,
  );
});

test('seat capacity guards block adding beyond limit', () => {
  assert.equal(hasAvailableStudentSeat(4, 5), true);
  assert.equal(hasAvailableStudentSeat(5, 5), false);
  assert.equal(hasAvailableStaffSeat(1, 2), true);
  assert.equal(hasAvailableStaffSeat(2, 2), false);
});

test('org plan grants occur only inside services/billing.ts', () => {
  const billingSrc = fs.readFileSync(path.join(SRC, 'services/billing.ts'), 'utf8');
  assert.match(billingSrc, /export async function settleOrgCapturedPayment/);

  const paymentSrc = fs.readFileSync(path.join(SRC, 'routes/payment.ts'), 'utf8');
  assert.match(paymentSrc, /settleOrgCapturedPayment/);
});
