import { prisma } from '../db';
import { logger } from '../lib/logger';
import { creditAffiliateReward } from './affiliateRewards';
import { computeOrgEntitlements, isValidOrgPlanType, ORG_PLAN_CONFIG } from '../lib/orgBilling';
import { emitCrmEvent } from './crmWebhook';
import { invalidateUserAuthCache, invalidateOrgDataCache } from '../lib/runtimeCache';

/**
 * Billing service: the ONLY place allowed to mutate a user's subscription plan.
 *
 * Invariants (enforced by tests/security/no-free-plan.test.ts):
 *  1. A paid plan is only ever written here, after a payment row has been atomically claimed.
 *  2. The plan, amount, and user come from OUR stored order, never from client / webhook payload data.
 *  3. Calling settleCapturedPayment twice (verify + webhook race, webhook replay) activates exactly once.
 *  4. Plan expiry and cancellation also flow exclusively through this module.
 */

export interface SettleParams {
  /** Our internal payments.id (resolved from a signature-verified order). */
  paymentId: string;
  razorpayPaymentId: string;
  razorpaySignature?: string;
  source: 'verify' | 'webhook';
}

export interface SettleResult {
  /** true only for the single call that actually activated the plan. */
  activated: boolean;
  planType?: string;
  userId?: string;
}

function computePeriodEnd(start: Date, billingCycle: string): Date {
  const end = new Date(start);
  if (billingCycle === 'annual') {
    end.setFullYear(end.getFullYear() + 1);
  } else {
    end.setMonth(end.getMonth() + 1);
  }
  return end;
}

export async function settleCapturedPayment(params: SettleParams): Promise<SettleResult> {
  const db = prisma as any;

  const settled = await db.$transaction(async (tx: any) => {
    // Atomic claim: only one concurrent caller can flip the row to 'captured'.
    const claim = await tx.payment.updateMany({
      where: { id: params.paymentId, status: { not: 'captured' } },
      data: {
        status: 'captured',
        razorpayPaymentId: params.razorpayPaymentId,
        ...(params.razorpaySignature ? { razorpaySignature: params.razorpaySignature } : {}),
      },
    });
    if (claim.count !== 1) return null;

    const payment = await tx.payment.findUnique({ where: { id: params.paymentId } });

    await tx.user.update({
      where: { id: payment.userId },
      data: { plan: payment.planType },
    });

    const now = new Date();
    const periodEnd = computePeriodEnd(now, payment.billingCycle);
    const subscriptionRef = payment.razorpayOrderId || `payment_${payment.id}`;

    await tx.subscription.upsert({
      where: { razorpaySubscriptionId: subscriptionRef },
      create: {
        userId: payment.userId,
        razorpaySubscriptionId: subscriptionRef, // Using order ID as reference
        razorpayPlanId: `${payment.planType}_${payment.billingCycle}`,
        planType: payment.planType,
        billingCycle: payment.billingCycle,
        status: 'active',
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
      },
      update: {
        status: 'active',
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
      },
    });

    return payment;
  });

  if (!settled) {
    logger.info(`[Billing] Payment ${params.paymentId} already settled — skipping (source=${params.source})`);
    return { activated: false };
  }

  // Post-commit side effects. Pass the actual captured amount (in paise) so commission is 20% of what was paid.
  invalidateUserAuthCache(settled.userId);
  await creditAffiliateReward(settled.userId, settled.planType, settled.amount);

  try {
    await db.notification.create({
      data: {
        userId: settled.userId,
        title: `Welcome to RiskRule ${settled.planType}! 🚀`,
        description: `Your ${settled.planType} plan is now active. Enjoy unlimited access to all ${settled.planType} features.`,
        category: 'Trading',
        priority: 'Success',
        isRead: false,
      },
    });
  } catch (notifErr) {
    logger.warn('[Billing] Failed to create upgrade notification:', notifErr);
  }

  logger.info(
    `[Billing] Activated: user=${settled.userId}, plan=${settled.planType}, amountPaise=${settled.amount}, payment=${params.razorpayPaymentId}, source=${params.source}`,
  );
  void emitCrmEvent(
    {
      event: 'payment.captured',
      userId: settled.userId,
      razorpayPaymentId: params.razorpayPaymentId,
      razorpayOrderId: settled.razorpayOrderId || '',
      planCode: settled.planType,
      billingCycle: settled.billingCycle,
      amountInr: Number(settled.amount || 0) / 100,
    },
    `pay:${params.razorpayPaymentId || settled.id}`,
  );
  return { activated: true, planType: settled.planType, userId: settled.userId };
}

