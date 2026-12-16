import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildRiskRewardMatrix, calculateRiskReward, defaultRiskRewardInputs, formatRiskReward, normalizeRiskRewardInput,
} from '../src/lib/riskReward';

test('the downloaded example computes expectancy, monthly results, and break even', () => {
  const result = calculateRiskReward(defaultRiskRewardInputs);
  assert.equal(formatRiskReward(result.expectancy, 'R'), '+0.35R');
  assert.equal(formatRiskReward(result.monthlyPercent, '%'), '+2.80%');
  assert.equal(result.breakEvenWinRate.toFixed(1), '33.3');
  assert.equal(result.profitFactor.toFixed(2), '1.64');
});

test('low win rate shows the correct reward requirement and exact break even stays neutral', () => {
  const losing = calculateRiskReward({ ...defaultRiskRewardInputs, winRate: 30 });
  assert.equal(formatRiskReward(losing.expectancy, 'R'), '-0.10R');
  assert.equal(losing.breakEvenRewardToRisk.toFixed(2), '2.33');
  const balanced = calculateRiskReward({ ...defaultRiskRewardInputs, winRate: 50, avgWin: 1 });
  assert.equal(balanced.expectancy, 0);
  assert.equal(balanced.profitFactor, 1);
});

test('monthly calculation uses the unrounded per-trade expectancy', () => {
  const result = calculateRiskReward({ winRate: 61, avgWin: 3.1, avgLoss: 1.1, tradesPerMonth: 9, riskPerTrade: 1.25 });
  assert.equal(formatRiskReward(result.monthlyExpectancy, 'R'), '+13.16R');
  assert.equal(formatRiskReward(result.monthlyPercent, '%'), '+16.45%');
});

test('matrix uses the selected loss and highlights the closest risk to reward ratio', () => {
  const inputs = { ...defaultRiskRewardInputs, avgLoss: 2 };
  const matrix = buildRiskRewardMatrix(inputs);
  const [row, column] = matrix.active;
  assert.equal(matrix.winRates[row], 45);
  assert.equal(matrix.rewardRatios[column], 1);
  assert.equal(matrix.rows[row][column], calculateRiskReward(inputs).expectancy);
  assert.equal(matrix.rows.length, 10);
  assert.equal(matrix.rows[row].length, 8);
});

test('slider bounds and increments preserve finite calculations', () => {
  assert.equal(normalizeRiskRewardInput('winRate', Infinity), 45);
  assert.equal(normalizeRiskRewardInput('winRate', 100), 90);
  assert.equal(normalizeRiskRewardInput('riskPerTrade', 1.37), 1.25);
});
