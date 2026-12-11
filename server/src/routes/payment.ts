import { Router, Request, Response } from 'express';
import { prisma } from '../db';
import { authenticate, authenticateAccountRecovery, AuthRequest } from '../middleware/auth';
import { paymentRateLimiter } from '../middleware/rateLimiters';
import { logger } from '../lib/logger';
import {
  getRazorpay,
  isRazorpayConfigured,
  RAZORPAY_KEY_ID,
  getPlanConfig,
  verifyPaymentSignature,
  verifyWebhookSignature,
  PlanType,
  BillingCycle,
} from '../lib/razorpay';
import {
  settleCapturedPayment,
  expireLapsedSubscriptions,
  settleOrgCapturedPayment,
  expireLapsedOrgSubscriptions,
} from '../services/billing';
import { config } from '../config/env';
import { emitCrmEvent } from '../services/crmWebhook';
import { requireOrgRoles } from '../middleware/orgAccess';
import {
  ORG_PLAN_CONFIG,
  OrgBillingCycle,
  OrgPlanType,
  computeOrgPlanQuote,
  computeProratedSeatTopUp,
  isValidOrgPlanType,
} from '../lib/orgBilling';

const router = Router();
router.use((req, res, next) => (req.path === '/webhook' ? next() : paymentRateLimiter(req, res, next)));

// ─── POST /api/payment/create-order ──────────────────────────────────────────
// Creates a Razorpay Order for a one-time plan payment.
// Uses Orders API (simpler than Subscriptions for getting started).
router.post('/create-order', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    if (!userId) { res.status(401).json({ error: 'Unauthorized' }); return; }

    if (!isRazorpayConfigured()) {
      logger.error('[Payment] create-order called but Razorpay is not configured');
      res.status(503).json({ error: 'Payments are temporarily unavailable' });
      return;
    }

    const { planType, billingCycle } = req.body as { planType?: string; billingCycle?: string };

    if (!planType || !['PRO', 'ELITE'].includes(planType)) {
      res.status(400).json({ error: 'Invalid planType. Must be PRO or ELITE.' });
      return;
    }
    if (!billingCycle || !['monthly', 'annual'].includes(billingCycle)) {
      res.status(400).json({ error: 'Invalid billingCycle. Must be monthly or annual.' });
      return;
    }

    const config = getPlanConfig(planType as PlanType, billingCycle as BillingCycle);
    if (!config) {
      res.status(400).json({ error: 'Invalid plan configuration' });
      return;
    }

    const user = await (prisma as any).user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, fullName: true, plan: true, razorpayCustomerId: true },
    });

    if (!user) { res.status(404).json({ error: 'User not found' }); return; }

    // Prevent double-upgrade
    if (user.plan === planType) {
      res.status(400).json({ error: `You are already on the ${planType} plan.` });
      return;
    }

    // Create a Razorpay Order
    const order = await getRazorpay().orders.create({
      amount: config.amount,
      currency: 'INR',
      receipt: `rr_${userId.slice(0, 8)}_${Date.now()}`,
      notes: {
        userId,
        planType,
        billingCycle,
        userEmail: user.email,
      },
    });

    // Record the payment intent in our DB
    await (prisma as any).payment.create({
      data: {
        userId,
        razorpayOrderId: order.id,
        amount: config.amount,
        currency: 'INR',
        planType,
        billingCycle,
        status: 'created',
      },
    });

    logger.info(`[Payment] Order created: ${order.id} for user ${userId}, plan ${planType} ${billingCycle}`);

    res.json({
      success: true,
      orderId: order.id,
      amount: config.amount,
      currency: 'INR',
      keyId: RAZORPAY_KEY_ID,
      planType,
      billingCycle,
      prefill: {
        name: user.fullName || '',
        email: user.email,
      },
    });
  } catch (err: any) {
    logger.error('[Payment] Create order error:', err);
    res.status(500).json({ error: 'Failed to create payment order' });
  }
});

