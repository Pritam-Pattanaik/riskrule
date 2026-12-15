import { Router, Response } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { createRateLimitMiddleware } from '../middleware/rateLimiters';
import { emitCrmSupportTicket } from '../services/crmWebhook';

const router = Router();

const supportTicketLimiter = createRateLimitMiddleware({
  prefix: 'support-ticket',
  maxRequests: 10,
  windowMs: 15 * 60_000,
  scope: 'userOrIp',
  message: 'Too many support requests submitted. Please wait a few minutes before sending another.',
});

const supportTicketSchema = z.object({
  subject: z.string().trim().min(3, 'Subject must be at least 3 characters').max(160),
  category: z
    .enum([
      'Broker Synchronization',
      'Billing & Subscriptions',
      'Order & Trade Import',
      'Risk Rules & Alerts',
      'Lunar AI & Flow',
      'Account & Login',
      'General Support',
    ])
    .optional(),
  priority: z.enum(['Low', 'Medium', 'High', 'Urgent']).optional(),
  broker: z.string().trim().max(80).optional(),
  description: z.string().trim().min(10, 'Please describe your issue in at least 10 characters').max(3000),
});

// POST /api/support — Submit an authenticated in-app support ticket directly to RiskRule CRM
router.post('/', authenticate, supportTicketLimiter, async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = supportTicketSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }

  const user = await prisma.user.findUnique({
    where: { id: req.userId! },
    select: { id: true, email: true, fullName: true, phoneNumber: true, isSyntheticEmail: true },
  });
  if (!user) {
    res.status(404).json({ error: 'User account not found' });
    return;
  }

  const category = parsed.data.category || 'General Support';
  const priority = parsed.data.priority || 'Medium';
  const eventId = `support:${user.id}:${crypto.randomUUID()}`;
  const result = await emitCrmSupportTicket(
    {
      riskruleUserId: user.id,
      customerName: user.fullName || (user.isSyntheticEmail ? 'RiskRule Student' : user.email),
      customerEmail: user.isSyntheticEmail ? '' : user.email,
      customerPhone: user.phoneNumber || '',
      subject: parsed.data.subject,
      category,
      priority,
      channel: 'In-App Support',
      broker: parsed.data.broker || '',
      description: parsed.data.description,
    },
    eventId,
  );

  if (result.skipped) {
    res.status(503).json({ error: 'Support desk bridge is not configured on the server.' });
    return;
  }
  if (!result.delivered) {
    res.status(502).json({ error: 'Unable to reach RiskRule Support Desk right now. Please try again shortly.' });
    return;
  }

  res.status(201).json({
    ok: true,
    ticketId: result.body?.id || null,
    code: result.body?.code || null,
    category,
    priority,
    createdAt: new Date().toISOString(),
  });
});

export default router;
