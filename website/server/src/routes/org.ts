import { Router, Response } from 'express';
import { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { requireOrgContext, requireOrgRoles, requireStudentReadScope } from '../middleware/orgAccess';
import { sanitizeBrokerConnection } from '../lib/crypto';
import { isDisposableEmail } from '../lib/disposableEmail';
import { validatePhone } from '../lib/phoneValidation';
import { evaluateDailyCompliance, getIndiaTradingDayRange, rankRedFlagStudents, RedFlagCandidate } from '../lib/orgCompliance';
import { maskTradePnlForRole } from '../lib/orgScope';
import {
  ProvisionError,
  bulkProvisionOrgStudents,
  provisionOrgMember,
  resetOrgMemberPassword,
  updateOrgMemberStatus,
} from '../services/orgProvisioning';
import { resolveEffectiveRulesForUser } from '../services/orgRuleService';
import { orgLiteCache, invalidateOrgDataCache } from '../lib/runtimeCache';

function teacherBatchCacheScope(req: AuthRequest): string {
  return req.orgRole === 'TEACHER' ? (req.assignedBatchIds ?? []).slice().sort().join(',') || 'none' : 'all';
}

const router = Router();

function studentBatchScope(req: AuthRequest): Prisma.BatchStudentWhereInput {
  return req.orgRole === 'TEACHER' ? { batchId: { in: req.assignedBatchIds ?? [] } } : {};
}

function countRuleBreaches(reasons: unknown): number {
  if (!Array.isArray(reasons)) return 0;
  return reasons.filter((r) => typeof r === 'string' && /breach|exceed|violat|limit/i.test(r)).length;
}

// GET /api/org/overview — Org Command Center (KPIs + Red Flag Radar)
router.get(
  '/overview',
  authenticate,
  requireOrgRoles(['ORG_OWNER', 'ORG_ADMIN', 'TEACHER', 'STAFF']),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const orgId = req.orgId!;
      const isTeacher = req.orgRole === 'TEACHER';
      const batchFilter = studentBatchScope(req);
      const cacheKey = `${orgId}:overview:${req.orgRole}:${teacherBatchCacheScope(req)}:${req.orgStatus ?? ''}`;
      const cached = orgLiteCache.get(cacheKey);
      if (cached) {
        res.json(cached);
        return;
      }

      const [org, studentMembers, activeStaffCount, batchCount] = await Promise.all([
        prisma.organization.findUnique({
          where: { id: orgId },
          select: {
            id: true,
            name: true,
            orgCode: true,
            status: true,
            planType: true,
            seatLimit: true,
            staffLimit: true,
            storageLimitBytes: true,
            storageUsedBytes: true,
            aiCreditsLimit: true,
            aiCreditsUsed: true,
            staffHidePnl: true,
            leaderboardEnabled: true,
          },
        }),
        prisma.organizationMember.findMany({
          where: {
            organizationId: orgId,
            role: 'STUDENT',
            status: 'ACTIVE',
            ...(isTeacher ? { studentBatches: { some: batchFilter } } : {}),
          },
          select: {
            userId: true,
            orgLoginId: true,
            joinedAt: true,
            user: {
              select: {
                fullName: true,
                _count: { select: { coachMemories: { where: { severity: 'critical' } } } },
                brokerConnections: {
                  where: { isActive: true, lastSyncedAt: { not: null } },
                  orderBy: { lastSyncedAt: 'desc' },
                  take: 1,
                  select: { lastSyncedAt: true },
                },
              },
            },
            studentBatches: {
              where: batchFilter,
              select: { batch: { select: { name: true } } },
            },
          },
        }),
        prisma.organizationMember.count({
          where: {
            organizationId: orgId,
            role: { in: ['ORG_OWNER', 'ORG_ADMIN', 'TEACHER', 'STAFF'] },
            status: 'ACTIVE',
          },
        }),
        prisma.batch.count({
          where: {
            organizationId: orgId,
            isActive: true,
            ...(isTeacher ? { id: { in: req.assignedBatchIds ?? [] } } : {}),
          },
        }),
      ]);

      if (!org) {
        res.status(404).json({ error: 'Organization not found.' });
        return;
      }

      const studentIds = studentMembers.map((m) => m.userId);
      const { start, end } = getIndiaTradingDayRange();

      const [todayTrades, recentScores] =
        studentIds.length > 0
          ? await Promise.all([
              prisma.trade.findMany({
                where: { organizationId: orgId, userId: { in: studentIds }, date: { gte: start, lte: end } },
                select: { userId: true, disciplineReasons: true },
              }),
              prisma.trade.groupBy({
                by: ['userId'],
                where: { organizationId: orgId, userId: { in: studentIds } },
                _avg: { disciplineScore: true },
                _max: { date: true },
              }),
            ])
          : [[], []];

      const scoreMap = new Map(recentScores.map((r) => [r.userId, r]));
      const nowMs = Date.now();
      let breachesTodayTotal = 0;
      const breachesTodayByUser = new Map<string, number>();
      for (const trade of todayTrades) {
        const breaches = countRuleBreaches(trade.disciplineReasons);
        breachesTodayByUser.set(trade.userId, (breachesTodayByUser.get(trade.userId) ?? 0) + breaches);
        breachesTodayTotal += breaches;
      }

      const candidates: RedFlagCandidate[] = studentMembers.map((m) => {
        const agg = scoreMap.get(m.userId);
        const lastDate = Math.max(
          m.joinedAt.getTime(),
          agg?._max.date?.getTime() ?? 0,
          m.user.brokerConnections[0]?.lastSyncedAt?.getTime() ?? 0,
        );
        const daysInactive = Math.max(0, Math.floor((nowMs - lastDate) / (24 * 60 * 60 * 1000)));
        const score = agg?._avg.disciplineScore;

        return {
          studentUserId: m.userId,
          orgLoginId: m.orgLoginId,
          fullName: m.user.fullName,
          batchNames: m.studentBatches.map((b) => b.batch.name),
          ruleBreachesToday: breachesTodayByUser.get(m.userId) ?? 0,
          criticalCoachPatterns: m.user._count.coachMemories,
          daysSinceLastSyncOrTrade: daysInactive,
          avgDisciplineScore: score == null ? null : Math.round(score),
        };
      });

      const redFlagRadar = rankRedFlagStudents(candidates).slice(0, 20);
      const scored = candidates.filter((c) => c.avgDisciplineScore !== null);
      const avgDisciplineScore =
        scored.length > 0
          ? Math.round(scored.reduce((s, c) => s + (c.avgDisciplineScore ?? 0), 0) / scored.length)
          : null;

      const payload = {
        organization: {
          ...org,
          status: req.orgStatus ?? org.status,
          storageLimitBytes: org.storageLimitBytes.toString(),
          storageUsedBytes: org.storageUsedBytes.toString(),
        },
        kpis: {
          activeStudents: studentMembers.length,
          seatLimit: org.seatLimit,
          activeStaff: activeStaffCount,
          staffLimit: org.staffLimit,
          activeBatches: batchCount,
          activeTradersToday: breachesTodayByUser.size,
          breachesToday: breachesTodayTotal,
          avgDisciplineScore,
        },
        redFlagRadar,
      };
      orgLiteCache.set(cacheKey, payload);
      res.json(payload);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to load organization overview' });
    }
  },
);