// ─── POST /api/payment/verify ────────────────────────────────────────────────
// Client-side callback after Razorpay checkout succeeds.
// Verifies signature and activates the user's plan.
router.post('/verify', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    if (!userId) { res.status(401).json({ error: 'Unauthorized' }); return; }

    const {
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    } = req.body as {
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
    };

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      res.status(400).json({ error: 'Missing payment verification parameters' });
      return;
    }

    // Verify signature
    const isValid = verifyPaymentSignature({
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    });

    if (!isValid) {
      logger.warn(`[Payment] Invalid signature for order ${razorpay_order_id}, user ${userId}`);
      res.status(400).json({ error: 'Payment verification failed — invalid signature' });
      return;
    }

    // Find the payment record we created during order creation
    const payment = await (prisma as any).payment.findFirst({
      where: { razorpayOrderId: razorpay_order_id, userId },
    });

    if (!payment) {
      res.status(404).json({ error: 'Payment record not found' });
      return;
    }

    const received = await getRazorpay().payments.fetch(razorpay_payment_id);
    if (received.order_id !== razorpay_order_id || received.amount !== payment.amount || received.currency !== payment.currency) {
      res.status(400).json({ error: 'Payment does not match the order' });
      return;
    }
    if (received.status !== 'captured') {
      res.status(409).json({ error: 'Payment capture is pending. Check your billing status shortly.' });
      return;
    }

    // Atomic: claims this payment exactly once, then activates plan + subscription + commission.
    // Safe against verify/webhook races and replays.
    const result = await settleCapturedPayment({
      paymentId: payment.id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      source: 'verify',
    });

    if (!result.activated) {
      res.json({ success: true, message: 'Payment already verified', plan: payment.planType });
      return;
    }

    logger.info(`[Payment] Verified & activated: user=${userId}, plan=${payment.planType}, payment=${razorpay_payment_id}`);

    res.json({
      success: true,
      message: `Successfully upgraded to ${payment.planType}!`,
      plan: payment.planType,
    });
  } catch (err: any) {
    logger.error('[Payment] Verify error:', err);
    res.status(500).json({ error: 'Payment verification failed' });
  }
});

