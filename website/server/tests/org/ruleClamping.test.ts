import test from 'node:test';
import assert from 'node:assert/strict';

import { mergeBatchAndStudentRules } from '../../src/lib/orgRuleClamping';

const batchTemplate = {
  windowStart: '09:30',
  windowEnd: '15:00',
  maxTradesPerDay: 3,
  maxDailyLoss: 2000,
  maxLossPerTrade: 750,
  allowedInstruments: ['NIFTY', 'BANKNIFTY'],
  allowedMarkets: ['NSE_FNO'],
  customRules: ['Wait for 15m candle close'],
  floorLocked: true,
};

test('floorLocked batch template prevents student from loosening rules', () => {
  const merged = mergeBatchAndStudentRules(batchTemplate, {
    windowStart: '09:15', // looser (earlier) -> clamped to 09:30
    windowEnd: '15:25',   // looser (later) -> clamped to 15:00
    maxTradesPerDay: 10,  // looser -> clamped to 3
    maxDailyLoss: 10000,  // looser -> clamped to 2000
    maxLossPerTrade: 1500,// looser -> clamped to 750
    allowedInstruments: ['NIFTY', 'CRYPTO_BTC'], // CRYPTO_BTC stripped
    allowedMarkets: ['CRYPTO'], // invalid market -> falls back to batch
    customRules: ['No revenge entries'],
  });

  assert.equal(merged.lockedByBatch, true);
  assert.equal(merged.windowStart, '09:30');
  assert.equal(merged.windowEnd, '15:00');
  assert.equal(merged.maxTradesPerDay, 3);
  assert.equal(merged.maxDailyLoss, 2000);
  assert.equal(merged.maxLossPerTrade, 750);
  assert.deepEqual(merged.allowedInstruments, ['NIFTY']);
  assert.deepEqual(merged.allowedMarkets, ['NSE_FNO']);
  assert.deepEqual(merged.customRules, ['Wait for 15m candle close', 'No revenge entries']);
});

test('floorLocked batch template allows student to set stricter rules', () => {
  const merged = mergeBatchAndStudentRules(batchTemplate, {
    windowStart: '09:45',
    windowEnd: '14:30',
    maxTradesPerDay: 2,
    maxDailyLoss: 1000,
    maxLossPerTrade: 500,
    allowedInstruments: ['NIFTY'],
    allowedMarkets: ['NSE_FNO'],
    customRules: [],
  });

  assert.equal(merged.windowStart, '09:45');
  assert.equal(merged.windowEnd, '14:30');
  assert.equal(merged.maxTradesPerDay, 2);
  assert.equal(merged.maxDailyLoss, 1000);
  assert.equal(merged.maxLossPerTrade, 500);
});

test('unlocked batch template acts as soft defaults', () => {
  const merged = mergeBatchAndStudentRules(
    { ...batchTemplate, floorLocked: false },
    { maxTradesPerDay: 6, maxDailyLoss: 5000 },
  );

  assert.equal(merged.lockedByBatch, false);
  assert.equal(merged.maxTradesPerDay, 6);
  assert.equal(merged.maxDailyLoss, 5000);
  assert.equal(merged.windowStart, '09:30');
});