// GET /api/org/students — Student list with 5-step daily compliance & broker sync status
router.get(
  '/students',
  authenticate,
  requireOrgRoles(['ORG_OWNER', 'ORG_ADMIN', 'TEACHER', 'STAFF']),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const orgId = req.orgId!;
      const isTeacher = req.orgRole === 'TEACHER';
      const filter = z.uuid().optional().safeParse(req.query.batchId);
      if (!filter.success) {
        res.status(400).json({ error: 'Invalid batch ID.' });
        return;
      }
      const batchId = filter.data;

      if (isTeacher && batchId && !(req.assignedBatchIds ?? []).includes(batchId)) {
        res.status(403).json({ error: 'Forbidden: batch is outside your assignment' });
        return;
      }

      const studentsCacheKey = `${orgId}:students:${req.orgRole}:${batchId ?? 'all'}:${teacherBatchCacheScope(req)}`;
      const cachedStudents = orgLiteCache.get(studentsCacheKey);
      if (cachedStudents) {
        res.json(cachedStudents);
        return;
      }

      const members = await prisma.organizationMember.findMany({
        where: {
          organizationId: orgId,
          role: 'STUDENT',
          ...(batchId
            ? { studentBatches: { some: { batchId } } }
            : isTeacher
              ? { studentBatches: { some: studentBatchScope(req) } }
              : {}),
        },
        orderBy: { joinedAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              isSyntheticEmail: true,
              mustChangePassword: true,
              brokerConnections: {
                select: {
                  id: true,
                  broker: true,
                  clientId: true,
                  isActive: true,
                  lastSyncedAt: true,
                  createdAt: true,
                },
              },
            },
          },
          studentBatches: { where: studentBatchScope(req), select: { batch: { select: { id: true, name: true } } } },
        },
      });

      const userIds = members.map((m) => m.userId);
      const { start, end } = getIndiaTradingDayRange();

      const [todayTrades, todayJournals] =
        userIds.length > 0
          ? await Promise.all([
              prisma.trade.findMany({
                where: { organizationId: orgId, userId: { in: userIds }, date: { gte: start, lte: end } },
                select: {
                  userId: true, disciplineScore: true, disciplineReasons: true, decisionNotes: true, mistakes: true,
                  _count: { select: { screenshots: true } },
                },
              }),
              prisma.journalEntry.findMany({
                where: { userId: { in: userIds }, date: { gte: start, lte: end } },
                orderBy: { date: 'desc' },
                select: {
                  userId: true, marketBias: true, keyLevels: true, watchlist: true,
                  reflection: true, whatWentWell: true, whatToImprove: true,
                },
              }),
            ])
          : [[], []];

      const tradesByUser = new Map<string, typeof todayTrades>();
      for (const trade of todayTrades) {
        const trades = tradesByUser.get(trade.userId);
        if (trades) trades.push(trade);
        else tradesByUser.set(trade.userId, [trade]);
      }
      const journalsByUser = new Map<string, typeof todayJournals[number]>();
      for (const journal of todayJournals) {
        if (!journalsByUser.has(journal.userId)) journalsByUser.set(journal.userId, journal);
      }
      const students = members.map((m) => {
        const uTrades = tradesByUser.get(m.userId) ?? [];
        const uJournal = journalsByUser.get(m.userId);
        const syncedToday = m.user.brokerConnections.some(
          (b) => b.lastSyncedAt && b.lastSyncedAt >= start && b.lastSyncedAt <= end,
        );

        const compliance = evaluateDailyCompliance({
          hasPreMarketPlan: Boolean(uJournal && (uJournal.marketBias || uJournal.keyLevels || uJournal.watchlist)),
          hasBrokerSyncedToday: syncedToday,
          hasActiveBrokerConnection: m.user.brokerConnections.some((b) => b.isActive),
          hasPostMarketReflection: Boolean(
            uJournal && (uJournal.reflection || uJournal.whatWentWell || uJournal.whatToImprove),
          ),
          trades: uTrades.map((t) => ({
            disciplineScore: t.disciplineScore,
            ruleBreachCount: countRuleBreaches(t.disciplineReasons),
            hasScreenshot: t._count.screenshots > 0,
            hasNotesOrMistakes: Boolean(t.decisionNotes || t.mistakes.length > 0),
          })),
        });

        return {
          memberId: m.id,
          userId: m.userId,
          orgLoginId: m.orgLoginId,
          fullName: m.user.fullName,
          email: m.user.isSyntheticEmail ? null : m.user.email,
          status: m.status,
          mustChangePassword: m.user.mustChangePassword,
          joinedAt: m.joinedAt,
          batches: m.studentBatches.map((sb) => sb.batch),
          brokers: m.user.brokerConnections.map((b) => sanitizeBrokerConnection(b)),
          todayCompliance: compliance,
          tradesTodayCount: uTrades.length,
        };
      });

      const payload = { students };
      orgLiteCache.set(studentsCacheKey, payload);
      res.json(payload);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to load organization students' });
    }
  },
);