// ─── POST /api/payment/webhook ───────────────────────────────────────────────
// Razorpay webhook handler — source of truth for payment events.
// No CSRF, no auth — secured ONLY via webhook signature verification (fails closed).
router.post('/webhook', async (req: Request, res: Response): Promise<void> => {
  try {
    // Fail CLOSED: without a configured secret we cannot authenticate Razorpay, so we refuse.
    if (!config.razorpay.webhookSecret) {
      logger.error('[Webhook] RAZORPAY_WEBHOOK_SECRET is not configured — rejecting webhook');
      res.status(503).json({ error: 'Webhook not configured' });
      return;
    }

    // Razorpay signs the RAW bytes; index.ts captures them in req.rawBody for this route.
    const signature = req.headers['x-razorpay-signature'];
    const rawBody = (req as any).rawBody as Buffer | undefined;
    if (typeof signature !== 'string' || !rawBody || !verifyWebhookSignature(rawBody, signature)) {
      logger.warn('[Webhook] Invalid or missing webhook signature');
      res.status(400).json({ error: 'Invalid webhook signature' });
      return;
    }

    const event = req.body?.event;
    const payload = req.body?.payload;

    logger.info(`[Webhook] Received event: ${event}`);

    switch (event) {
      case 'payment.captured': {
        const paymentEntity = payload?.payment?.entity;
        if (!paymentEntity) break;

        const razorpayPaymentId = paymentEntity.id;
        const razorpayOrderId = paymentEntity.order_id;
        if (!razorpayPaymentId || !razorpayOrderId) {
          logger.warn('[Webhook] payment.captured missing payment id or order id');
          break;
        }

        // Never trust payload "notes": resolve user + plan from OUR order record.
        const payment = await (prisma as any).payment.findFirst({ where: { razorpayOrderId } });
        if (payment) {
          // The captured amount/currency must match what we asked Razorpay to charge.
          if (paymentEntity.amount !== payment.amount || (paymentEntity.currency || 'INR') !== payment.currency) {
            logger.error(
              `[Webhook] AMOUNT MISMATCH order=${razorpayOrderId}: expected ${payment.amount} ${payment.currency}, got ${paymentEntity.amount} ${paymentEntity.currency}`,
            );
            break;
          }

          const result = await settleCapturedPayment({
            paymentId: payment.id,
            razorpayPaymentId,
            source: 'webhook',
          });
          logger.info(
            result.activated
              ? `[Webhook] Plan activated via webhook: user=${payment.userId}, plan=${payment.planType}`
              : `[Webhook] Payment ${razorpayPaymentId} already processed — skipping`,
          );
          break;
        }

        const orgPayment = await prisma.orgPayment.findFirst({ where: { razorpayOrderId } });
        if (!orgPayment) {
          logger.warn(`[Webhook] payment.captured for unknown order ${razorpayOrderId} — ignoring`);
          break;
        }

        if (paymentEntity.amount !== orgPayment.amount || (paymentEntity.currency || 'INR') !== orgPayment.currency) {
          logger.error(
            `[Webhook] ORG AMOUNT MISMATCH order=${razorpayOrderId}: expected ${orgPayment.amount} ${orgPayment.currency}, got ${paymentEntity.amount} ${paymentEntity.currency}`,
          );
          break;
        }

        const orgResult = await settleOrgCapturedPayment({
          orgPaymentId: orgPayment.id,
          razorpayPaymentId,
          source: 'webhook',
        });
        logger.info(
          orgResult.requiresReview ? `[Webhook] Org payment ${razorpayPaymentId} recorded for review` : orgResult.activated
            ? `[Webhook] Org plan activated via webhook: org=${orgPayment.organizationId}, seats=${orgResult.seatLimit}`
            : `[Webhook] Org payment ${razorpayPaymentId} already processed — skipping`,
        );
        break;
      }

      case 'payment.failed': {
        const paymentEntity = payload?.payment?.entity;
        if (!paymentEntity) break;

        // Resolve the user from OUR order record, never from payload "notes".
        const failedPayment = paymentEntity.order_id
          ? await (prisma as any).payment.findFirst({ where: { razorpayOrderId: paymentEntity.order_id } })
          : null;
        if (!failedPayment && paymentEntity.order_id) {
          const failedOrgPayment = await prisma.orgPayment.findFirst({
            where: { razorpayOrderId: paymentEntity.order_id },
          });
          if (failedOrgPayment && failedOrgPayment.status !== 'captured') {
            await prisma.orgPayment.updateMany({
              where: { id: failedOrgPayment.id, status: { not: 'captured' } },
              data: { status: 'failed' },
            });
          }
        }
        const userId: string | undefined = failedPayment?.userId;

        // A late "failed" attempt must never overwrite an already captured payment.
        if (userId && failedPayment.status !== 'captured') {
          await (prisma as any).payment.updateMany({
            where: { id: failedPayment.id, status: { not: 'captured' } },
            data: { status: 'failed' },
          });

          // Notify user
          try {
            await (prisma as any).notification.create({
              data: {
                userId,
                title: 'Payment Failed ❌',
                description: 'Your payment could not be processed. Please try again or use a different payment method.',
                category: 'Trading',
                priority: 'Warning',
                isRead: false,
              },
            });
          } catch (notifErr) {
            logger.warn('[Webhook] Failed to send payment failure notification:', notifErr);
          }
        }

        logger.warn(`[Webhook] Payment failed: order=${paymentEntity.order_id}`);
        break;
      }

      case 'order.paid': {
        // Order fully paid — can use as secondary confirmation
        logger.info(`[Webhook] Order paid: ${payload?.order?.entity?.id}`);
        break;
      }

      default:
        logger.info(`[Webhook] Unhandled event: ${event}`);
    }

    // Always respond 200 to Razorpay
    res.status(200).json({ status: 'ok' });
  } catch (err: any) {
    logger.error('[Webhook] Error processing webhook:', err);
    // Non-2xx makes Razorpay retry; settleCapturedPayment is idempotent so retries are safe.
    res.status(500).json({ status: 'error' });
  }
});

// ─── GET /api/payment/status ─────────────────────────────────────────────────
// Get current subscription/payment status for the logged-in user.
router.get('/status', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    if (!userId) { res.status(401).json({ error: 'Unauthorized' }); return; }

    // Enforce billing period expiry before returning status
    await expireLapsedSubscriptions(userId);

    const user = await (prisma as any).user.findUnique({
      where: { id: userId },
      select: { plan: true },
    });

    const activeSubscription = await (prisma as any).subscription.findFirst({
      where: { userId, status: 'active' },
      orderBy: { createdAt: 'desc' },
    });

    const recentPayments = await (prisma as any).payment.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 10,
      select: {
        id: true,
        amount: true,
        currency: true,
        planType: true,
        billingCycle: true,
        status: true,
        createdAt: true,
      },
    });

    res.json({
      plan: user?.plan || 'FREE',
      subscription: activeSubscription ? {
        id: activeSubscription.id,
        planType: activeSubscription.planType,
        billingCycle: activeSubscription.billingCycle,
        status: activeSubscription.status,
        currentPeriodStart: activeSubscription.currentPeriodStart,
        currentPeriodEnd: activeSubscription.currentPeriodEnd,
        cancelledAt: activeSubscription.cancelledAt,
      } : null,
      payments: recentPayments.map((p: any) => ({
        ...p,
        amount: p.amount / 100, // Convert paise to rupees for display
      })),
    });
  } catch (err: any) {
    logger.error('[Payment] Status fetch error:', err);
    res.status(500).json({ error: 'Failed to fetch payment status' });
  }
});

