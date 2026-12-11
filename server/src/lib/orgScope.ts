export const ORG_ROLES = ['ORG_OWNER', 'ORG_ADMIN', 'TEACHER', 'STAFF', 'STUDENT'] as const;
export type OrgRole = (typeof ORG_ROLES)[number];

export function isValidOrgRole(role: string): role is OrgRole {
  return (ORG_ROLES as readonly string[]).includes(role);
}

/**
 * Only the organization owner may purchase plans, upgrade seats, or modify billing ownership.
 */
export function canManageOrgBilling(orgRole: string): boolean {
  return orgRole === 'ORG_OWNER';
}

/**
 * Owners and Org Admins may provision/suspend teachers, staff, students, and batches.
 */
export function canManageOrgMembers(orgRole: string): boolean {
  return orgRole === 'ORG_OWNER' || orgRole === 'ORG_ADMIN';
}

export { isOrgSessionActive } from '../domain/organizationEntitlements';

export interface OrgActorScope {
  userId: string;
  orgRole: string;
  assignedBatchIds: string[];
}

export interface TargetStudentScope {
  studentUserId: string;
  studentBatchIds: string[];
}

/**
 * Enforces strict tenant & batch isolation for reading a student's records.
 * - ORG_OWNER / ORG_ADMIN / STAFF: all students inside the same org
 * - TEACHER: strictly students enrolled in at least one of the teacher's assigned batches
 * - STUDENT: strictly themselves
 */
export function canViewStudentRecord(actor: OrgActorScope, target: TargetStudentScope): boolean {
  if (actor.orgRole === 'ORG_OWNER' || actor.orgRole === 'ORG_ADMIN' || actor.orgRole === 'STAFF') {
    return true;
  }
  if (actor.orgRole === 'TEACHER') {
    if (actor.assignedBatchIds.length === 0 || target.studentBatchIds.length === 0) {
      return false;
    }
    const batchSet = new Set(actor.assignedBatchIds);
    return target.studentBatchIds.some((id) => batchSet.has(id));
  }
  if (actor.orgRole === 'STUDENT') {
    return actor.userId === target.studentUserId;
  }
  return false;
}

/**
 * Strips sensitive rupee PnL / execution price fields when non-teaching STAFF view student trades
 * under Org Privacy Mode (staffHidePnl = true).
 */
export function maskTradePnlForRole<
  T extends {
    pnl?: unknown;
    netPnl?: unknown;
    charges?: unknown;
    entryPrice?: unknown;
    exitPrice?: unknown;
    quantity?: unknown;
  },
>(trade: T, orgRole: string, staffHidePnl: boolean): T {
  if (orgRole === 'STAFF' && staffHidePnl) {
    return {
      ...trade,
      pnl: null,
      netPnl: null,
      charges: null,
      entryPrice: null,
      exitPrice: null,
      quantity: null,
    };
  }
  return trade;
}