const optionalOrgPhoneSchema = z
  .string()
  .optional()
  .nullable()
  .superRefine((val, ctx) => {
    if (!val || !val.trim()) return;
    const err = validatePhone(val);
    if (err) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: err });
    }
  });

const createStudentSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  orgLoginId: z.string().trim().min(2).max(40),
  email: z.string().email().refine((val) => !isDisposableEmail(val), {
    message: 'Temporary or disposable email addresses are not permitted.',
  }).optional().nullable(),
  phoneNumber: optionalOrgPhoneSchema,
  password: z.string().optional(),
  batchIds: z.array(z.string().uuid()).optional(),
});

// POST /api/org/students — Create a single student ID & password
router.post(
  '/students',
  authenticate,
  requireOrgRoles(['ORG_OWNER', 'ORG_ADMIN']),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const parsed = createStudentSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0].message });
        return;
      }

      const credential = await provisionOrgMember({
        orgId: req.orgId!,
        actorUserId: req.userId!,
        role: 'STUDENT',
        ...parsed.data,
      });

      invalidateOrgDataCache(req.orgId!);
      res.status(201).json({ credential });
    } catch (err: any) {
      if (err instanceof ProvisionError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'Failed to create student account' });
    }
  },
);

const bulkStudentsSchema = z.object({
  batchId: z.string().uuid().optional().nullable(),
  students: z
    .array(
      z.object({
        fullName: z.string().trim().min(2).max(80),
        orgLoginId: z.string().trim().min(2).max(40),
        email: z.string().email().refine((val) => !isDisposableEmail(val), {
          message: 'Temporary or disposable email addresses are not permitted.',
        }).optional().nullable(),
        phoneNumber: optionalOrgPhoneSchema,
      }),
    )
    .min(1)
    .max(100),
});