// ─── POST /api/payment/cancel ────────────────────────────────────────────────
// Cancel active subscription (sets plan back to FREE at period end).
router.post('/cancel', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const userId = req.userId;
    if (!userId) { res.status(401).json({ error: 'Unauthorized' }); return; }

    const activeSubscription = await (prisma as any).subscription.findFirst({
      where: { userId, status: 'active' },
      orderBy: { createdAt: 'desc' },
    });

    if (!activeSubscription) {
      res.status(404).json({ error: 'No active subscription found' });
      return;
    }

    // Cancel the subscription
    await (prisma as any).subscription.update({
      where: { id: activeSubscription.id },
      data: {
        status: 'cancelled',
        cancelledAt: new Date(),
      },
    });

    // Downgrade user plan immediately (or keep until period end — your choice)
    // For now, downgrade immediately
    await (prisma as any).user.update({
      where: { id: userId },
      data: { plan: 'FREE' },
    });

    // Send notification
    try {
      await (prisma as any).notification.create({
        data: {
          userId,
          title: 'Subscription Cancelled',
          description: 'Your subscription has been cancelled. You have been moved to the Free plan.',
          category: 'Trading',
          priority: 'Information',
          isRead: false,
        },
      });
    } catch (notifErr) {
      logger.warn('[Payment] Failed to send cancellation notification:', notifErr);
    }

    logger.info(`[Payment] Subscription cancelled: user=${userId}`);
    void emitCrmEvent({ event: 'subscription.cancelled', userId });

    res.json({ success: true, message: 'Subscription cancelled successfully', plan: 'FREE' });
  } catch (err: any) {
    logger.error('[Payment] Cancel error:', err);
    res.status(500).json({ error: 'Failed to cancel subscription' });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// Organization Seat-Based Billing Routes
// ═══════════════════════════════════════════════════════════════════════════════

// GET /api/payment/org/plans — Server-authoritative org plan catalog
router.get('/org/plans', (_req: Request, res: Response): void => {
  res.json({ plans: ORG_PLAN_CONFIG, currency: 'INR' });
});

// POST /api/payment/org/create-order — Purchase or renew an org seat pack (ORG_OWNER only)
router.post('/org/create-order', authenticateAccountRecovery, requireOrgRoles(['ORG_OWNER']), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!isRazorpayConfigured()) {
      res.status(503).json({ error: 'Payments are temporarily unavailable' });
      return;
    }

    const { planType, billingCycle, seatCount } = req.body as {
      planType?: string;
      billingCycle?: string;
      seatCount?: number;
    };

    if (!planType || !isValidOrgPlanType(planType)) {
      res.status(400).json({ error: 'Invalid organization planType.' });
      return;
    }
    if (!billingCycle || !['monthly', 'annual'].includes(billingCycle)) {
      res.status(400).json({ error: 'Invalid billingCycle. Must be monthly or annual.' });
      return;
    }

    let quote;
    try {
      quote = computeOrgPlanQuote(planType, billingCycle as OrgBillingCycle, Number(seatCount));
    } catch (e: any) {
      res.status(400).json({ error: e.message });
      return;
    }

    const org = await prisma.organization.findUnique({
      where: { id: req.orgId! },
      select: { id: true, name: true, orgCode: true },
    });
    const owner = await prisma.user.findUnique({
      where: { id: req.userId! },
      select: { email: true, fullName: true },
    });
    if (!org || !owner) {
      res.status(404).json({ error: 'Organization or owner not found' });
      return;
    }

    const order = await getRazorpay().orders.create({
      amount: quote.amountPaise,
      currency: 'INR',
      receipt: `rr_org_${org.id.slice(0, 8)}_${Date.now()}`,
      notes: {
        organizationId: org.id,
        orgCode: org.orgCode,
        paymentKind: 'PLAN',
      },
    });

    await prisma.orgPayment.create({
      data: {
        organizationId: org.id,
        paidByUserId: req.userId!,
        razorpayOrderId: order.id,
        amount: quote.amountPaise,
        currency: 'INR',
        planType: quote.planType,
        billingCycle: quote.billingCycle,
        seatCount: quote.seatCount,
        paymentKind: 'PLAN',
        status: 'created',
      },
    });

    res.json({
      success: true,
      orderId: order.id,
      amount: quote.amountPaise,
      currency: 'INR',
      keyId: RAZORPAY_KEY_ID,
      quote,
      prefill: {
        name: owner.fullName || org.name,
        email: owner.email,
      },
    });
  } catch (err: any) {
    logger.error('[Payment] Org create-order error:', err);
    res.status(500).json({ error: 'Failed to create organization payment order' });
  }
});