/**
 * Checks whether the user's active subscription(s) have passed currentPeriodEnd.
 * If all active subscriptions have expired, marks them 'expired' and downgrades user.plan to 'FREE'.
 */
export async function expireLapsedSubscriptions(userId: string): Promise<boolean> {
  const db = prisma as any;
  const now = new Date();

  const expiredCount = await db.$transaction(async (tx: any) => {
    const res = await tx.subscription.updateMany({
      where: {
        userId,
        status: 'active',
        currentPeriodEnd: { lt: now },
      },
      data: { status: 'expired', updatedAt: now },
    });

    if (res.count === 0) return 0;

    const remainingActive = await tx.subscription.count({
      where: {
        userId,
        status: 'active',
        OR: [{ currentPeriodEnd: null }, { currentPeriodEnd: { gte: now } }],
      },
    });

    if (remainingActive === 0) {
      await tx.user.update({
        where: { id: userId },
        data: { plan: 'FREE' },
      });
    }
    return res.count;
  });

  if (expiredCount > 0) {
    invalidateUserAuthCache(userId);
    logger.info(`[Billing] Expired ${expiredCount} lapsed subscription(s) for user=${userId}`);
    return true;
  }
  return false;
}

export interface SettleOrgParams {
  orgPaymentId: string;
  razorpayPaymentId: string;
  razorpaySignature?: string;
  source: 'verify' | 'webhook';
}

export interface SettleOrgResult {
  activated: boolean;
  requiresReview?: boolean;
  organizationId?: string;
  planType?: string;
  seatLimit?: number;
}

/**
 * Authoritative billing settlement for Organization seat plans and mid-cycle seat top-ups.
 * Runs inside a single Prisma transaction with atomic payment claim so verify + webhook races are idempotent.
 */
