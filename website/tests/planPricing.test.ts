import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AFFILIATE_COMMISSION_PERCENT,
  RETAIL_PLANS,
  canUpgradeToPlan,
  computeAffiliateReward,
  formatInrWhole,
  getPlanDisplayPrice,
} from '../src/lib/planPricing';

test('retail plan prices align with RiskRule monthly and annual billing tiers', () => {
  const starter = getPlanDisplayPrice('FREE', 'monthly');
  const proMonthly = getPlanDisplayPrice('PRO', 'monthly');
  const proAnnual = getPlanDisplayPrice('PRO', 'annual');
  const eliteMonthly = getPlanDisplayPrice('ELITE', 'monthly');
  const eliteAnnual = getPlanDisplayPrice('ELITE', 'annual');

  assert.equal(RETAIL_PLANS.length, 3);
  assert.equal(starter.billedAmount, 0);
  assert.equal(proMonthly.billedAmount, 1499);
  assert.equal(proAnnual.perMonth, 1199);
  assert.equal(proAnnual.billedAmount, 14388);
  assert.equal(eliteMonthly.billedAmount, 3999);
  assert.equal(eliteAnnual.perMonth, 3199);
  assert.equal(eliteAnnual.billedAmount, 38388);
});

test('affiliate commission helpers compute 20% reward accurately for PRO and ELITE', () => {
  assert.equal(AFFILIATE_COMMISSION_PERCENT, 20);
  assert.equal(computeAffiliateReward(1499), 300);
  assert.equal(computeAffiliateReward(14388), 2878);
  assert.equal(computeAffiliateReward(3999), 800);
  assert.equal(computeAffiliateReward(38388), 7678);
  assert.equal(formatInrWhole(14388), '₹14,388');
});

test('canUpgradeToPlan allows FREE->PRO, FREE->ELITE, and PRO->ELITE while blocking downgrades/same tier', () => {
  assert.equal(canUpgradeToPlan('FREE', 'PRO'), true);
  assert.equal(canUpgradeToPlan('FREE', 'ELITE'), true);
  assert.equal(canUpgradeToPlan('PRO', 'ELITE'), true);
  assert.equal(canUpgradeToPlan('PRO', 'PRO'), false);
  assert.equal(canUpgradeToPlan('ELITE', 'PRO'), false);
  assert.equal(canUpgradeToPlan('ELITE', 'ELITE'), false);
});