// POST /api/org/students/bulk — Bulk provision up to 100 student IDs atomically
router.post(
  '/students/bulk',
  authenticate,
  requireOrgRoles(['ORG_OWNER', 'ORG_ADMIN']),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const parsed = bulkStudentsSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0].message });
        return;
      }

      const credentials = await bulkProvisionOrgStudents({
        orgId: req.orgId!,
        actorUserId: req.userId!,
        ...parsed.data,
      });

      invalidateOrgDataCache(req.orgId!);
      res.status(201).json({ count: credentials.length, credentials });
    } catch (err: any) {
      if (err instanceof ProvisionError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'Bulk student provisioning failed' });
    }
  },
);

// GET /api/org/students/:studentId — Full student coaching deep-dive (batch & PnL-privacy scoped)
router.get(
  '/students/:studentId',
  authenticate,
  requireOrgContext,
  requireStudentReadScope('studentId'),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const studentId = String(req.params.studentId);
      const orgId = req.orgId!;
      const { start, end } = getIndiaTradingDayRange();

      const [member, trades, journals, coachMemories, effectiveRules] = await Promise.all([
        prisma.organizationMember.findUnique({
          where: { unique_org_user: { organizationId: orgId, userId: studentId } },
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                email: true,
                isSyntheticEmail: true,
                mustChangePassword: true,
                brokerConnections: {
                  select: {
                    id: true,
                    broker: true,
                    accountAlias: true,
                    clientId: true,
                    isActive: true,
                    lastSyncedAt: true,
                    createdAt: true,
                  },
                },
              },
            },
            studentBatches: { include: { batch: { select: { id: true, name: true } } } },
          },
        }),
        prisma.trade.findMany({
          where: { organizationId: orgId, userId: studentId },
          orderBy: { date: 'desc' },
          take: 50,
          include: {
            screenshots: true,
            mentorReviews: {
              where: { organizationId: orgId },
              include: { teacher: { select: { id: true, fullName: true } } },
              orderBy: { createdAt: 'desc' },
            },
          },
        }),
        prisma.journalEntry.findMany({
          where: { userId: studentId },
          orderBy: { date: 'desc' },
          take: 14,
        }),
        prisma.coachMemory.findMany({
          where: { userId: studentId },
          orderBy: { updatedAt: 'desc' },
          take: 20,
        }),
        resolveEffectiveRulesForUser(studentId, orgId),
      ]);

      if (!member) {
        res.status(404).json({ error: 'Student not found' });
        return;
      }

      const todayTrades = trades.filter((t) => t.date >= start && t.date <= end);
      const todayJournal = journals.find((j) => j.date >= start && j.date <= end);
      const syncedToday = member.user.brokerConnections.some(
        (b) => b.lastSyncedAt && b.lastSyncedAt >= start && b.lastSyncedAt <= end,
      );

      const todayCompliance = evaluateDailyCompliance({
        hasPreMarketPlan: Boolean(
          todayJournal && (todayJournal.marketBias || todayJournal.keyLevels || todayJournal.watchlist),
        ),
        hasBrokerSyncedToday: syncedToday,
        hasActiveBrokerConnection: member.user.brokerConnections.some((b) => b.isActive),
        hasPostMarketReflection: Boolean(
          todayJournal && (todayJournal.reflection || todayJournal.whatWentWell || todayJournal.whatToImprove),
        ),
        trades: todayTrades.map((t) => ({
          disciplineScore: t.disciplineScore,
          ruleBreachCount: countRuleBreaches(t.disciplineReasons),
          hasScreenshot: t.screenshots.length > 0,
          hasNotesOrMistakes: Boolean(t.decisionNotes || t.mistakes.length > 0),
        })),
      });

      const hidePnl = Boolean(req.staffHidePnl);
      const maskedTrades = trades.map((t) => maskTradePnlForRole(t, req.orgRole!, hidePnl));

      res.json({
        student: {
          memberId: member.id,
          userId: member.userId,
          orgLoginId: member.orgLoginId,
          fullName: member.user.fullName,
          email: member.user.isSyntheticEmail ? null : member.user.email,
          status: member.status,
          mustChangePassword: member.user.mustChangePassword,
          batches: member.studentBatches.map((b) => b.batch),
          brokers: member.user.brokerConnections.map((b) => sanitizeBrokerConnection(b)),
        },
        todayCompliance,
        effectiveRules: effectiveRules.effective,
        batchRuleTemplate: effectiveRules.batchTemplate,
        trades: maskedTrades,
        journals,
        coachMemories,
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to load student details' });
    }
  },
);