export async function settleOrgCapturedPayment(params: SettleOrgParams): Promise<SettleOrgResult> {
  const settled = await prisma.$transaction(async (tx): Promise<SettleOrgResult> => {
    const claim = await tx.orgPayment.updateMany({
      where: { id: params.orgPaymentId, status: { not: 'captured' } },
      data: {
        status: 'captured',
        razorpayPaymentId: params.razorpayPaymentId,
        ...(params.razorpaySignature ? { razorpaySignature: params.razorpaySignature } : {}),
      },
    });
    if (claim.count !== 1) {
      const previous = await tx.orgPayment.findUnique({ where: { id: params.orgPaymentId }, select: { reviewReason: true } });
      return { activated: false, requiresReview: Boolean(previous?.reviewReason) };
    }

    const payment = await tx.orgPayment.findUnique({ where: { id: params.orgPaymentId } });
    if (!payment) throw new Error('Organization payment is missing after claim');

    // Serialize settlement with other seat changes and membership provisioning for this org.
    await tx.$queryRaw`SELECT id FROM organizations WHERE id = ${payment.organizationId}::uuid FOR UPDATE`;

    const org = await tx.organization.findUnique({ where: { id: payment.organizationId } });
    if (!org) throw new Error('Organization is missing for claimed payment');

    if (!isValidOrgPlanType(payment.planType)) throw new Error('Invalid organization payment plan');
    const now = new Date();
    const isTopUp = payment.paymentKind === 'SEAT_TOPUP';
    const newSeatLimit = isTopUp ? org.seatLimit + payment.seatCount : payment.seatCount;
    const activeSub = isTopUp ? await tx.orgSubscription.findFirst({
      where: { organizationId: org.id, status: 'active' },
      orderBy: { createdAt: 'desc' },
    }) : null;

    if (isTopUp) {
      const samePeriod = org.status === 'ACTIVE' && org.planType === payment.planType &&
        activeSub && activeSub.id === payment.quotedSubscriptionId &&
        activeSub.planType === payment.planType && activeSub.billingCycle === payment.billingCycle &&
        activeSub.currentPeriodEnd && activeSub.currentPeriodEnd > now &&
        activeSub.currentPeriodEnd.getTime() === payment.quotedPeriodEnd?.getTime();
      const reason = !samePeriod ? 'QUOTE_PERIOD_CHANGED'
        : newSeatLimit > ORG_PLAN_CONFIG[payment.planType].maxSeats ? 'PLAN_SEAT_LIMIT' : null;
      if (reason) {
        await tx.orgPayment.update({ where: { id: payment.id }, data: { reviewReason: reason } });
        await tx.auditLog.create({
          data: {
            adminId: payment.paidByUserId,
            action: 'ORG_PAYMENT_REVIEW_REQUIRED',
            targetType: 'ORGANIZATION',
            targetId: org.id,
            details: JSON.stringify({ paymentId: payment.id, reason, amountPaise: payment.amount, source: params.source }),
          },
        });
        return { activated: false, requiresReview: true };
      }
    }
    const entitlements = computeOrgEntitlements(payment.planType, newSeatLimit);

    await tx.organization.update({
      where: { id: org.id },
      data: {
        status: org.status === 'SUSPENDED' ? 'SUSPENDED' : 'ACTIVE',
        planType: payment.planType,
        seatLimit: newSeatLimit,
        staffLimit: entitlements.staffLimit,
        storageLimitBytes: BigInt(entitlements.storageLimitBytes),
        aiCreditsLimit: entitlements.aiCreditsLimit,
        updatedAt: new Date(),
      },
    });

    if (isTopUp) {
      if (activeSub) {
        await tx.orgSubscription.update({
          where: { id: activeSub.id },
          data: { seatCount: newSeatLimit, updatedAt: now },
        });
      }
    } else {
      const periodEnd = computePeriodEnd(now, payment.billingCycle);
      const subscriptionRef = payment.razorpayOrderId || `org_payment_${payment.id}`;
      await tx.orgSubscription.upsert({
        where: { razorpaySubscriptionId: subscriptionRef },
        create: {
          organizationId: org.id,
          razorpaySubscriptionId: subscriptionRef,
          razorpayPlanId: `${payment.planType}_${payment.billingCycle}`,
          planType: payment.planType,
          billingCycle: payment.billingCycle,
          seatCount: newSeatLimit,
          status: 'active',
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
        },
        update: {
          status: 'active',
          seatCount: newSeatLimit,
          currentPeriodStart: now,
          currentPeriodEnd: periodEnd,
          updatedAt: now,
        },
      });
    }

    await tx.auditLog.create({
      data: {
        adminId: payment.paidByUserId,
        action: payment.paymentKind === 'SEAT_TOPUP' ? 'ORG_SEATS_ADDED' : 'ORG_PLAN_ACTIVATED',
        targetType: 'ORGANIZATION',
        targetId: org.id,
        details: JSON.stringify({
          planType: payment.planType,
          billingCycle: payment.billingCycle,
          seatCount: payment.seatCount,
          newSeatLimit,
          amountPaise: payment.amount,
          source: params.source,
        }),
      },
    });

    return { activated: true, organizationId: org.id, planType: payment.planType, seatLimit: newSeatLimit };
  });

  if (settled.requiresReview) {
    logger.warn(`[Billing] Captured organization payment ${params.orgPaymentId} needs review`);
  }
  if (settled.activated && settled.organizationId) {
    invalidateOrgDataCache(settled.organizationId);
    void emitCrmEvent(
      {
        event: 'org.payment_captured',
        organizationId: settled.organizationId,
        razorpayPaymentId: params.razorpayPaymentId,
        planType: settled.planType || '',
      },
      `orgpay:${params.razorpayPaymentId || params.orgPaymentId}`,
    );
  }
  return settled;
}

/**
 * Marks ended periods for reporting. Authorization uses the period timestamps directly.
 */
export async function expireLapsedOrgSubscriptions(organizationId: string): Promise<boolean> {
  const now = new Date();
  const expired = await prisma.orgSubscription.updateMany({
    where: { organizationId, status: 'active', currentPeriodEnd: { lte: now } },
    data: { status: 'expired', updatedAt: now },
  });
  if (expired.count > 0) {
    invalidateOrgDataCache(organizationId);
  }
  return expired.count > 0;
}