// POST /api/payment/org/add-seats — Prorated mid-cycle student seat top-up (ORG_OWNER only)
router.post('/org/add-seats', authenticate, requireOrgRoles(['ORG_OWNER']), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!isRazorpayConfigured()) {
      res.status(503).json({ error: 'Payments are temporarily unavailable' });
      return;
    }

    const additionalSeats = Number(req.body?.additionalSeats);
    const [org, activeSub, owner] = await Promise.all([
      prisma.organization.findUnique({ where: { id: req.orgId! } }),
      prisma.orgSubscription.findFirst({
        where: { organizationId: req.orgId!, status: 'active' },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.user.findUnique({
        where: { id: req.userId! },
        select: { email: true, fullName: true },
      }),
    ]);

    if (!org || org.status !== 'ACTIVE' || !activeSub || activeSub.planType !== org.planType ||
      !activeSub.currentPeriodStart || !activeSub.currentPeriodEnd) {
      res.status(400).json({ error: 'An active paid organization subscription is required before adding prorated seats.' });
      return;
    }
    if (!isValidOrgPlanType(org.planType)) {
      res.status(400).json({ error: 'Current organization plan does not support seat top-ups.' });
      return;
    }

    let topUp;
    try {
      topUp = computeProratedSeatTopUp({
        planType: org.planType as OrgPlanType,
        billingCycle: activeSub.billingCycle as OrgBillingCycle,
        currentSeats: org.seatLimit,
        additionalSeats,
        currentPeriodStart: activeSub.currentPeriodStart,
        currentPeriodEnd: activeSub.currentPeriodEnd,
      });
    } catch (e: any) {
      res.status(400).json({ error: e.message });
      return;
    }

    const order = await getRazorpay().orders.create({
      amount: topUp.amountPaise,
      currency: 'INR',
      receipt: `rr_seat_${org.id.slice(0, 8)}_${Date.now()}`,
      notes: {
        organizationId: org.id,
        paymentKind: 'SEAT_TOPUP',
      },
    });

    await prisma.orgPayment.create({
      data: {
        organizationId: org.id,
        paidByUserId: req.userId!,
        razorpayOrderId: order.id,
        amount: topUp.amountPaise,
        currency: 'INR',
        planType: org.planType,
        billingCycle: activeSub.billingCycle,
        seatCount: topUp.additionalSeats,
        paymentKind: 'SEAT_TOPUP',
        quotedSubscriptionId: activeSub.id,
        quotedPeriodEnd: activeSub.currentPeriodEnd,
        status: 'created',
      },
    });

    res.json({
      success: true,
      orderId: order.id,
      amount: topUp.amountPaise,
      currency: 'INR',
      keyId: RAZORPAY_KEY_ID,
      topUp,
      prefill: {
        name: owner?.fullName || org.name,
        email: owner?.email || '',
      },
    });
  } catch (err: any) {
    logger.error('[Payment] Org add-seats error:', err);
    res.status(500).json({ error: 'Failed to create seat top-up order' });
  }
});