// PATCH /api/org/members/:memberId/status — Suspend / Reactivate / Archive (ALUMNI frees seat)
router.patch(
  '/members/:memberId/status',
  authenticate,
  requireOrgRoles(['ORG_OWNER', 'ORG_ADMIN']),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const status = req.body?.status;
      if (!['ACTIVE', 'SUSPENDED', 'ALUMNI'].includes(status)) {
        res.status(400).json({ error: 'Status must be ACTIVE, SUSPENDED, or ALUMNI' });
        return;
      }

      const updated = await updateOrgMemberStatus({
        orgId: req.orgId!,
        actorUserId: req.userId!,
        memberId: String(req.params.memberId),
        status,
      });

      invalidateOrgDataCache(req.orgId!);
      res.json({ member: updated });
    } catch (err: any) {
      if (err instanceof ProvisionError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'Failed to update member status' });
    }
  },
);

// POST /api/org/members/:memberId/reset-password — Issue temp password & force password change
router.post(
  '/members/:memberId/reset-password',
  authenticate,
  requireOrgRoles(['ORG_OWNER', 'ORG_ADMIN']),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const result = await resetOrgMemberPassword({
        orgId: req.orgId!,
        actorUserId: req.userId!,
        memberId: String(req.params.memberId),
        newPassword: req.body?.newPassword,
      });
      invalidateOrgDataCache(req.orgId!);
      res.json(result);
    } catch (err: any) {
      if (err instanceof ProvisionError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'Failed to reset member password' });
    }
  },
);

// GET /api/org/staff — List Teachers, Staff & Admins
router.get(
  '/staff',
  authenticate,
  requireOrgRoles(['ORG_OWNER', 'ORG_ADMIN']),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const [staff, settings] = await Promise.all([
        prisma.organizationMember.findMany({
          where: {
            organizationId: req.orgId!,
            role: { in: ['ORG_OWNER', 'ORG_ADMIN', 'TEACHER', 'STAFF'] },
          },
          orderBy: { joinedAt: 'asc' },
          include: {
            user: { select: { id: true, fullName: true, email: true } },
            teacherBatches: { include: { batch: { select: { id: true, name: true } } } },
          },
        }),
        prisma.organization.findUnique({
          where: { id: req.orgId! },
          select: { staffHidePnl: true, leaderboardEnabled: true },
        }),
      ]);

      res.json({
        settings,
        staff: staff.map((s) => ({
          memberId: s.id,
          userId: s.userId,
          role: s.role,
          orgLoginId: s.orgLoginId,
          status: s.status,
          fullName: s.user.fullName,
          email: s.user.email,
          assignedBatches: s.teacherBatches.map((tb) => tb.batch),
        })),
      });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to fetch staff members' });
    }
  },
);

const createStaffSchema = z.object({
  role: z.enum(['ORG_ADMIN', 'TEACHER', 'STAFF']),
  fullName: z.string().trim().min(2).max(80),
  orgLoginId: z.string().trim().min(2).max(40),
  email: z.string().email().refine((val) => !isDisposableEmail(val), {
    message: 'Temporary or disposable email addresses are not permitted.',
  }),
  phoneNumber: optionalOrgPhoneSchema,
  password: z.string().optional(),
  batchIds: z.array(z.string().uuid()).optional(),
});

// POST /api/org/staff — Provision Teacher, Staff, or Org Admin
router.post(
  '/staff',
  authenticate,
  requireOrgRoles(['ORG_OWNER', 'ORG_ADMIN']),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const parsed = createStaffSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0].message });
        return;
      }

      const credential = await provisionOrgMember({
        orgId: req.orgId!,
        actorUserId: req.userId!,
        ...parsed.data,
      });

      invalidateOrgDataCache(req.orgId!);
      res.status(201).json({ credential });
    } catch (err: any) {
      if (err instanceof ProvisionError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      res.status(500).json({ error: 'Failed to create staff member' });
    }
  },
);

