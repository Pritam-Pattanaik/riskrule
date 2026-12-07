/**
 * Canonical RiskRule retail plan pricing and affiliate commission helpers.
 * Mirrors `server/src/lib/razorpay.ts` (`PLAN_CONFIG`) and `server/src/domain/affiliate.ts`.
 */

export type BillingCycle = 'monthly' | 'annual';
export type PlanId = 'FREE' | 'PRO' | 'ELITE';
export type PaidPlanId = Exclude<PlanId, 'FREE'>;

export interface RetailPlanSpec {
  id: PlanId;
  name: 'Starter' | 'PRO' | 'ELITE';
  tagline: string;
  monthlyPrice: number;
  annualMonthlyRate: number;
  annualTotal: number;
  ctaLabel: string;
  features: readonly string[];
  badge?: string;
}

export const AFFILIATE_COMMISSION_PERCENT = 20;

export const RETAIL_PLANS: readonly RetailPlanSpec[] = [
  {
    id: 'FREE',
    name: 'Starter',
    tagline: 'Build a journal and make session review a habit.',
    monthlyPrice: 0,
    annualMonthlyRate: 0,
    annualTotal: 0,
    ctaLabel: 'Start your free journal',
    features: [
      'Broker imports and manual trade entry',
      'Net P&L and setup analytics',
      '1 Lunar AI chat message a day',
    ],
  },
  {
    id: 'PRO',
    name: 'PRO',
    tagline: 'Run a longer debrief with Lunar AI.',
    monthlyPrice: 1499,
    annualMonthlyRate: 1199,
    annualTotal: 1199 * 12,
    ctaLabel: 'Choose PRO',
    badge: 'Most popular',
    features: [
      'Trade journal and session analytics',
      '3 Lunar AI chat messages a day',
      'Full discipline & setup attribution',
    ],
  },
  {
    id: 'ELITE',
    name: 'ELITE',
    tagline: 'Ask more questions as you work through each session.',
    monthlyPrice: 3999,
    annualMonthlyRate: 3199,
    annualTotal: 3199 * 12,
    ctaLabel: 'Choose ELITE',
    features: [
      'Trade journal and session analytics',
      '5 Lunar AI chat messages a day',
      'Voice & Audio AI co-pilot unlocked',
    ],
  },
] as const;

const PLAN_RANK: Record<PlanId, number> = {
  FREE: 0,
  PRO: 1,
  ELITE: 2,
};

export function normalizePlanId(plan?: string | null): PlanId {
  const upper = (plan || 'FREE').toUpperCase();
  if (upper === 'ELITE') return 'ELITE';
  if (upper === 'PRO') return 'PRO';
  return 'FREE';
}

export function getRetailPlan(planId: PlanId): RetailPlanSpec {
  return RETAIL_PLANS.find((plan) => plan.id === planId) ?? RETAIL_PLANS[0];
}

export function getPlanDisplayPrice(planId: PlanId, cycle: BillingCycle) {
  const spec = getRetailPlan(planId);
  const perMonth = cycle === 'annual' ? spec.annualMonthlyRate : spec.monthlyPrice;
  const billedAmount = cycle === 'annual' ? spec.annualTotal : spec.monthlyPrice;
  const annualSavings = (spec.monthlyPrice - spec.annualMonthlyRate) * 12;

  return {
    perMonth,
    billedAmount,
    annualSavings,
  };
}

export function computeAffiliateReward(paidInr: number, percent = AFFILIATE_COMMISSION_PERCENT): number {
  if (!Number.isFinite(paidInr) || paidInr <= 0) return 0;
  return Math.round((paidInr * percent) / 100);
}

export function canUpgradeToPlan(currentPlan: string | null | undefined, targetPlan: PaidPlanId): boolean {
  const normalizedCurrent = normalizePlanId(currentPlan);
  return PLAN_RANK[targetPlan] > PLAN_RANK[normalizedCurrent];
}

export function formatInrWhole(amount: number): string {
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

