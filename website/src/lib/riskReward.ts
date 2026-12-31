export const defaultRiskRewardInputs = {
  winRate: 45,
  avgWin: 2,
  avgLoss: 1,
  tradesPerMonth: 8,
  riskPerTrade: 1,
};

export type RiskRewardInputs = typeof defaultRiskRewardInputs;
export type RiskRewardInput = keyof RiskRewardInputs;

export const riskRewardFields = {
  winRate: { label: 'Win rate', min: 10, max: 90, step: 1, unit: '%', presets: [30, 40, 50, 60] },
  avgWin: { label: 'Average win', min: 0.5, max: 5, step: 0.1, unit: 'R', presets: [1, 1.5, 2, 3] },
  avgLoss: { label: 'Average loss', min: 0.5, max: 2, step: 0.1, unit: 'R', presets: [] },
  tradesPerMonth: { label: 'Trades per month', min: 1, max: 30, step: 1, unit: '', presets: [] },
  riskPerTrade: { label: 'Account risk per trade', min: 0.5, max: 5, step: 0.25, unit: '%', presets: [] },
} satisfies Record<RiskRewardInput, { label: string; min: number; max: number; step: number; unit: string; presets: number[] }>;

const winRates = [25, 30, 35, 40, 45, 50, 55, 60, 65, 70];
const rewardRatios = [0.5, 1, 1.5, 2, 2.5, 3, 4, 5];

export function normalizeRiskRewardInput(key: RiskRewardInput, value: number) {
  const { min, max, step } = riskRewardFields[key];
  if (!Number.isFinite(value)) return defaultRiskRewardInputs[key];
  const clamped = Math.min(max, Math.max(min, value));
  return Number((min + Math.round((clamped - min) / step) * step).toFixed(2));
}

function expectedValue(winRate: number, avgWin: number, avgLoss: number) {
  const result = (winRate * avgWin - (100 - winRate) * avgLoss) / 100;
  return Math.abs(result) < 1e-12 ? 0 : result;
}

/** Rates are percentages and average outcomes are positive magnitudes measured in R. */
export function calculateRiskReward(inputs: RiskRewardInputs) {
  const { winRate, avgWin, avgLoss, tradesPerMonth, riskPerTrade } = inputs;
  const expectancy = expectedValue(winRate, avgWin, avgLoss);
  const monthlyExpectancy = expectancy * tradesPerMonth;
  const breakEvenWinRate = 100 * avgLoss / (avgWin + avgLoss);

  return {
    expectancy,
    expectancyPercent: expectancy * riskPerTrade,
    monthlyExpectancy,
    monthlyPercent: monthlyExpectancy * riskPerTrade,
    breakEvenWinRate,
    winRateGap: winRate - breakEvenWinRate,
    profitFactor: (winRate * avgWin) / ((100 - winRate) * avgLoss),
    rewardToRisk: avgWin / avgLoss,
    breakEvenRewardToRisk: (100 - winRate) / winRate,
  };
}

export function formatRiskReward(value: number, unit: 'R' | '%') {
  const precision = Math.abs(value) > 0 && Math.abs(value) < 0.005 ? 4 : 2;
  return `${value > 0 ? '+' : ''}${value.toFixed(precision)}${unit}`;
}

function closestIndex(values: number[], target: number) {
  return values.reduce((best, value, index) => Math.abs(value - target) < Math.abs(values[best] - target) ? index : best, 0);
}

export function buildRiskRewardMatrix({ winRate, avgWin, avgLoss }: RiskRewardInputs) {
  const active = [closestIndex(winRates, winRate), closestIndex(rewardRatios, avgWin / avgLoss)] as const;
  return {
    winRates,
    rewardRatios,
    active,
    rows: winRates.map(rate => rewardRatios.map(ratio => expectedValue(rate, ratio * avgLoss, avgLoss))),
  };
}
