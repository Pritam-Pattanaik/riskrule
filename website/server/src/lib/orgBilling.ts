export type OrgPlanType = 'ORG_STARTER' | 'ORG_PRO' | 'ORG_ENTERPRISE';
export type OrgBillingCycle = 'monthly' | 'annual';

const GB = 1024 * 1024 * 1024;
const MB = 1024 * 1024;

export interface OrgPlanTierSpec {
  monthlyPricePerSeatPaise: number;
  annualPricePerSeatPaise: number;
  minSeats: number;
  maxSeats: number;
  minStorageBytes: number;
  storagePerSeatBytes: number;
  aiCreditsPerSeat: number;
  staffRatio: number; // 1 free staff/teacher seat per N student seats
  minStaffSeats: number;
}

export const ORG_PLAN_CONFIG: Record<OrgPlanType, OrgPlanTierSpec> = {
  ORG_STARTER: {
    monthlyPricePerSeatPaise: 29900, // ₹299 / student / month
    annualPricePerSeatPaise: 23900,  // ₹239 / student / month (billed yearly)
    minSeats: 5,
    maxSeats: 1000,
    minStorageBytes: 5 * GB,
    storagePerSeatBytes: 250 * MB,
    aiCreditsPerSeat: 150,
    staffRatio: 10,
    minStaffSeats: 2,
  },
  ORG_PRO: {
    monthlyPricePerSeatPaise: 49900, // ₹499 / student / month
    annualPricePerSeatPaise: 39900,  // ₹399 / student / month (billed yearly)
    minSeats: 15,
    maxSeats: 5000,
    minStorageBytes: 15 * GB,
    storagePerSeatBytes: 500 * MB,
    aiCreditsPerSeat: 400,
    staffRatio: 8,
    minStaffSeats: 3,
  },
  ORG_ENTERPRISE: {
    monthlyPricePerSeatPaise: 79900, // ₹799 / student / month
    annualPricePerSeatPaise: 64900,  // ₹649 / student / month (billed yearly)
    minSeats: 50,
    maxSeats: 25000,
    minStorageBytes: 50 * GB,
    storagePerSeatBytes: 1 * GB,
    aiCreditsPerSeat: 1000,
    staffRatio: 5,
    minStaffSeats: 5,
  },
};

export function isValidOrgPlanType(value: string): value is OrgPlanType {
  return value === 'ORG_STARTER' || value === 'ORG_PRO' || value === 'ORG_ENTERPRISE';
}

export function computeOrgEntitlements(planType: OrgPlanType, totalSeats: number) {
  const spec = ORG_PLAN_CONFIG[planType];
  const staffLimit = Math.max(spec.minStaffSeats, Math.ceil(totalSeats / spec.staffRatio));
  const storageLimitBytes = Math.max(spec.minStorageBytes, totalSeats * spec.storagePerSeatBytes);
  const aiCreditsLimit = totalSeats * spec.aiCreditsPerSeat;
  return { staffLimit, storageLimitBytes, aiCreditsLimit };
}

export interface OrgPlanQuote {
  planType: OrgPlanType;
  billingCycle: OrgBillingCycle;
  seatCount: number;
  amountPaise: number;
  staffLimit: number;
  storageLimitBytes: number;
  aiCreditsLimit: number;
}

/**
 * Computes authoritative server-side pricing and quotas for an Organization seat plan.
 * Client-supplied amounts are NEVER trusted.
 */
export function computeOrgPlanQuote(
  planType: OrgPlanType,
  billingCycle: OrgBillingCycle,
  seatCount: number,
): OrgPlanQuote {
  const spec = ORG_PLAN_CONFIG[planType];
  if (!spec) {
    throw new Error(`Unsupported organization plan: ${planType}`);
  }
  if (!Number.isInteger(seatCount) || seatCount < spec.minSeats || seatCount > spec.maxSeats) {
    throw new Error(`Seat count for ${planType} must be an integer between ${spec.minSeats} and ${spec.maxSeats}.`);
  }

  const perSeatMonthly =
    billingCycle === 'annual' ? spec.annualPricePerSeatPaise : spec.monthlyPricePerSeatPaise;
  const cycleMonths = billingCycle === 'annual' ? 12 : 1;
  const amountPaise = perSeatMonthly * seatCount * cycleMonths;
  const entitlements = computeOrgEntitlements(planType, seatCount);

  return {
    planType,
    billingCycle,
    seatCount,
    amountPaise,
    ...entitlements,
  };
}

export interface ProratedTopUpParams {
  planType: OrgPlanType;
  billingCycle: OrgBillingCycle;
  currentSeats: number;
  additionalSeats: number;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  now?: Date;
}

/**
 * Computes prorated charge for adding student seats mid-billing-cycle.
 */
export function computeProratedSeatTopUp(params: ProratedTopUpParams) {
  const spec = ORG_PLAN_CONFIG[params.planType];
  if (!spec) {
    throw new Error(`Unsupported organization plan: ${params.planType}`);
  }
  if (!Number.isInteger(params.additionalSeats) || params.additionalSeats < 1) {
    throw new Error('additionalSeats must be a positive integer.');
  }

  const newTotalSeats = params.currentSeats + params.additionalSeats;
  if (newTotalSeats > spec.maxSeats) {
    throw new Error(`Total seats cannot exceed ${spec.maxSeats} for ${params.planType}.`);
  }

  const nowMs = (params.now ?? new Date()).getTime();
  const startMs = params.currentPeriodStart.getTime();
  const endMs = params.currentPeriodEnd.getTime();
  if (endMs <= nowMs) {
    throw new Error('Subscription period has expired. Please renew your organization plan first.');
  }

  const totalPeriodMs = Math.max(1, endMs - startMs);
  const remainingMs = Math.max(0, endMs - nowMs);
  const ratio = Math.min(1, Math.max(0.05, remainingMs / totalPeriodMs));

  const fullPeriodQuote = computeOrgPlanQuote(
    params.planType,
    params.billingCycle,
    Math.max(spec.minSeats, params.additionalSeats),
  );
  const fullPerSeatPeriodPaise = fullPeriodQuote.amountPaise / Math.max(spec.minSeats, params.additionalSeats);
  const proratedAmountPaise = Math.max(10000, Math.round(fullPerSeatPeriodPaise * params.additionalSeats * ratio));

  const newEntitlements = computeOrgEntitlements(params.planType, newTotalSeats);

  return {
    additionalSeats: params.additionalSeats,
    newTotalSeats,
    amountPaise: proratedAmountPaise,
    ratioUsed: Number(ratio.toFixed(4)),
    ...newEntitlements,
  };
}

export function hasAvailableStudentSeat(activeStudents: number, seatLimit: number): boolean {
  return activeStudents < seatLimit;
}

export function hasAvailableStaffSeat(activeStaff: number, staffLimit: number): boolean {
  return activeStaff < staffLimit;
}
