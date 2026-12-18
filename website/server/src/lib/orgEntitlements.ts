import type { Prisma } from '@prisma/client';

export const orgEntitlementSelect = {
  status: true,
  trialEndsAt: true,
  subscriptions: {
    where: { OR: [{ status: 'active' }, { status: 'expired', currentPeriodEnd: { not: null } }] },
    orderBy: { currentPeriodEnd: { sort: 'desc', nulls: 'first' } },
    take: 1,
    select: { status: true, currentPeriodEnd: true },
  },
} satisfies Prisma.OrganizationSelect;

export { effectiveOrganizationStatus, canAccessExpiredOrgBilling } from '../domain/organizationEntitlements';
