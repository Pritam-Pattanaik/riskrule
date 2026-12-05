export type Instrument = 'stock' | 'option' | 'future';
export interface PositionInputs {
  capital: number;
  risk: number;
  entry: number;
  stop: number;
  ratio: number;
  short: boolean;
  instrument: Instrument;
  lot: number;
  margin: number;
}

export function sizePosition(input: PositionInputs) {
  const { capital, risk, entry, stop, ratio, short, instrument } = input;
  const lot = instrument === 'stock' ? 1 : input.lot;
  const needsMargin = short || instrument === 'future';
  const prices = [capital, entry, stop, ...(needsMargin ? [input.margin] : [])];
  if (prices.some(n => !Number.isFinite(n) || n <= 0 || n > 1e12 || Number(n.toFixed(2)) !== n))
    return { error: 'Enter positive rupee amounts with up to two decimal places.' } as const;
  if (!(risk > 0 && risk <= 100 && Number(risk.toFixed(2)) === risk)) return { error: 'Enter a risk percentage above zero and up to 100, with up to two decimal places.' } as const;
  if (!Number.isSafeInteger(lot) || lot < 1) return { error: 'Enter the units per lot for your contract.' } as const;
  if (!Number.isFinite(ratio) || ratio <= 0) return { error: 'Enter a target reward greater than zero.' } as const;
  const entryPaise = Math.round(entry * 100);
  const distance = (short ? -1 : 1) * (entryPaise - Math.round(stop * 100));
  if (distance <= 0) return { error: short ? 'Set the short stop above entry.' : 'Set the long stop below entry.' } as const;
  const targetPaise = Math.round(entryPaise + (short ? -1 : 1) * distance * ratio);
  const gainPerUnit = (short ? -1 : 1) * (targetPaise - entryPaise);
  if (!Number.isSafeInteger(targetPaise) || targetPaise <= 0 || gainPerUnit <= 0)
    return { error: 'Choose a reward multiple that gives a valid target price at least one paisa from entry.' } as const;
  const capitalPaise = Math.round(capital * 100);
  const basisPoints = Math.round(risk * 100);
  const budget = Number(BigInt(capitalPaise) * BigInt(basisPoints) / 10000n);
  const cost = needsMargin ? Math.round(input.margin * 100) : entryPaise * lot;
  const lots = Math.min(Math.floor(budget / (distance * lot)), Math.floor(capitalPaise / cost));
  const quantity = lots * lot;
  const rewardPaise = quantity * gainPerUnit;
  if (!Number.isSafeInteger(rewardPaise)) return { error: 'Reduce the inputs to a supported range.' } as const;
  return {
    lots,
    quantity,
    budget: budget / 100,
    loss: quantity * distance / 100,
    target: targetPaise / 100,
    reward: rewardPaise / 100,
    breakeven: distance / (distance + gainPerUnit),
    capitalUsed: lots * cost / 100,
  } as const;
}