// GET /api/org/batches — List batches (TEACHER sees assigned batches only)
router.get(
  '/batches',
  authenticate,
  requireOrgRoles(['ORG_OWNER', 'ORG_ADMIN', 'TEACHER', 'STAFF']),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const isTeacher = req.orgRole === 'TEACHER';
      const batches = await prisma.batch.findMany({
        where: {
          organizationId: req.orgId!,
          ...(isTeacher ? { id: { in: req.assignedBatchIds ?? [] } } : {}),
        },
        orderBy: { createdAt: 'desc' },
        include: {
          ruleTemplate: true,
          _count: { select: { students: true, teachers: true } },
        },
      });
      res.json({ batches });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to load batches' });
    }
  },
);

// POST /api/org/batches — Create batch
router.post(
  '/batches',
  authenticate,
  requireOrgRoles(['ORG_OWNER', 'ORG_ADMIN']),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const name = String(req.body?.name || '').trim();
      const description = req.body?.description ? String(req.body.description).trim() : null;
      if (name.length < 2 || name.length > 80) {
        res.status(400).json({ error: 'Batch name must be 2-80 characters' });
        return;
      }

      const batch = await prisma.batch.create({
        data: {
          organizationId: req.orgId!,
          name,
          description,
        },
      });
      invalidateOrgDataCache(req.orgId!);
      res.status(201).json({ batch });
    } catch (err: any) {
      if (err?.code === 'P2002') {
        res.status(409).json({ error: 'A batch with this name already exists' });
        return;
      }
      res.status(500).json({ error: 'Failed to create batch' });
    }
  },
);

// PUT /api/org/batches/:batchId/rules — Set / update Batch Rule Template (Floor Lock)
const tradingTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const batchLossLimit = z.union([z.number(), z.string().regex(/^\d{1,20}(?:\.\d{1,10})?$/).transform(Number)])
  .pipe(z.number().min(0).max(Number.MAX_SAFE_INTEGER));
const batchRulesSchema = z.object({
  windowStart: tradingTime.nullable().optional(),
  windowEnd: tradingTime.nullable().optional(),
  maxTradesPerDay: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)])
    .pipe(z.number().int().min(0).max(2_147_483_647)).nullable().optional(),
  maxDailyLoss: batchLossLimit.nullable().optional(),
  maxLossPerTrade: batchLossLimit.nullable().optional(),
  allowedInstruments: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
  allowedMarkets: z.array(z.string().trim().min(1).max(80)).max(100).optional(),
  customRules: z.array(z.string().trim().min(1).max(500)).max(100).optional(),
  floorLocked: z.boolean().optional(),
}).refine((rule) => !rule.windowStart || !rule.windowEnd || rule.windowStart <= rule.windowEnd);

router.put(
  '/batches/:batchId/rules',
  authenticate,
  requireOrgRoles(['ORG_OWNER', 'ORG_ADMIN', 'TEACHER']),
  async (req: AuthRequest, res: Response): Promise<void> => {
    const id = z.uuid().safeParse(req.params.batchId);
    const rules = batchRulesSchema.safeParse(req.body);
    if (!id.success || !rules.success || Object.keys(rules.data).length === 0) {
      res.status(400).json({ error: 'Enter valid limits and a trading window before saving.' });
      return;
    }
    try {
      const batchId = id.data;
      if (req.orgRole === 'TEACHER' && !(req.assignedBatchIds ?? []).includes(batchId)) {
        res.status(403).json({ error: 'Forbidden: batch is outside your assignment' });
        return;
      }

      const batch = await prisma.batch.findFirst({
        where: { id: batchId, organizationId: req.orgId! },
      });
      if (!batch) {
        res.status(404).json({ error: 'Batch not found' });
        return;
      }

      const data = { ...rules.data, updatedAt: new Date() };

      const template = await prisma.batchRuleTemplate.upsert({
        where: { batchId },
        update: data,
        create: { batchId, ...data },
      });

      invalidateOrgDataCache(req.orgId!);
      res.json({ ruleTemplate: template });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to update batch rules' });
    }
  },
);

