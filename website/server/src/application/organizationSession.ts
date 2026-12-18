import { effectiveOrganizationStatus, canAccessExpiredOrgBilling, isOrgSessionActive, type OrganizationEntitlement } from '../domain/organizationEntitlements';

interface SessionMembership {
  role: string;
  status: string;
  orgLoginId: string;
  organization: OrganizationEntitlement & { staffHidePnl: boolean };
  teacherBatches: Array<{ batchId: string }>;
}

type MembershipReader = (organizationId: string, userId: string) => Promise<SessionMembership | null>;

export function createOrganizationSessionCheck(readMembership: MembershipReader) {
  return async (organizationId: string, userId: string, accountRecovery: boolean) => {
    const membership = await readMembership(organizationId, userId);
    const orgStatus = membership ? effectiveOrganizationStatus(membership.organization) : 'SUSPENDED';
    const renewal = accountRecovery && orgStatus === 'EXPIRED' && membership?.status === 'ACTIVE' &&
      canAccessExpiredOrgBilling(membership.role);
    const sessionCheck = isOrgSessionActive(renewal ? 'ACTIVE' : orgStatus, membership?.status ?? 'SUSPENDED');
    return { membership, orgStatus, sessionCheck };
  };
}
