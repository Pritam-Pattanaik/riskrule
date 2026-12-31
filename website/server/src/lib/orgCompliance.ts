export function getIndiaTradingDayRange(now = new Date()): { start: Date; end: Date } {
  const offset = 330 * 60 * 1000;
  const india = new Date(now.getTime() + offset);
  const midnight = Date.UTC(india.getUTCFullYear(), india.getUTCMonth(), india.getUTCDate()) - offset;
  return { start: new Date(midnight), end: new Date(midnight + 24 * 60 * 60 * 1000 - 1) };
}

export interface DailyTradeTelemetry {
  disciplineScore: number | null;
  ruleBreachCount: number;
  hasScreenshot: boolean;
  hasNotesOrMistakes: boolean;
}

export interface DailyComplianceInput {
  hasPreMarketPlan: boolean;
  hasBrokerSyncedToday: boolean;
  hasActiveBrokerConnection: boolean;
  hasPostMarketReflection: boolean;
  trades: DailyTradeTelemetry[];
}

export type RuleAdherenceState = 'PASS' | 'WARNING' | 'BREACH' | 'NO_TRADES';

export interface DailyComplianceResult {
  steps: {
    preMarketPlan: boolean;
    brokerSynced: boolean;
    rulesAdhered: RuleAdherenceState;
    evidenceAttached: boolean;
    postMarketDebrief: boolean;
  };
  completedCount: number;
  compliancePercent: number;
}

/**
 * Evaluates the 5-step daily trading routine for a student in an organization.
 */
export function evaluateDailyCompliance(input: DailyComplianceInput): DailyComplianceResult {
  const preMarketPlan = Boolean(input.hasPreMarketPlan);
  const brokerSynced = Boolean(input.hasBrokerSyncedToday || (input.hasActiveBrokerConnection && input.trades.length > 0));

  let rulesAdhered: RuleAdherenceState = 'NO_TRADES';
  if (input.trades.length > 0) {
    const totalBreaches = input.trades.reduce((sum, t) => sum + Math.max(0, t.ruleBreachCount), 0);
    const minScore = input.trades.reduce(
      (min, t) => (t.disciplineScore != null ? Math.min(min, t.disciplineScore) : min),
      100,
    );
    if (totalBreaches > 0 || minScore < 50) {
      rulesAdhered = 'BREACH';
    } else if (minScore < 75) {
      rulesAdhered = 'WARNING';
    } else {
      rulesAdhered = 'PASS';
    }
  }

  const evidenceAttached =
    input.trades.length > 0 && input.trades.every((t) => t.hasScreenshot || t.hasNotesOrMistakes);

  const postMarketDebrief = Boolean(input.hasPostMarketReflection);

  let completedCount = 0;
  if (preMarketPlan) completedCount += 1;
  if (brokerSynced) completedCount += 1;
  if (rulesAdhered === 'PASS' || rulesAdhered === 'WARNING') completedCount += 1;
  if (evidenceAttached) completedCount += 1;
  if (postMarketDebrief) completedCount += 1;

  return {
    steps: {
      preMarketPlan,
      brokerSynced,
      rulesAdhered,
      evidenceAttached,
      postMarketDebrief,
    },
    completedCount,
    compliancePercent: Math.round((completedCount / 5) * 100),
  };
}

export interface RedFlagCandidate {
  studentUserId: string;
  orgLoginId: string;
  fullName: string | null;
  batchNames: string[];
  ruleBreachesToday: number;
  criticalCoachPatterns: number;
  daysSinceLastSyncOrTrade: number;
  avgDisciplineScore: number | null;
}

export type RedFlagCode =
  | 'RULE_BREACH_TODAY'
  | 'CRITICAL_BEHAVIOR_PATTERN'
  | 'LOW_DISCIPLINE'
  | 'INACTIVE_3D';

export interface RankedRedFlagStudent extends RedFlagCandidate {
  flags: RedFlagCode[];
  priorityScore: number;
}

/**
 * Ranks students who need immediate mentor intervention today, highest urgency first.
 */
export function rankRedFlagStudents(candidates: RedFlagCandidate[]): RankedRedFlagStudent[] {
  const ranked: RankedRedFlagStudent[] = [];

  for (const c of candidates) {
    const flags: RedFlagCode[] = [];
    let priorityScore = 0;

    if (c.ruleBreachesToday > 0) {
      flags.push('RULE_BREACH_TODAY');
      priorityScore += c.ruleBreachesToday * 40;
    }
    if (c.criticalCoachPatterns > 0) {
      flags.push('CRITICAL_BEHAVIOR_PATTERN');
      priorityScore += c.criticalCoachPatterns * 25;
    }
    if (c.avgDisciplineScore !== null && c.avgDisciplineScore < 55) {
      flags.push('LOW_DISCIPLINE');
      priorityScore += Math.round((55 - c.avgDisciplineScore) * 0.8);
    }
    if (c.daysSinceLastSyncOrTrade >= 3) {
      flags.push('INACTIVE_3D');
      priorityScore += Math.min(20, c.daysSinceLastSyncOrTrade * 2);
    }

    if (flags.length > 0) {
      ranked.push({
        ...c,
        flags,
        priorityScore,
      });
    }
  }

  return ranked.sort((a, b) => b.priorityScore - a.priorityScore);
}
