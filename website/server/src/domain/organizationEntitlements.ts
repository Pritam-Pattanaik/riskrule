export interface OrganizationEntitlement {
  status: string;
  trialEndsAt: Date | null;
  subscriptions: ReadonlyArray<{ status: string; currentPeriodEnd: Date | null }>;
}

export function effectiveOrganizationStatus(org: OrganizationEntitlement, now = new Date()): string {
  if (org.status === 'TRIAL' && org.trialEndsAt && org.trialEndsAt <= now) return 'EXPIRED';
  if (org.status === 'ACTIVE') {
    const [subscription] = org.subscriptions;
    if (subscription && (subscription.status === 'expired' ||
      (subscription.currentPeriodEnd && subscription.currentPeriodEnd <= now))) return 'EXPIRED';
  }
  return org.status;
}

export function canAccessExpiredOrgBilling(role: string): boolean {
  return role === 'ORG_OWNER' || role === 'ORG_ADMIN';
}

/**
 * Evaluates whether an organization session should remain active given live org & member statuses.
 */
export function isOrgSessionActive(
  orgStatus: string,
  memberStatus: string,
): { allowed: boolean; reason?: string } {
  if (orgStatus === 'SUSPENDED') {
    return { allowed: false, reason: 'Organization account is suspended.' };
  }
  if (memberStatus !== 'ACTIVE') {
    return { allowed: false, reason: 'Organization membership is suspended or inactive.' };
  }
  if (orgStatus === 'EXPIRED') {
    return { allowed: false, reason: 'Organization access has expired.' };
  }
  return { allowed: true };
}
