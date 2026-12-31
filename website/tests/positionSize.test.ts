import test from 'node:test';
import assert from 'node:assert/strict';
import { sizePosition, type PositionInputs } from '../src/lib/positionSize';

const sample: PositionInputs = { instrument: 'stock', capital: 500000, risk: 2, entry: 100, stop: 95, ratio: 2, short: false, lot: 1, margin: 0 };

test('stock size respects risk, capital, and paise precision', () => {
  assert.deepEqual(sizePosition(sample), { quantity: 2000, lots: 2000, budget: 10000, loss: 10000, target: 110, reward: 20000, breakeven: 1 / 3, capitalUsed: 200000 });
  assert.equal(sizePosition({ ...sample, capital: 200, stop: 99.99 }).quantity, 2);
});
test('target profit and breakeven use the displayed target price', () => {
  const result = sizePosition({ ...sample, stop: 99.99, ratio: 1.5 });
  assert.equal(result.target, 100.02);
  assert.equal(result.reward, (result.quantity ?? 0) * 0.02);
  assert.equal(result.breakeven, 1 / 3);
  const short = sizePosition({ ...sample, short: true, stop: 105, margin: 100, ratio: 2.5 });
  assert.equal(short.target, 87.5);
  assert.ok(sizePosition({ ...sample, stop: 99.99, ratio: 0.1 }).error);
  assert.ok(sizePosition({ ...sample, short: true, stop: 150, margin: 50 }).error);
});
test('option premiums and futures margins constrain whole lots', () => {
  assert.equal(sizePosition({ ...sample, instrument: 'option', lot: 65 }).quantity, 1950);
  assert.equal(sizePosition({ ...sample, instrument: 'future', lot: 65, margin: 200000 }).lots, 2);
  const sell = sizePosition({ ...sample, instrument: 'option', lot: 65, short: true, stop: 105, margin: 220000 });
  assert.equal(sell.target, 90);
  assert.equal(sell.quantity, 130);
  assert.equal(sizePosition({ ...sample, instrument: 'future', lot: 65, margin: 600000 }).quantity, 0);
});
test('invalid stops, missing contract terms, and impossible targets suppress sizing', () => {
  for (const changes of [{ stop: 100 }, { stop: 110 }, { risk: 0 }, { risk: 101 }, { entry: NaN }, { instrument: 'option', lot: 1.5 }, { instrument: 'future', margin: 0 }, { short: true, stop: 200, margin: 10 }]) {
    assert.ok(sizePosition({ ...sample, ...changes } as PositionInputs).error);
  }
});
