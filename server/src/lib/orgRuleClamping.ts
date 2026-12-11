export interface TradingRuleShape {
  windowStart: string | null;
  windowEnd: string | null;
  maxTradesPerDay: number | null;
  maxDailyLoss: number | null;
  maxLossPerTrade: number | null;
  allowedInstruments: string[];
  allowedMarkets: string[];
  customRules: string[];
}

export interface BatchRuleTemplateShape extends TradingRuleShape {
  floorLocked: boolean;
}

const HHMM_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

function toMinutes(hhmm: string | null | undefined): number | null {
  if (!hhmm || !HHMM_REGEX.test(hhmm)) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function clampMinNumber(studentVal: number | null, batchVal: number | null): number | null {
  if (batchVal == null) return studentVal;
  if (studentVal == null) return batchVal;
  return Math.min(studentVal, batchVal);
}

function clampWindowStart(studentVal: string | null, batchVal: string | null): string | null {
  const bMin = toMinutes(batchVal);
  if (bMin === null) return studentVal;
  const sMin = toMinutes(studentVal);
  if (sMin === null) return batchVal;
  return sMin >= bMin ? studentVal : batchVal;
}

function clampWindowEnd(studentVal: string | null, batchVal: string | null): string | null {
  const bMin = toMinutes(batchVal);
  if (bMin === null) return studentVal;
  const sMin = toMinutes(studentVal);
  if (sMin === null) return batchVal;
  return sMin <= bMin ? studentVal : batchVal;
}

function intersectAllowed(studentList: string[], batchList: string[]): string[] {
  if (!batchList || batchList.length === 0) return studentList;
  if (!studentList || studentList.length === 0) return [...batchList];
  const allowedSet = new Set(batchList.map((s) => s.toUpperCase()));
  const filtered = studentList.filter((s) => allowedSet.has(s.toUpperCase()));
  return filtered.length > 0 ? filtered : [...batchList];
}

function mergeUniqueStrings(a: string[], b: string[]): string[] {
  return Array.from(new Set([...a, ...b].map((s) => s.trim()).filter(Boolean)));
}

/**
 * Merges a student's personal TradingRule with their assigned BatchRuleTemplate.
 * When `floorLocked` is true, the student can tighten limits (fewer trades, smaller loss, narrower window)
 * but can never loosen limits beyond the mentor's batch guardrails.
 */
export function mergeBatchAndStudentRules(
  batchTemplate: BatchRuleTemplateShape | null | undefined,
  studentRule: Partial<TradingRuleShape> | null | undefined,
): TradingRuleShape & { lockedByBatch: boolean } {
  const student: TradingRuleShape = {
    windowStart: studentRule?.windowStart ?? null,
    windowEnd: studentRule?.windowEnd ?? null,
    maxTradesPerDay: studentRule?.maxTradesPerDay ?? null,
    maxDailyLoss: studentRule?.maxDailyLoss ?? null,
    maxLossPerTrade: studentRule?.maxLossPerTrade ?? null,
    allowedInstruments: studentRule?.allowedInstruments ?? [],
    allowedMarkets: studentRule?.allowedMarkets ?? [],
    customRules: studentRule?.customRules ?? [],
  };

  if (!batchTemplate) {
    return { ...student, lockedByBatch: false };
  }

  if (!batchTemplate.floorLocked) {
    return {
      windowStart: student.windowStart ?? batchTemplate.windowStart,
      windowEnd: student.windowEnd ?? batchTemplate.windowEnd,
      maxTradesPerDay: student.maxTradesPerDay ?? batchTemplate.maxTradesPerDay,
      maxDailyLoss: student.maxDailyLoss ?? batchTemplate.maxDailyLoss,
      maxLossPerTrade: student.maxLossPerTrade ?? batchTemplate.maxLossPerTrade,
      allowedInstruments:
        student.allowedInstruments.length > 0 ? student.allowedInstruments : batchTemplate.allowedInstruments,
      allowedMarkets: student.allowedMarkets.length > 0 ? student.allowedMarkets : batchTemplate.allowedMarkets,
      customRules: mergeUniqueStrings(batchTemplate.customRules, student.customRules),
      lockedByBatch: false,
    };
  }

  return {
    windowStart: clampWindowStart(student.windowStart, batchTemplate.windowStart),
    windowEnd: clampWindowEnd(student.windowEnd, batchTemplate.windowEnd),
    maxTradesPerDay: clampMinNumber(student.maxTradesPerDay, batchTemplate.maxTradesPerDay),
    maxDailyLoss: clampMinNumber(student.maxDailyLoss, batchTemplate.maxDailyLoss),
    maxLossPerTrade: clampMinNumber(student.maxLossPerTrade, batchTemplate.maxLossPerTrade),
    allowedInstruments: intersectAllowed(student.allowedInstruments, batchTemplate.allowedInstruments),
    allowedMarkets: intersectAllowed(student.allowedMarkets, batchTemplate.allowedMarkets),
    customRules: mergeUniqueStrings(batchTemplate.customRules, student.customRules),
    lockedByBatch: true,
  };
}
