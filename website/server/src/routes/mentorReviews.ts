import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { requireOrgContext, requireOrgRoles } from '../middleware/orgAccess';
import { canViewStudentRecord } from '../lib/orgScope';
import { createNotification } from '../services/notificationService';

const router = Router();

const createReviewSchema = z.object({
  tradeId: z.string().uuid(),
  grade: z.enum(['A', 'B', 'C', 'D', 'F']).optional().nullable(),
  feedback: z.string().trim().min(2, 'Mentor feedback is required').max(4000),
  confirmedMistakes: z.array(z.string().trim().min(1).max(80)).optional(),
  attachmentR2Key: z.string().optional().nullable(),
});

// POST /api/mentor-reviews — Create a teacher/mentor review on a student's trade
router.post(
  '/',
  authenticate,
  requireOrgRoles(['ORG_OWNER', 'ORG_ADMIN', 'TEACHER']),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const parsed = createReviewSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0].message });
        return;
      }

      const trade = await prisma.trade.findFirst({
        where: { id: parsed.data.tradeId, organizationId: req.orgId! },
        select: { id: true, userId: true, symbol: true },
      });
      if (!trade) {
        res.status(404).json({ error: 'Trade not found' });
        return;
      }

      const studentMember = await prisma.organizationMember.findUnique({
        where: {
          unique_org_user: {
            organizationId: req.orgId!,
            userId: trade.userId,
          },
        },
        select: {
          userId: true,
          studentBatches: { select: { batchId: true } },
        },
      });
      if (!studentMember) {
        res.status(404).json({ error: 'Student does not belong to this organization' });
        return;
      }

      const allowed = canViewStudentRecord(
        {
          userId: req.userId!,
          orgRole: req.orgRole!,
          assignedBatchIds: req.assignedBatchIds ?? [],
        },
        {
          studentUserId: studentMember.userId,
          studentBatchIds: studentMember.studentBatches.map((b) => b.batchId),
        },
      );
      if (!allowed) {
        res.status(403).json({ error: 'Forbidden: Student is outside your assigned batches' });
        return;
      }

      const review = await prisma.mentorReview.create({
        data: {
          organizationId: req.orgId!,
          tradeId: trade.id,
          studentId: trade.userId,
          teacherId: req.userId!,
          grade: parsed.data.grade || null,
          feedback: parsed.data.feedback,
          confirmedMistakes: parsed.data.confirmedMistakes ?? [],
          attachmentR2Key: parsed.data.attachmentR2Key || null,
        },
        include: {
          teacher: { select: { id: true, fullName: true } },
        },
      });

      const notification = await createNotification({
        userId: trade.userId,
        title: `Mentor Feedback on ${trade.symbol}`,
        description: parsed.data.grade
          ? `Your coach graded your execution ${parsed.data.grade}.`
          : 'Your coach left new feedback on your trade.',
        category: 'Trading',
        priority: 'Information',
        actionLabel: 'Read Feedback',
        actionUrl: `/app/institute?trade=${trade.id}`,
      });

      res.status(201).json({ review, notified: Boolean(notification) });
    } catch {
      res.status(500).json({ error: 'Failed to save mentor review' });
    }
  },
);

// GET /api/mentor-reviews/trade/:tradeId — Read reviews for a trade (student or authorized mentor)
router.get(
  '/trade/:tradeId',
  authenticate,
  requireOrgContext,
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const tradeId = z.string().uuid().safeParse(req.params.tradeId);
      if (!tradeId.success) {
        res.status(400).json({ error: 'Invalid trade ID' });
        return;
      }
      const trade = await prisma.trade.findFirst({
        where: { id: tradeId.data, organizationId: req.orgId! },
        select: { id: true, userId: true, symbol: true, date: true },
      });
      if (!trade) {
        res.status(404).json({ error: 'Trade not found' });
        return;
      }

      const studentMember = await prisma.organizationMember.findUnique({
        where: {
          unique_org_user: {
            organizationId: req.orgId!,
            userId: trade.userId,
          },
        },
        select: {
          userId: true,
          studentBatches: { select: { batchId: true } },
        },
      });
      if (!studentMember) {
        res.status(404).json({ error: 'Student does not belong to this organization' });
        return;
      }

      const allowed = canViewStudentRecord(
        {
          userId: req.userId!,
          orgRole: req.orgRole!,
          assignedBatchIds: req.assignedBatchIds ?? [],
        },
        {
          studentUserId: studentMember.userId,
          studentBatchIds: studentMember.studentBatches.map((b) => b.batchId),
        },
      );
      if (!allowed) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }

      const reviews = await prisma.mentorReview.findMany({
        where: { organizationId: req.orgId!, tradeId: trade.id },
        orderBy: { createdAt: 'desc' },
        include: { teacher: { select: { id: true, fullName: true } } },
      });

      res.json({ trade: { id: trade.id, symbol: trade.symbol, date: trade.date }, reviews });
    } catch {
      res.status(500).json({ error: 'Failed to load mentor reviews' });
    }
  },
);

export default router;
