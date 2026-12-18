import { Router, Response } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { createRateLimitMiddleware } from '../middleware/rateLimiters';
import {
  emitCrmSupportTicket,
  fetchCrmCustomerTickets,
  replyCrmSupportTicket,
  submitCrmSupportCsat,
} from '../services/crmWebhook';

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

// GET /api/support/tickets — Fetch live ticket statuses and public thread replies from CRM
router.get('/tickets', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const result = await fetchCrmCustomerTickets(req.userId!);
  if (result.skipped) {
    res.json({ ok: true, bridgeConfigured: false, tickets: [] });
    return;
  }
  if (!result.delivered) {
    res.status(502).json({ error: 'Unable to reach RiskRule Support Desk right now.' });
    return;
  }
  res.json({
    ok: true,
    bridgeConfigured: true,
    tickets: Array.isArray(result.body?.tickets) ? result.body.tickets : [],
  });
});

const replySchema = z.object({
  body: z.string().trim().min(2, 'Reply must be at least 2 characters').max(4000),
});

// POST /api/support/tickets/:id/reply — Send a follow-up reply to an open ticket
router.post('/tickets/:id/reply', authenticate, supportTicketLimiter, async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = replySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }
  const result = await replyCrmSupportTicket({
    riskruleUserId: req.userId!,
    ticketId: String(req.params.id),
    body: parsed.data.body,
  });
  if (result.skipped) {
    res.status(503).json({ error: 'Support desk bridge is not configured on the server.' });
    return;
  }
  if (!result.delivered) {
    const errMsg = typeof result.body?.error === 'string' ? result.body.error : 'Unable to send reply right now.';
    res.status(result.status && result.status >= 400 && result.status < 500 ? result.status : 502).json({ error: errMsg });
    return;
  }
  res.json(result.body || { ok: true });
});

const csatSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
});

// POST /api/support/tickets/:id/csat — Submit CSAT rating for a resolved/closed ticket
router.post('/tickets/:id/csat', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  const parsed = csatSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0].message });
    return;
  }
  const result = await submitCrmSupportCsat({
    riskruleUserId: req.userId!,
    ticketId: String(req.params.id),
    rating: parsed.data.rating,
    comment: parsed.data.comment,
  });
  if (result.skipped) {
    res.status(503).json({ error: 'Support desk bridge is not configured on the server.' });
    return;
  }
  if (!result.delivered) {
    const errMsg = typeof result.body?.error === 'string' ? result.body.error : 'Unable to submit rating right now.';
    res.status(result.status && result.status >= 400 && result.status < 500 ? result.status : 502).json({ error: errMsg });
    return;
  }
  res.json(result.body || { ok: true });
});

export default router;