// POST /api/org/batches/:batchId/assign — Enroll students or assign teachers to a batch
router.post(
  '/batches/:batchId/assign',
  authenticate,
  requireOrgRoles(['ORG_OWNER', 'ORG_ADMIN']),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const batchId = String(req.params.batchId);
      const studentMemberIds: string[] = Array.isArray(req.body?.studentMemberIds) ? req.body.studentMemberIds : [];
      const teacherMemberIds: string[] = Array.isArray(req.body?.teacherMemberIds) ? req.body.teacherMemberIds : [];

      const batch = await prisma.batch.findFirst({
        where: { id: batchId, organizationId: req.orgId! },
      });
      if (!batch) {
        res.status(404).json({ error: 'Batch not found' });
        return;
      }

      if (studentMemberIds.length > 0) {
        const validStudents = await prisma.organizationMember.findMany({
          where: { id: { in: studentMemberIds }, organizationId: req.orgId!, role: 'STUDENT' },
          select: { id: true },
        });
        await prisma.batchStudent.createMany({
          data: validStudents.map((s) => ({ batchId, memberId: s.id })),
          skipDuplicates: true,
        });
      }

      if (teacherMemberIds.length > 0) {
        const validTeachers = await prisma.organizationMember.findMany({
          where: {
            id: { in: teacherMemberIds },
            organizationId: req.orgId!,
            role: { in: ['TEACHER', 'ORG_ADMIN', 'ORG_OWNER'] },
          },
          select: { id: true },
        });
        await prisma.batchTeacher.createMany({
          data: validTeachers.map((t) => ({ batchId, memberId: t.id })),
          skipDuplicates: true,
        });
      }

      invalidateOrgDataCache(req.orgId!);
      res.json({ success: true });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to assign members to batch' });
    }
  },
);

