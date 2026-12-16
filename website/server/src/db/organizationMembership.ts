import { prisma } from './index';
import { orgEntitlementSelect } from '../lib/orgEntitlements';

export function findSessionMembership(organizationId: string, userId: string) {
  return prisma.organizationMember.findUnique({
    where: {
      unique_org_user: {
        organizationId,
        userId,
      },
    },
    select: {
      role: true,
      status: true,
      orgLoginId: true,
      organization: {
        select: {
          ...orgEntitlementSelect,
          staffHidePnl: true,
        },
      },
      teacherBatches: {
        select: { batchId: true },
      },
    },
  });
}