// POST /api/payment/org/verify — Verify Razorpay order signature & settle org seats
router.post('/org/verify', authenticateAccountRecovery, requireOrgRoles(['ORG_OWNER']), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body as {
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
    };

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      res.status(400).json({ error: 'Missing payment verification parameters' });
      return;
    }

    const isValid = verifyPaymentSignature({
      razorpay_order_id,
      razorpay_payment_id,
      razorpay_signature,
    });
    if (!isValid) {
      res.status(400).json({ error: 'Payment verification failed — invalid signature' });
      return;
    }

    const orgPayment = await prisma.orgPayment.findFirst({
      where: { razorpayOrderId: razorpay_order_id, organizationId: req.orgId! },
    });
    if (!orgPayment) {
      res.status(404).json({ error: 'Organization payment record not found' });
      return;
    }

    const received = await getRazorpay().payments.fetch(razorpay_payment_id);
    if (received.order_id !== razorpay_order_id || received.amount !== orgPayment.amount || received.currency !== orgPayment.currency) {
      res.status(400).json({ error: 'Payment does not match the organization order' });
      return;
    }
    if (received.status !== 'captured') {
      res.status(409).json({ error: 'Payment capture is pending. Check your billing status shortly.' });
      return;
    }

    const result = await settleOrgCapturedPayment({
      orgPaymentId: orgPayment.id,
      razorpayPaymentId: razorpay_payment_id,
      razorpaySignature: razorpay_signature,
      source: 'verify',
    });

    res.json({
      success: true,
      activated: result.activated,
      requiresReview: result.requiresReview ?? false,
      planType: orgPayment.planType,
      seatLimit: result.seatLimit,
    });
  } catch (err: any) {
    logger.error('[Payment] Org verify error:', err);
    res.status(500).json({ error: 'Organization payment verification failed' });
  }
});

// GET /api/payment/org/status — Fetch current org plan, active seats, R2 quota, and invoices
router.get('/org/status', authenticateAccountRecovery, requireOrgRoles(['ORG_OWNER', 'ORG_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    await expireLapsedOrgSubscriptions(req.orgId!);

    const [org, activeSub, activeStudentSeats, activeStaffSeats, payments] = await Promise.all([
      prisma.organization.findUnique({
        where: { id: req.orgId! },
        select: {
          status: true,
          planType: true,
          seatLimit: true,
          staffLimit: true,
          storageLimitBytes: true,
          storageUsedBytes: true,
          aiCreditsLimit: true,
          aiCreditsUsed: true,
          trialEndsAt: true,
        },
      }),
      prisma.orgSubscription.findFirst({
        where: { organizationId: req.orgId!, status: 'active' },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.organizationMember.count({
        where: { organizationId: req.orgId!, role: 'STUDENT', status: 'ACTIVE' },
      }),
      prisma.organizationMember.count({
        where: {
          organizationId: req.orgId!,
          role: { in: ['ORG_OWNER', 'ORG_ADMIN', 'TEACHER', 'STAFF'] },
          status: 'ACTIVE',
        },
      }),
      // Read optional review metadata on both sides of the seat top-up migration.
      prisma.$queryRaw<Array<{
        id: string; amount: number; currency: string; planType: string; billingCycle: string;
        seatCount: number; paymentKind: string; status: string; reviewReason: string | null; createdAt: Date;
      }>>`
        SELECT id, amount, currency, plan_type AS "planType", billing_cycle AS "billingCycle",
          seat_count AS "seatCount", payment_kind AS "paymentKind", status, created_at AS "createdAt",
          to_jsonb(p)->>'review_reason' AS "reviewReason"
        FROM org_payments p WHERE organization_id = ${req.orgId!}::uuid
        ORDER BY created_at DESC, id DESC LIMIT 20`,
    ]);

    res.json({
      organization: org
        ? {
            ...org,
            status: req.orgStatus ?? org.status,
            storageLimitBytes: org.storageLimitBytes.toString(),
            storageUsedBytes: org.storageUsedBytes.toString(),
          }
        : null,
      seats: {
        activeStudents: activeStudentSeats,
        studentSeatLimit: org?.seatLimit ?? 0,
        activeStaff: activeStaffSeats,
        staffSeatLimit: org?.staffLimit ?? 0,
      },
      subscription: activeSub,
      payments: payments.map((p) => ({ ...p, amount: p.amount / 100 })),
    });
  } catch (err: any) {
    logger.error('[Payment] Org status error:', err);
    res.status(500).json({ error: 'Failed to fetch organization billing status' });
  }
});

export default router;