// PUT /api/org/members/:memberId/batches — Replace a student's or teacher's active assignments
router.put(
  '/members/:memberId/batches',
  authenticate,
  requireOrgRoles(['ORG_OWNER', 'ORG_ADMIN']),
  async (req: AuthRequest, res: Response): Promise<void> => {
    const input = z.object({ memberId: z.string().uuid(), batchIds: z.array(z.string().uuid()).max(100) }).safeParse({
      memberId: req.params.memberId,
      batchIds: req.body?.batchIds,
    });
    if (!input.success) {
      res.status(400).json({ error: 'Invalid member or batch IDs' });
      return;
    }

    const { memberId } = input.data;
    const batchIds = [...new Set(input.data.batchIds)];
    const organizationId = req.orgId!;
    try {
      await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM organization_members WHERE id = ${memberId}::uuid AND organization_id = ${organizationId}::uuid FOR UPDATE`;
        const member = await tx.organizationMember.findFirst({
          where: { id: memberId, organizationId, status: 'ACTIVE', role: { in: ['STUDENT', 'TEACHER'] } },
          select: { role: true },
        });
        if (!member) throw new ProvisionError(404, 'Active student or teacher not found');
        const batchCount = await tx.batch.count({ where: { id: { in: batchIds }, organizationId, isActive: true } });
        if (batchCount !== batchIds.length) throw new ProvisionError(400, 'Some batches are unavailable');

        const oldAssignments = { memberId, ...(batchIds.length > 0 ? { batchId: { notIn: batchIds } } : {}) };
        const assignments = batchIds.map((batchId) => ({ memberId, batchId }));
        if (member.role === 'STUDENT') {
          await tx.batchStudent.deleteMany({ where: oldAssignments });
          if (assignments.length > 0) await tx.batchStudent.createMany({ data: assignments, skipDuplicates: true });
        } else {
          await tx.batchTeacher.deleteMany({ where: oldAssignments });
          if (assignments.length > 0) await tx.batchTeacher.createMany({ data: assignments, skipDuplicates: true });
        }

        await tx.auditLog.create({ data: {
          adminId: req.userId!, action: 'ORG_BATCH_ASSIGNMENTS_UPDATED', targetType: 'ORG_MEMBER', targetId: memberId,
          details: JSON.stringify({ organizationId, batchIds }),
        } });
      });
      invalidateOrgDataCache(organizationId);
      res.json({ batchIds });
    } catch (error) {
      if (error instanceof ProvisionError) {
        res.status(error.statusCode).json({ error: error.message });
        return;
      }
      res.status(500).json({ error: 'Failed to update batch assignments' });
    }
  },
);

// GET /api/org/analytics — Academy-wide mistakes, batch comparison & optional discipline leaderboard
router.get(
  '/analytics',
  authenticate,
  requireOrgRoles(['ORG_OWNER', 'ORG_ADMIN', 'TEACHER']),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const orgId = req.orgId!;
      const isTeacher = req.orgRole === 'TEACHER';
      const analyticsCacheKey = `${orgId}:analytics:${req.orgRole}:${teacherBatchCacheScope(req)}`;
      const cachedAnalytics = orgLiteCache.get(analyticsCacheKey);
      if (cachedAnalytics) {
        res.json(cachedAnalytics);
        return;
      }

      const [org, students] = await Promise.all([
        prisma.organization.findUnique({
          where: { id: orgId },
          select: { leaderboardEnabled: true },
        }),
        prisma.organizationMember.findMany({
          where: {
            organizationId: orgId,
            role: 'STUDENT',
            status: 'ACTIVE',
            ...(isTeacher ? { studentBatches: { some: studentBatchScope(req) } } : {}),
          },
          select: {
            userId: true,
            orgLoginId: true,
            user: { select: { fullName: true } },
          },
        }),
      ]);

      const studentIds = students.map((s) => s.userId);
      const [topMistakes, scores] =
        studentIds.length > 0
          ? await Promise.all([
              prisma.$queryRaw<Array<{ mistake: string; count: number }>>`
                SELECT tag.mistake, COUNT(*)::int AS count
                FROM trades CROSS JOIN LATERAL unnest(trades.mistakes) AS tag(mistake)
                WHERE organization_id = ${orgId}::uuid
                  AND user_id IN (${Prisma.join(studentIds.map((id) => Prisma.sql`${id}::uuid`))})
                GROUP BY tag.mistake ORDER BY count DESC, tag.mistake ASC LIMIT 10`,
              org?.leaderboardEnabled ? prisma.trade.groupBy({
                by: ['userId'],
                where: { organizationId: orgId, userId: { in: studentIds }, disciplineScore: { not: null } },
                _avg: { disciplineScore: true },
                _count: { disciplineScore: true },
              }) : [],
            ])
          : [[], []];
      const studentsById = new Map(students.map((student) => [student.userId, student]));

      const leaderboard = scores.flatMap((score) => {
        const student = studentsById.get(score.userId);
        const average = score._avg.disciplineScore;
        if (!student || average == null) return [];
        return [{
          orgLoginId: student.orgLoginId,
          fullName: student.user.fullName,
          avgDisciplineScore: Math.round(average),
          tradesCount: score._count.disciplineScore,
        }];
      }).sort((a, b) => b.avgDisciplineScore - a.avgDisciplineScore || a.orgLoginId.localeCompare(b.orgLoginId)).slice(0, 25);

      const payload = {
        topMistakes,
        leaderboardEnabled: Boolean(org?.leaderboardEnabled),
        leaderboard,
      };
      orgLiteCache.set(analyticsCacheKey, payload);
      res.json(payload);
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to load organization analytics' });
    }
  },
);

// PATCH /api/org/settings — Update org preferences (ORG_OWNER only)
router.patch(
  '/settings',
  authenticate,
  requireOrgRoles(['ORG_OWNER']),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const { name, staffHidePnl, leaderboardEnabled, logoR2Key } = req.body;
      const updated = await prisma.organization.update({
        where: { id: req.orgId! },
        data: {
          ...(typeof name === 'string' && name.trim().length >= 2 ? { name: name.trim() } : {}),
          ...(typeof staffHidePnl === 'boolean' ? { staffHidePnl } : {}),
          ...(typeof leaderboardEnabled === 'boolean' ? { leaderboardEnabled } : {}),
          ...(logoR2Key !== undefined ? { logoR2Key: logoR2Key || null } : {}),
          updatedAt: new Date(),
        },
        select: {
          id: true,
          name: true,
          orgCode: true,
          staffHidePnl: true,
          leaderboardEnabled: true,
          logoR2Key: true,
        },
      });
      invalidateOrgDataCache(req.orgId!);
      res.json({ organization: updated });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to update organization settings' });
    }
  },
);

// GET /api/org/audit-logs — Org-scoped activity logs (ORG_OWNER / ORG_ADMIN)
router.get(
  '/audit-logs',
  authenticate,
  requireOrgRoles(['ORG_OWNER', 'ORG_ADMIN']),
  async (req: AuthRequest, res: Response): Promise<void> => {
    try {
      const memberUserIds = await prisma.organizationMember.findMany({
        where: { organizationId: req.orgId! },
        select: { userId: true },
      });
      const actorIds = memberUserIds.map((m) => m.userId);

      const logs = await prisma.auditLog.findMany({
        where: {
          OR: [{ targetId: req.orgId! }, ...(actorIds.length > 0 ? [{ adminId: { in: actorIds } }] : [])],
        },
        orderBy: { timestamp: 'desc' },
        take: 100,
        include: { admin: { select: { fullName: true, email: true } } },
      });
      res.json({ logs });
    } catch (err: any) {
      res.status(500).json({ error: 'Failed to fetch audit logs' });
    }
  },
);

export default router;
