import { Router, Response } from 'express';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../db';
import { authenticate, requireRoles, AuthRequest } from '../middleware/auth';
import { adminRateLimiter } from '../middleware/rateLimiters';
import { sanitizeBrokerConnection } from '../lib/crypto';
import { invalidateUserAuthCache, invalidateAllStrategiesCache, invalidateOrgDataCache } from '../lib/runtimeCache';

const router = Router();
router.use(adminRateLimiter);

// GET /api/admin/users
router.get('/users', authenticate, requireRoles(['SUB_ADMIN', 'ADMIN', 'SUPER_ADMIN']), async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const result = await prisma.$queryRaw<any[]>`
      SELECT
        u.id,
        u.email,
        u.full_name as "fullName",
        u.phone_number as "phoneNumber",
        u.role,
        u.created_at as "createdAt",
        COUNT(t.id)::int as "totalTrades",
        COALESCE(SUM(t.net_pnl), 0)::float as "netPnl"
      FROM users u
      LEFT JOIN trades t ON t.user_id = u.id
      GROUP BY u.id
      ORDER BY u.created_at DESC
    `;
    res.json(result);
  } catch (err: any) {
    console.error('Get all users error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/admin/users/:id/role
router.patch('/users/:id/role', authenticate, requireRoles(['SUPER_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  const id = z.uuid().safeParse(req.params.id);
  const input = z.object({ role: z.enum(['USER', 'SUB_ADMIN', 'ADMIN', 'SUPER_ADMIN']) }).safeParse(req.body);
  if (!id.success || !input.success) {
    res.status(400).json({ error: 'Invalid user ID or role.' });
    return;
  }
  const targetUserId = id.data;
  const { role } = input.data;
  if (role === 'SUPER_ADMIN' || targetUserId === req.userId) {
    res.status(403).json({ error: 'This role change is restricted.' });
    return;
  }
  try {
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { id: targetUserId }, select: { id: true, role: true, email: true, fullName: true },
      });
      if (!existing) return { status: 404, data: { error: 'User not found.' } };
      if (existing.role === 'SUPER_ADMIN') return { status: 403, data: { error: 'This role change is restricted.' } };
      if (existing.role === role) return { status: 200, data: existing };
      const { count } = await tx.user.updateMany({
        where: { id: targetUserId, role: existing.role }, data: { role, updatedAt: new Date() },
      });
      if (!count) return { status: 409, data: { error: 'The role changed. Refresh and try again.' } };
      await tx.auditLog.create({
        data: {
          adminId: req.userId!, action: 'CHANGE_ROLE', targetType: 'user', targetId: targetUserId,
          details: JSON.stringify({ oldRole: existing.role, newRole: role, email: existing.email }),
        },
      });
      return { status: 200, data: { ...existing, role } };
    });
    if (result.status === 200) {
      invalidateUserAuthCache(targetUserId);
    }
    res.status(result.status).json(result.data);
  } catch (err: any) {
    console.error('Update user role error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/stats
router.get('/stats', authenticate, requireRoles(['SUPER_ADMIN']), async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const now = Date.now();
    const thirtyDaysAgo = new Date(now - 30 * 86_400_000);
    const sixtyDaysAgo = new Date(now - 60 * 86_400_000);
    type RecentCounts = { total: number; recent: number; previous: number };
    const [[users], [trades], activeBrokers, aiInsights] = await Promise.all([
      prisma.$queryRaw<RecentCounts[]>`
        SELECT COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE created_at >= ${thirtyDaysAgo})::int AS recent,
          COUNT(*) FILTER (WHERE created_at >= ${sixtyDaysAgo} AND created_at < ${thirtyDaysAgo})::int AS previous
        FROM users`,
      prisma.$queryRaw<Array<RecentCounts & { totalPnl: number; wins: number }>>`
        SELECT COUNT(*)::int AS total, COALESCE(SUM(net_pnl), 0)::float AS "totalPnl",
          COUNT(*) FILTER (WHERE status = 'WIN')::int AS wins,
          COUNT(*) FILTER (WHERE created_at >= ${thirtyDaysAgo})::int AS recent,
          COUNT(*) FILTER (WHERE created_at >= ${sixtyDaysAgo} AND created_at < ${thirtyDaysAgo})::int AS previous
        FROM trades`,
      prisma.brokerConnection.count({ where: { isActive: true } }),
      prisma.aiInsight.count(),
    ]);
    const growth = ({ recent, previous }: RecentCounts) => previous > 0
      ? Math.round((recent - previous) / previous * 100)
      : null;
    res.json({
      totalUsers: users.total,
      totalTrades: trades.total,
      totalPnl: trades.totalPnl,
      winRate: trades.total > 0 ? Math.round(trades.wins / trades.total * 10_000) / 100 : 0,
      activeBrokers,
      aiInsights,
      userGrowth: growth(users),
      tradeGrowth: growth(trades),
    });
  } catch (err: any) {
    console.error('Admin stats error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/stats/charts
const chartPeriods = {
  daily: { unit: 'day', step: '1 day', points: 30 },
  weekly: { unit: 'week', step: '1 week', points: 12 },
  monthly: { unit: 'month', step: '1 month', points: 12 },
} as const;

router.get('/stats/charts', authenticate, requireRoles(['SUPER_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const period = req.query.period ?? 'daily';
    if (typeof period !== 'string' || !Object.hasOwn(chartPeriods, period)) {
      res.status(400).json({ error: 'Choose daily, weekly, or monthly.' });
      return;
    }
    const { unit, step, points } = chartPeriods[period as keyof typeof chartPeriods];
    const buckets = await prisma.$queryRaw<Array<{ date: string; signups: number; trades: number; pnl: number }>>`
      WITH periods AS (
        SELECT ${unit}::text AS unit, ${step}::interval AS step,
          date_trunc(${unit}::text, CURRENT_TIMESTAMP AT TIME ZONE 'UTC') AS last_bucket
      ), bounds AS (
        SELECT *, last_bucket - step * (${points}::int - 1) AS first_bucket FROM periods
      ), signups AS (
        SELECT date_trunc(bounds.unit, users.created_at) AS bucket, COUNT(*)::int AS count
        FROM users CROSS JOIN bounds
        WHERE users.created_at >= bounds.first_bucket AND users.created_at < bounds.last_bucket + bounds.step
        GROUP BY 1
      ), volume AS (
        SELECT date_trunc(bounds.unit, trades.created_at) AS bucket, COUNT(*)::int AS count,
          COALESCE(SUM(trades.net_pnl), 0)::float AS pnl
        FROM trades CROSS JOIN bounds
        WHERE trades.created_at >= bounds.first_bucket AND trades.created_at < bounds.last_bucket + bounds.step
        GROUP BY 1
      )
      SELECT to_char(series.bucket, 'YYYY-MM-DD') AS date, COALESCE(signups.count, 0) AS signups,
        COALESCE(volume.count, 0) AS trades, COALESCE(volume.pnl, 0) AS pnl
      FROM bounds CROSS JOIN LATERAL generate_series(first_bucket, last_bucket, step) AS series(bucket)
      LEFT JOIN signups USING (bucket) LEFT JOIN volume USING (bucket)
      ORDER BY series.bucket`;

    res.json({
      userSignups: buckets.map(({ date, signups }) => ({ date, count: signups })),
      tradeVolume: buckets.map(({ date, trades, pnl }) => ({ date, count: trades, pnl })),
    });
  } catch (err: any) {
    console.error('Admin charts error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/stats/activity
router.get('/stats/activity', authenticate, requireRoles(['SUPER_ADMIN']), async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const activity = await prisma.$queryRaw<Array<{
      id: string; type: string; description: string; timestamp: Date; userId: string; userName: string | null;
    }>>`
      (
        SELECT id, 'signup' as type, 'Account created' as description, created_at as timestamp, id as "userId",
          COALESCE(full_name, CASE WHEN NOT is_synthetic_email THEN email END) as "userName"
        FROM users
        WHERE created_at IS NOT NULL
        ORDER BY created_at DESC, id DESC
        LIMIT 5
      )
      UNION ALL
      (
        SELECT t.id, 'trade' as type, concat_ws(' ', t.symbol, t.status) as description,
          t.created_at as timestamp, t.user_id as "userId",
          COALESCE(u.full_name, CASE WHEN NOT u.is_synthetic_email THEN u.email END) as "userName"
        FROM trades t JOIN users u ON u.id = t.user_id
        WHERE t.created_at IS NOT NULL
        ORDER BY t.created_at DESC, t.id DESC
        LIMIT 5
      )
      ORDER BY timestamp DESC, id DESC
      LIMIT 10
    `;
    res.json({ activity });
  } catch (err: any) {
    console.error('Admin activity error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/users/list
const userSorts = {
  created_at: Prisma.sql`u.created_at`,
  createdAt: Prisma.sql`u.created_at`,
  email: Prisma.sql`u.email`,
  fullName: Prisma.sql`u.full_name`,
  full_name: Prisma.sql`u.full_name`,
  role: Prisma.sql`u.role`,
  totalTrades: Prisma.sql`"totalTrades"`,
  netPnl: Prisma.sql`"netPnl"`,
};
const adminUserFilters = z.object({
  page: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(100_000)).optional(),
  limit: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(100)).optional(),
  search: z.string().trim().max(150).optional(),
  role: z.enum(['ALL', 'USER', 'SUB_ADMIN', 'ADMIN', 'SUPER_ADMIN']).optional(),
  sort: z.enum(['created_at', 'createdAt', 'email', 'fullName', 'full_name', 'role', 'totalTrades', 'netPnl']).optional(),
  order: z.string().toLowerCase().pipe(z.enum(['asc', 'desc'])).optional(),
});

router.get('/users/list', authenticate, requireRoles(['SUPER_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  const query = adminUserFilters.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: 'Enter valid user filters.' });
    return;
  }
  try {
    const { page = 1, limit = 10, search, role, sort = 'createdAt', order = 'desc' } = query.data;
    const offset = (page - 1) * limit;
    const match = '%' + search + '%';
    const where = Prisma.sql`WHERE TRUE
      ${search ? Prisma.sql`AND (u.full_name ILIKE ${match} OR u.email ILIKE ${match})` : Prisma.empty}
      ${role && role !== 'ALL' ? Prisma.sql`AND u.role = ${role}` : Prisma.empty}`;
    const direction = order === 'asc' ? Prisma.sql`ASC` : Prisma.sql`DESC`;
    const ordered = Prisma.sql`ORDER BY ${userSorts[sort]} ${direction} NULLS LAST, u.id ASC`;
    const paginate = Prisma.sql`LIMIT ${limit} OFFSET ${offset}`;
    const usesTradeTotals = sort === 'totalTrades' || sort === 'netPnl';
    const source = usesTradeTotals ? Prisma.sql`users u`
      : Prisma.sql`(SELECT u.id, u.email, u.full_name, u.phone_number, u.role, u.created_at
          FROM users u ${where} ${ordered} ${paginate}) u`;
    const [users, [{ total }]] = await Promise.all([
      prisma.$queryRaw`
        SELECT u.id, u.email, u.full_name AS "fullName", u.phone_number AS "phoneNumber",
          u.role, u.created_at AS "createdAt", COUNT(t.id)::int AS "totalTrades",
          COALESCE(SUM(t.net_pnl), 0)::float AS "netPnl"
        FROM ${source} LEFT JOIN trades t ON t.user_id = u.id
        ${usesTradeTotals ? where : Prisma.empty}
        GROUP BY u.id, u.email, u.full_name, u.phone_number, u.role, u.created_at
        ${ordered} ${usesTradeTotals ? paginate : Prisma.empty}`,
      prisma.$queryRaw<Array<{ total: number }>>`SELECT COUNT(*)::int AS total FROM users u ${where}`,
    ]);
    res.json({ users, total, page, limit });
  } catch (err: any) {
    console.error('Admin users list error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/users/:id/detail
router.get('/users/:id/detail', authenticate, requireRoles(['SUPER_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.params.id as string },
      include: {
        trades: { orderBy: { date: 'desc' }, take: 50 },
        strategies: true,
        journalEntries: { orderBy: { date: 'desc' }, take: 20 },
        // H-1 fix: Only select non-sensitive broker fields (exclude apiKey, apiSecret, accessToken, refreshToken, metadata)
        brokerConnections: {
          select: {
            id: true, broker: true, clientId: true,
            isActive: true, lastSyncedAt: true, createdAt: true,
          }
        },
        aiInsights: { orderBy: { createdAt: 'desc' }, take: 20 },
        coachMemories: true,
        referredUsers: {
          select: {
            id: true,
            fullName: true,
            email: true,
            plan: true,
            createdAt: true,
          },
          orderBy: { createdAt: 'desc' },
        },
        referrer: {
          select: {
            id: true,
            fullName: true,
            email: true,
            referralCode: true,
          },
        },
        affiliateEarnings: { orderBy: { createdAt: 'desc' }, take: 50 },
        affiliatePayouts: { orderBy: { createdAt: 'desc' }, take: 50 },
      }
    });

    if (!user) {
      res.status(404).json({ error: 'User not found' });
      return;
    }

    // H-1 fix: Strip password hash and tokenVersion from response
    const { password: _pwd, tokenVersion: _tv, ...safeUser } = user;
    res.json(safeUser);
  } catch (err: any) {
    console.error('Admin user detail error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/admin/users/:id
router.delete('/users/:id', authenticate, requireRoles(['SUPER_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  const id = z.uuid().safeParse(req.params.id);
  if (!id.success || id.data === req.userId) {
    res.status(400).json({ error: id.success ? 'Cannot delete yourself.' : 'Invalid user ID.' });
    return;
  }
  try {
    const result = await prisma.$transaction(async (tx) => {
      // Lock the account before checking ownership so a concurrent organization cannot claim it.
      const [target] = await tx.$queryRaw<Array<{ role: string; email: string; fullName: string | null }>>`
        SELECT role, email, full_name AS "fullName" FROM users WHERE id = ${id.data}::uuid FOR UPDATE`;
      if (!target) return { status: 404, data: { error: 'User not found.' } };
      if (target.role === 'SUPER_ADMIN') return { status: 403, data: { error: 'Cannot delete a Super Admin.' } };
      const organization = await tx.organization.findFirst({ where: { ownerId: id.data }, select: { id: true } });
      if (organization) return { status: 409, data: { error: 'This account still owns an organization.' } };
      await tx.user.delete({ where: { id: id.data } });
      await tx.auditLog.create({
        data: {
          adminId: req.userId!, action: 'DELETE_USER', targetType: 'user', targetId: id.data,
          details: JSON.stringify({ email: target.email, fullName: target.fullName }),
        },
      });
      return { status: 200, data: { success: true } };
    });
    if (result.status === 200) {
      invalidateUserAuthCache(id.data);
    }
    res.status(result.status).json(result.data);
  } catch (err: any) {
    if (err?.code === 'P2003') {
      res.status(409).json({ error: 'This account still has linked records.' });
      return;
    }
    console.error('Admin delete user error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

const optionalTradeDate = z.union([z.iso.date(), z.iso.datetime({ offset: true })]).optional();
const optionalTradePnl = z.string().trim().refine((value) => value !== '' && Number.isFinite(Number(value))).transform(Number).optional();
const adminTradeFilters = z.object({
  page: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(100_000)).optional(),
  limit: z.string().regex(/^\d+$/).transform(Number).pipe(z.number().int().min(1).max(100)).optional(),
  userId: z.union([z.literal('ALL'), z.uuid()]).optional(),
  market: z.string().max(50).optional(),
  instrumentType: z.string().max(50).optional(),
  symbol: z.string().trim().max(100).optional(),
  status: z.string().max(50).optional(),
  search: z.string().trim().max(150).optional(),
  startDate: optionalTradeDate,
  endDate: optionalTradeDate,
  minPnl: optionalTradePnl,
  maxPnl: optionalTradePnl,
}).refine((value) => value.minPnl === undefined || value.maxPnl === undefined || value.minPnl <= value.maxPnl);

function tradeWhere(filters: z.infer<typeof adminTradeFilters>): Prisma.TradeWhereInput {
  const { startDate, endDate, minPnl, maxPnl, search, symbol, userId, market, instrumentType, status } = filters;
  const end = endDate && new Date(endDate);
  const endDay = endDate?.length === 10;
  if (end && endDay) end.setUTCDate(end.getUTCDate() + 1);
  return {
    ...(userId && userId !== 'ALL' && { userId }),
    ...(market && market !== 'ALL' && { market }),
    ...(instrumentType && instrumentType !== 'ALL' && { instrumentType }),
    ...(status && status !== 'ALL' && { status }),
    ...(symbol && { symbol: { contains: symbol, mode: 'insensitive' } }),
    ...((startDate || end) && {
      date: { ...(startDate && { gte: new Date(startDate) }), ...(end && (endDay ? { lt: end } : { lte: end })) },
    }),
    ...((minPnl !== undefined || maxPnl !== undefined) && { netPnl: { gte: minPnl, lte: maxPnl } }),
    ...(search && {
      OR: [
        { symbol: { contains: search, mode: 'insensitive' } },
        { user: { fullName: { contains: search, mode: 'insensitive' } } },
        { user: { email: { contains: search, mode: 'insensitive' } } },
      ]
    }),
  };
}

const tradeOrder = [{ date: 'desc' }, { id: 'desc' }] satisfies Prisma.TradeOrderByWithRelationInput[];
const tradeUser = { select: { id: true, email: true, fullName: true, role: true } } as const;

async function tradeSummary(where: Prisma.TradeWhereInput) {
  const [totals, wins] = await Promise.all([
    prisma.trade.aggregate({ where, _count: { id: true }, _sum: { netPnl: true }, _avg: { netPnl: true } }),
    prisma.trade.count({ where: { AND: [where, { status: 'WIN' }] } }),
  ]);
  const totalTrades = totals._count.id;
  return {
    totalTrades,
    winRate: totalTrades ? Math.round(wins / totalTrades * 10_000) / 100 : 0,
    avgPnl: Number(totals._avg.netPnl ?? 0),
    totalPnl: Number(totals._sum.netPnl ?? 0),
  };
}

// GET /api/admin/trades/by-user — Paginated trader aggregates and recent trade previews
router.get('/trades/by-user', authenticate, requireRoles(['SUPER_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  const filters = adminTradeFilters.safeParse(req.query);
  if (!filters.success) {
    res.status(400).json({ error: 'Enter valid trade filters.' });
    return;
  }
  const page = filters.data.page ?? 1;
  const limit = Math.min(filters.data.limit ?? 10, 50);
  const where = tradeWhere(filters.data);
  try {
    const [groups, totalUsers, summary] = await Promise.all([
      prisma.trade.groupBy({
        by: ['userId'], where,
        _count: { id: true }, _sum: { netPnl: true }, _max: { date: true },
        orderBy: [{ _count: { id: 'desc' } }, { userId: 'asc' }],
        skip: (page - 1) * limit, take: limit,
      }),
      prisma.user.count({ where: { trades: { some: where } } }),
      tradeSummary(where),
    ]);
    const ids = groups.map((group) => group.userId);
    const [users, outcomes] = ids.length ? await Promise.all([
      prisma.user.findMany({
        where: { id: { in: ids } },
        select: {
          ...tradeUser.select, createdAt: true,
          trades: { where, orderBy: tradeOrder, take: 20, include: { user: tradeUser } },
        },
      }),
      prisma.trade.groupBy({
        by: ['userId', 'status'],
        where: { AND: [where, { userId: { in: ids }, status: { in: ['WIN', 'LOSS'] } }] },
        _count: { id: true },
      }),
    ]) : [[], []];
    const usersById = new Map(users.map((user) => [user.id, user]));
    const counts = new Map(outcomes.map((outcome) => [outcome.userId + ':' + outcome.status, outcome._count.id]));
    const userGroups = groups.flatMap((group) => {
      const user = usersById.get(group.userId);
      if (!user) return [];
      const { trades, ...profile } = user;
      const winCount = counts.get(group.userId + ':WIN') ?? 0;
      const lossCount = counts.get(group.userId + ':LOSS') ?? 0;
      const closed = winCount + lossCount;
      return [{
        user: { ...profile, fullName: profile.fullName ?? 'Unnamed trader' },
        stats: {
          totalTrades: group._count.id, winCount, lossCount,
          winRate: closed ? Math.round(winCount / closed * 1_000) / 10 : 0,
          totalPnl: Number(group._sum.netPnl ?? 0),
          lastTradeDate: group._max.date,
        },
        trades,
      }];
    });
    res.json({ userGroups, totalUsers, page, limit, totalPages: Math.ceil(totalUsers / limit), stats: { totalUsers, ...summary } });
  } catch (err: unknown) {
    console.error('Admin trades by user error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/trades
router.get('/trades', authenticate, requireRoles(['SUPER_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  const filters = adminTradeFilters.safeParse(req.query);
  if (!filters.success) {
    res.status(400).json({ error: 'Enter valid trade filters.' });
    return;
  }
  const page = filters.data.page ?? 1;
  const limit = filters.data.limit ?? 20;
  const where = tradeWhere(filters.data);
  try {
    const [trades, stats] = await Promise.all([
      prisma.trade.findMany({
        where, include: { user: tradeUser }, orderBy: tradeOrder,
        skip: (page - 1) * limit, take: limit,
      }),
      tradeSummary(where),
    ]);
    res.json({ trades, total: stats.totalTrades, page, limit, stats });
  } catch (err: unknown) {
    console.error('Admin trades error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/brokers
router.get('/brokers', authenticate, requireRoles(['SUPER_ADMIN']), async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const connections = await prisma.brokerConnection.findMany({
      include: { user: { select: { email: true, fullName: true } } },
      orderBy: { createdAt: 'desc' },
    });

    const stats = {
      total: connections.length,
      active: connections.filter(c => c.isActive).length,
      inactive: connections.filter(c => !c.isActive).length,
    };

    res.json({ connections: connections.map(sanitizeBrokerConnection), stats });
  } catch (err: any) {
    console.error('Admin brokers error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/ai-insights
router.get('/ai-insights', authenticate, requireRoles(['SUPER_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 10));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (req.query.type) where.type = req.query.type as string;
    if (req.query.userId) where.userId = req.query.userId as string;

    const [insights, total] = await Promise.all([
      prisma.aiInsight.findMany({
        where,
        include: { user: { select: { email: true, fullName: true } } },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.aiInsight.count({ where }),
    ]);

    const typeBreakdown = await prisma.aiInsight.groupBy({
      by: ['type'],
      _count: { id: true },
    });
    const byType: Record<string, number> = {};
    typeBreakdown.forEach(t => {
      byType[t.type || 'unknown'] = t._count.id;
    });

    res.json({
      insights,
      total,
      page,
      limit,
      stats: {
        totalInsights: total,
        byType,
      },
    });
  } catch (err: any) {
    console.error('Admin AI insights error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/audit-logs
router.get('/audit-logs', authenticate, requireRoles(['SUPER_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 10));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (req.query.action) where.action = req.query.action as string;

    if (req.query.startDate || req.query.endDate) {
      where.timestamp = {};
      if (req.query.startDate) where.timestamp.gte = new Date(req.query.startDate as string);
      if (req.query.endDate) where.timestamp.lte = new Date(req.query.endDate as string);
    }

    const [logs, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        include: { admin: { select: { email: true, fullName: true } } },
        orderBy: { timestamp: 'desc' },
        skip,
        take: limit,
      }),
      prisma.auditLog.count({ where }),
    ]);

    res.json({ logs, total, page, limit });
  } catch (err: any) {
    console.error('Admin audit logs error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/settings
router.get('/settings', authenticate, requireRoles(['SUPER_ADMIN']), async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const settings = await prisma.systemSetting.findMany({ orderBy: { key: 'asc' } });
    res.json({ settings });
  } catch (err: any) {
    console.error('Admin get settings error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/admin/settings
router.patch('/settings', authenticate, requireRoles(['SUPER_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { key, value } = req.body;

    if (!key || value === undefined) {
      res.status(400).json({ error: 'Key and value are required' });
      return;
    }

    const setting = await prisma.systemSetting.upsert({
      where: { key },
      update: { value, updatedAt: new Date() },
      create: { key, value },
    });

    await prisma.auditLog.create({
      data: {
        adminId: req.userId!,
        action: 'UPDATE_SETTING',
        targetType: 'setting',
        targetId: key,
        details: JSON.stringify({ key, value }),
      }
    });

    res.json(setting);
  } catch (err: any) {
    console.error('Admin update setting error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/strategies
router.get('/strategies', authenticate, requireRoles(['SUPER_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string) || 10));
    const skip = (page - 1) * limit;
    const search = (req.query.search as string || '').trim();
    const type = (req.query.type as string || 'ALL').toUpperCase();
    const market = req.query.market as string || '';
    const isActiveParam = req.query.isActive as string || '';
    const userId = req.query.userId as string || '';
    const sort = (req.query.sort as string) || 'createdAt';
    const order = ((req.query.order as string) || 'desc').toLowerCase() === 'asc' ? 'asc' : 'desc';

    const where: any = {};
    if (userId) where.userId = userId;
    if (isActiveParam === 'true') where.isActive = true;
    if (isActiveParam === 'false') where.isActive = false;
    if (type === 'DEFAULT') where.isDefault = true;
    if (type === 'CUSTOM') where.isDefault = false;
    if (market && market !== 'ALL') {
      where.market = { has: market };
    }
    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { rules: { contains: search, mode: 'insensitive' } },
        { user: { email: { contains: search, mode: 'insensitive' } } },
        { user: { fullName: { contains: search, mode: 'insensitive' } } },
      ];
    }

    const orderBy: any = {};
    if (sort === 'name') orderBy.name = order;
    else if (sort === 'createdAt' || sort === 'created_at') orderBy.createdAt = order;
    else orderBy.createdAt = order;

    const [strategies, total, totalStrategies, defaultStrategies, customStrategies, activeStrategies, totalTradesAgg] = await Promise.all([
      prisma.strategy.findMany({
        where,
        include: {
          user: {
            select: { id: true, email: true, fullName: true }
          },
          trades: {
            select: { id: true, netPnl: true, status: true }
          }
        },
        orderBy,
        skip,
        take: limit,
      }),
      prisma.strategy.count({ where }),
      prisma.strategy.count(),
      prisma.strategy.count({ where: { isDefault: true } }),
      prisma.strategy.count({ where: { isDefault: false } }),
      prisma.strategy.count({ where: { isActive: true } }),
      prisma.trade.aggregate({
        where: { strategyId: { not: null } },
        _count: { id: true },
        _sum: { netPnl: true },
      })
    ]);

    const formattedStrategies = strategies.map(s => {
      const tradesCount = s.trades.length;
      const totalPnl = s.trades.reduce((sum, t) => sum + (Number(t.netPnl) || 0), 0);
      const winCount = s.trades.filter(t => t.status === 'WIN').length;
      const winRate = tradesCount > 0 ? Math.round((winCount / tradesCount) * 10000) / 100 : 0;
      const avgPnl = tradesCount > 0 ? totalPnl / tradesCount : 0;

      const { trades, ...rest } = s;
      return {
        ...rest,
        tradesCount,
        totalPnl,
        winRate,
        avgPnl,
      };
    });

    res.json({
      strategies: formattedStrategies,
      total,
      page,
      limit,
      stats: {
        totalStrategies,
        defaultStrategies,
        customStrategies,
        activeStrategies,
        inactiveStrategies: totalStrategies - activeStrategies,
        totalTradesTagged: totalTradesAgg._count.id || 0,
        totalPnl: totalTradesAgg._sum.netPnl ? Number(totalTradesAgg._sum.netPnl) : 0,
      }
    });
  } catch (err: any) {
    console.error('Admin strategies error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/strategies/default (Admin creates system-wide default strategy)
router.post('/strategies/default', authenticate, requireRoles(['SUPER_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { name, description, rules, market, timeframe, isActive } = req.body;
    if (!name) {
      res.status(400).json({ error: 'Strategy name is required' });
      return;
    }
    const strategy = await prisma.strategy.create({
      data: {
        userId: req.userId!,
        name,
        description: description || null,
        rules: rules || null,
        market: market || [],
        timeframe: timeframe || null,
        isDefault: true,
        isActive: isActive !== undefined ? isActive : true,
      },
      include: {
        user: { select: { id: true, email: true, fullName: true } }
      }
    });

    await prisma.auditLog.create({
      data: {
        adminId: req.userId!,
        action: 'CREATE_DEFAULT_STRATEGY',
        targetType: 'strategy',
        targetId: strategy.id,
        details: JSON.stringify({ name: strategy.name, market: strategy.market, timeframe: strategy.timeframe }),
      }
    });

    invalidateAllStrategiesCache();
    res.status(201).json({
      ...strategy,
      tradesCount: 0,
      totalPnl: 0,
      winRate: 0,
      avgPnl: 0,
    });
  } catch (err: any) {
    console.error('Admin create default strategy error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/strategies/:id
router.get('/strategies/:id', authenticate, requireRoles(['SUPER_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const strategy = await prisma.strategy.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, email: true, fullName: true, role: true } },
        trades: {
          orderBy: { date: 'desc' },
          take: 50,
          select: {
            id: true,
            symbol: true,
            market: true,
            direction: true,
            entryPrice: true,
            exitPrice: true,
            netPnl: true,
            status: true,
            date: true,
          }
        }
      }
    });

    if (!strategy) {
      res.status(404).json({ error: 'Strategy not found' });
      return;
    }

    const tradesCount = strategy.trades.length;
    const totalPnl = strategy.trades.reduce((sum, t) => sum + (Number(t.netPnl) || 0), 0);
    const winCount = strategy.trades.filter(t => t.status === 'WIN').length;
    const winRate = tradesCount > 0 ? Math.round((winCount / tradesCount) * 10000) / 100 : 0;
    const avgPnl = tradesCount > 0 ? totalPnl / tradesCount : 0;

    res.json({
      ...strategy,
      tradesCount,
      totalPnl,
      winRate,
      avgPnl,
    });
  } catch (err: any) {
    console.error('Admin strategy detail error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/admin/strategies/:id
router.patch('/strategies/:id', authenticate, requireRoles(['SUPER_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const { name, description, rules, market, timeframe, isActive, isDefault } = req.body;

    const existing = await prisma.strategy.findUnique({
      where: { id },
      include: { user: { select: { email: true } } }
    });
    if (!existing) {
      res.status(404).json({ error: 'Strategy not found' });
      return;
    }

    const updated = await prisma.strategy.update({
      where: { id },
      data: {
        ...(name !== undefined ? { name } : {}),
        ...(description !== undefined ? { description } : {}),
        ...(rules !== undefined ? { rules } : {}),
        ...(market !== undefined ? { market } : {}),
        ...(timeframe !== undefined ? { timeframe } : {}),
        ...(isActive !== undefined ? { isActive } : {}),
        ...(isDefault !== undefined ? { isDefault } : {}),
      },
      include: {
        user: { select: { id: true, email: true, fullName: true } }
      }
    });

    await prisma.auditLog.create({
      data: {
        adminId: req.userId!,
        action: 'UPDATE_STRATEGY',
        targetType: 'strategy',
        targetId: id,
        details: JSON.stringify({
          strategyName: updated.name,
          ownerEmail: existing.user.email,
          changes: { name, description, rules, market, timeframe, isActive, isDefault }
        }),
      }
    });

    invalidateAllStrategiesCache();
    res.json(updated);
  } catch (err: any) {
    console.error('Admin update strategy error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/admin/strategies/:id
router.delete('/strategies/:id', authenticate, requireRoles(['SUPER_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const existing = await prisma.strategy.findUnique({
      where: { id },
      include: { user: { select: { email: true } } }
    });
    if (!existing) {
      res.status(404).json({ error: 'Strategy not found' });
      return;
    }

    // Unlink trades tagged with this strategy
    await prisma.trade.updateMany({
      where: { strategyId: id },
      data: { strategyId: null },
    });

    await prisma.strategy.delete({
      where: { id },
    });

    await prisma.auditLog.create({
      data: {
        adminId: req.userId!,
        action: 'DELETE_STRATEGY',
        targetType: 'strategy',
        targetId: id,
        details: JSON.stringify({
          strategyName: existing.name,
          ownerEmail: existing.user.email,
        }),
      }
    });

    invalidateAllStrategiesCache();
    res.json({ success: true });
  } catch (err: any) {
    console.error('Admin delete strategy error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ==========================================
// SUPER ADMIN: AFFILIATE & REFERRALS MANAGEMENT
// ==========================================

// GET /api/admin/affiliates/stats
router.get('/affiliates/stats', authenticate, requireRoles(['SUPER_ADMIN']), async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    // 1. Total affiliates (users with referral code or non-zero affiliate clicks or referred someone)
    const totalAffiliates = await (prisma as any).user.count({
      where: {
        OR: [
          { referralCode: { not: null } },
          { affiliateClicks: { gt: 0 } },
          { referredUsers: { some: {} } },
        ]
      }
    });

    // 2. Total clicks across all affiliates
    const clicksAgg = await (prisma as any).user.aggregate({
      _sum: { affiliateClicks: true }
    });
    const totalClicks = clicksAgg._sum.affiliateClicks || 0;

    // 3. Total referred signups
    const totalSignups = await (prisma as any).user.count({
      where: { referredById: { not: null } }
    });

    // 4. Total conversions to PRO plan
    const totalConversions = await (prisma as any).user.count({
      where: { referredById: { not: null }, plan: 'PRO' }
    });

    const conversionRate = totalSignups > 0 ? Math.round((totalConversions / totalSignups) * 1000) / 10 : 0;

    // 5. Total commissions credited
    let totalCommissions = 0;
    try {
      const earnAgg = await (prisma as any).affiliateEarning.aggregate({
        _sum: { amount: true }
      });
      totalCommissions = earnAgg._sum.amount || 0;
    } catch {
      totalCommissions = 0;
    }

    // 6. Payout metrics
    let paidPayouts = 0;
    let pendingPayouts = 0;
    try {
      const paidAgg = await (prisma as any).affiliatePayout.aggregate({
        where: { status: 'Paid' },
        _sum: { amount: true }
      });
      paidPayouts = paidAgg._sum.amount || 0;

      const pendingAgg = await (prisma as any).affiliatePayout.aggregate({
        where: { status: { in: ['Processing', 'Pending'] } },
        _sum: { amount: true }
      });
      pendingPayouts = pendingAgg._sum.amount || 0;
    } catch (e) {
      // ignore
    }

    res.json({
      totalAffiliates,
      totalClicks,
      totalSignups,
      totalConversions,
      conversionRate,
      totalCommissions,
      paidPayouts,
      pendingPayouts,
      commissionPercent: 20,
      monthlyRewardPerPro: 400,
    });
  } catch (err: any) {
    console.error('Admin affiliates stats error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/affiliates/list
router.get('/affiliates/list', authenticate, requireRoles(['SUPER_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string) || 10));
    const skip = (page - 1) * limit;
    const search = ((req.query.search as string) || '').trim();

    const where: any = {
      OR: [
        { referralCode: { not: null } },
        { affiliateClicks: { gt: 0 } },
        { referredUsers: { some: {} } },
      ]
    };

    if (search) {
      where.AND = [
        {
          OR: [
            { fullName: { contains: search, mode: 'insensitive' } },
            { email: { contains: search, mode: 'insensitive' } },
            { referralCode: { contains: search, mode: 'insensitive' } },
          ]
        }
      ];
    }

    const [affiliates, total] = await Promise.all([
      (prisma as any).user.findMany({
        where,
        select: {
          id: true,
          email: true,
          fullName: true,
          role: true,
          plan: true,
          referralCode: true,
          affiliateClicks: true,
          flowPreferences: true,
          createdAt: true,
          referredUsers: {
            select: {
              id: true,
              fullName: true,
              email: true,
              plan: true,
              createdAt: true,
            },
            orderBy: { createdAt: 'desc' },
          },
          affiliateEarnings: {
            select: { amount: true, status: true },
          },
          affiliatePayouts: {
            select: { id: true, amount: true, status: true, invoiceId: true, payoutMethod: true, createdAt: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      (prisma as any).user.count({ where }),
    ]);

    const formattedAffiliates = affiliates.map((u: any) => {
      const signupsCount = u.referredUsers?.length || 0;
      const conversionsCount = u.referredUsers?.filter((r: any) => r.plan === 'PRO').length || 0;
      const conversionRate = signupsCount > 0 ? Math.round((conversionsCount / signupsCount) * 1000) / 10 : 0;

      const totalEarnings = u.affiliateEarnings
        ?.filter((e: any) => !e.status || e.status === 'PAID')
        ?.reduce((sum: number, e: any) => sum + (Number(e.amount) || 0), 0) || 0;

      const totalPaid = u.affiliatePayouts
        ?.filter((p: any) => p.status === 'Paid')
        ?.reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0) || 0;

      const totalReserved = u.affiliatePayouts
        ?.filter((p: any) => p.status !== 'Rejected')
        ?.reduce((sum: number, p: any) => sum + (Number(p.amount) || 0), 0) || 0;

      const pendingPayouts = u.affiliatePayouts?.filter((p: any) => p.status === 'Processing' || p.status === 'Pending').length || 0;
      const availableBalance = Math.max(0, totalEarnings - totalReserved);

      const bankDetails = (u.flowPreferences as any)?.bankDetails || null;

      return {
        id: u.id,
        email: u.email,
        fullName: u.fullName || 'Anonymous Trader',
        role: u.role,
        plan: u.plan,
        referralCode: u.referralCode || 'NOT_SET',
        clicks: u.affiliateClicks || 0,
        signupsCount,
        conversionsCount,
        conversionRate,
        totalEarnings,
        totalPaid,
        availableBalance,
        pendingPayouts,
        bankDetails,
        createdAt: u.createdAt,
        recentReferrals: (u.referredUsers || []).slice(0, 5),
      };
    });

    res.json({
      affiliates: formattedAffiliates,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err: any) {
    console.error('Admin affiliates list error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/affiliates/payouts
router.get('/affiliates/payouts', authenticate, requireRoles(['SUPER_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string) || 20));
    const skip = (page - 1) * limit;
    const status = (req.query.status as string) || 'ALL';

    const where: any = {};
    if (status !== 'ALL') {
      where.status = status;
    }

    const [payouts, total] = await Promise.all([
      (prisma as any).affiliatePayout.findMany({
        where,
        include: {
          affiliate: {
            select: { id: true, fullName: true, email: true, referralCode: true, flowPreferences: true }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      (prisma as any).affiliatePayout.count({ where }),
    ]);

    const formattedPayouts = payouts.map((p: any) => {
      const bankDetails = (p.affiliate?.flowPreferences as any)?.bankDetails || null;
      return {
        ...p,
        bankDetails,
      };
    });

    res.json({ payouts: formattedPayouts, total, page, limit, totalPages: Math.ceil(total / limit) });
  } catch (err: any) {
    console.error('Admin affiliate payouts error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/admin/affiliates/payouts/:id/status
router.patch('/affiliates/payouts/:id/status', authenticate, requireRoles(['SUPER_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { id } = req.params;
    const { status, notes } = req.body;

    if (!['Paid', 'Processing', 'Rejected'].includes(status)) {
      res.status(400).json({ error: 'Invalid status' });
      return;
    }

    const existing = await (prisma as any).affiliatePayout.findUnique({
      where: { id },
      include: { affiliate: { select: { id: true, email: true, fullName: true } } }
    });

    if (!existing) {
      res.status(404).json({ error: 'Payout not found' });
      return;
    }

    const updated = await (prisma as any).affiliatePayout.update({
      where: { id },
      data: { status },
    });

    // Notify user in real-time
    try {
      await (prisma as any).notification.create({
        data: {
          userId: existing.affiliateId,
          type: 'AFFILIATE_PAYOUT_UPDATE',
          title: status === 'Paid' ? 'Payout Sent Successfully! 💸' : `Payout Update: ${status}`,
          message: status === 'Paid'
            ? `Your payout request of ₹${existing.amount} (${existing.invoiceId}) has been processed and paid.`
            : `Your payout request of ₹${existing.amount} has been updated to: ${status}. ${notes ? `Note: ${notes}` : ''}`,
          isRead: false,
        }
      });
    } catch (nErr) {
      console.warn('Failed to send payout notification:', nErr);
    }

    // Audit log
    await (prisma as any).auditLog.create({
      data: {
        adminId: req.userId!,
        action: 'UPDATE_AFFILIATE_PAYOUT',
        targetType: 'affiliate_payout',
        targetId: id,
        details: JSON.stringify({
          invoiceId: existing.invoiceId,
          affiliateEmail: existing.affiliate?.email,
          previousStatus: existing.status,
          newStatus: status,
          amount: existing.amount,
          notes,
        }),
      }
    });

    res.json({ success: true, payout: updated });
  } catch (err: any) {
    console.error('Update affiliate payout status error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/admin/affiliates/direct-payout
router.post('/affiliates/direct-payout', authenticate, requireRoles(['SUPER_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { affiliateId, amount, method = 'Direct Bank Transfer', notes } = req.body;

    if (!affiliateId || !amount || amount <= 0) {
      res.status(400).json({ error: 'Valid affiliateId and amount are required' });
      return;
    }

    const affiliate = await (prisma as any).user.findUnique({
      where: { id: affiliateId },
      select: { id: true, fullName: true, email: true, referralCode: true },
    });

    if (!affiliate) {
      res.status(404).json({ error: 'Affiliate not found' });
      return;
    }

    const invoiceId = `INV-ADM-${affiliate.referralCode || 'RR'}-${Math.floor(1000 + Math.random() * 9000)}`;

    const payout = await (prisma as any).affiliatePayout.create({
      data: {
        affiliateId,
        amount: parseFloat(amount),
        currency: 'INR',
        referralsCount: 1,
        payoutMethod: method,
        status: 'Paid',
        invoiceId,
      }
    });

    try {
      await (prisma as any).notification.create({
        data: {
          userId: affiliateId,
          type: 'AFFILIATE_PAYOUT_RECEIVED',
          title: 'Payout Processed by Admin! 💸',
          message: `A direct payout of ₹${amount} has been issued to you by the platform administrator (${invoiceId}).`,
          isRead: false,
        }
      });
    } catch (nErr) {
      console.warn('Failed to send notification:', nErr);
    }

    await (prisma as any).auditLog.create({
      data: {
        adminId: req.userId!,
        action: 'DIRECT_AFFILIATE_PAYOUT',
        targetType: 'affiliate_payout',
        targetId: payout.id,
        details: JSON.stringify({
          affiliateEmail: affiliate.email,
          amount,
          method,
          invoiceId,
          notes,
        }),
      }
    });

    res.json({ success: true, payout });
  } catch (err: any) {
    console.error('Direct affiliate payout error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/affiliates/referrals
router.get('/affiliates/referrals', authenticate, requireRoles(['SUPER_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = Math.max(1, parseInt(req.query.page as string) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string) || 20));
    const skip = (page - 1) * limit;

    const [referredUsers, total] = await Promise.all([
      (prisma as any).user.findMany({
        where: { referredById: { not: null } },
        select: {
          id: true,
          fullName: true,
          email: true,
          plan: true,
          createdAt: true,
          referrer: {
            select: { id: true, fullName: true, email: true, referralCode: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      (prisma as any).user.count({ where: { referredById: { not: null } } }),
    ]);

    res.json({
      referrals: referredUsers,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (err: any) {
    console.error('Admin affiliate referrals error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════
// Super-Admin Organization Control Plane
// ═══════════════════════════════════════════════════════════════════════════════

const organizationIdSchema = z.uuid();
const organizationStatusSchema = z.enum(['TRIAL', 'ACTIVE', 'SUSPENDED']);
const quotaSchema = z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)])
  .pipe(z.number().int().min(0).max(2_147_483_647));
const storageLimitSchema = z.union([z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).transform(String), z.string()])
  .pipe(z.string().regex(/^\d{1,19}$/))
  .transform(BigInt)
  .refine((value) => value <= 9_223_372_036_854_775_807n);
const organizationControlsSchema = z.strictObject({
  status: organizationStatusSchema.optional(),
  seatLimit: quotaSchema.optional(),
  staffLimit: quotaSchema.optional(),
  storageLimitBytes: storageLimitSchema.optional(),
  aiCreditsLimit: quotaSchema.optional(),
  trialEndsAt: z.union([z.iso.date(), z.iso.datetime({ offset: true })]).transform((value) => new Date(value)).nullable().optional(),
}).refine((value) => Object.keys(value).length > 0);

// GET /api/admin/organizations — List all training organizations with seat, R2, AI & billing summary
router.get('/organizations', authenticate, requireRoles(['SUPER_ADMIN', 'ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const page = Number(req.query.page ?? 1);
    const pageSize = Number(req.query.pageSize ?? 25);
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const status = organizationStatusSchema.optional().safeParse(req.query.status);
    if (!Number.isInteger(page) || page < 1 || page > 100_000 ||
      !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100 || search.length > 100 ||
      !status.success || (req.query.q !== undefined && typeof req.query.q !== 'string')) {
      res.status(400).json({ error: 'Invalid organization filters.' });
      return;
    }

    const contains = { contains: search, mode: 'insensitive' as const };
    const where = {
      ...(status.data && { status: status.data }),
      ...(search && { OR: [{ name: contains }, { orgCode: contains }, { owner: { email: contains } }] }),
    };
    const [orgs, total] = await Promise.all([
      prisma.organization.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { owner: { select: { id: true, fullName: true, email: true } } },
      }),
      prisma.organization.count({ where }),
    ]);

    if (orgs.length === 0) {
      res.json({ organizations: [], page, pageSize, total });
      return;
    }

    const ids = orgs.map((org) => org.id);
    const [members, payments] = await Promise.all([
      prisma.organizationMember.groupBy({
        by: ['organizationId', 'role'],
        where: { organizationId: { in: ids }, status: 'ACTIVE' },
        _count: { _all: true },
      }),
      prisma.orgPayment.groupBy({
        by: ['organizationId'],
        where: { organizationId: { in: ids }, status: 'captured' },
        _sum: { amount: true },
      }),
    ]);
    const seatsByOrg = new Map<string, { students: number; staff: number }>();
    for (const group of members) {
      const counts = seatsByOrg.get(group.organizationId) ?? { students: 0, staff: 0 };
      if (group.role === 'STUDENT') counts.students += group._count._all;
      else counts.staff += group._count._all;
      seatsByOrg.set(group.organizationId, counts);
    }
    const revenueByOrg = new Map(payments.map((group) => [group.organizationId, group._sum.amount ?? 0]));

    const formatted = orgs.map((o) => {
      const seats = seatsByOrg.get(o.id);

      return {
        id: o.id,
        name: o.name,
        orgCode: o.orgCode,
        status: o.status,
        planType: o.planType,
        owner: o.owner,
        activeStudents: seats?.students ?? 0,
        seatLimit: o.seatLimit,
        activeStaff: seats?.staff ?? 0,
        staffLimit: o.staffLimit,
        storageUsedBytes: o.storageUsedBytes.toString(),
        storageLimitBytes: o.storageLimitBytes.toString(),
        aiCreditsUsed: o.aiCreditsUsed,
        aiCreditsLimit: o.aiCreditsLimit,
        totalRevenueInr: (revenueByOrg.get(o.id) ?? 0) / 100,
        trialEndsAt: o.trialEndsAt,
        createdAt: o.createdAt,
      };
    });

    res.json({ organizations: formatted, page, pageSize, total });
  } catch (err: any) {
    console.error('Admin organizations error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/organizations/:id — Organization deep inspection (no raw broker secrets)
router.get('/organizations/:id', authenticate, requireRoles(['SUPER_ADMIN', 'ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  const id = organizationIdSchema.safeParse(req.params.id);
  if (!id.success) {
    res.status(400).json({ error: 'Invalid organization ID.' });
    return;
  }
  try {
    const orgId = id.data;
    const [org, batches, subscriptions, payments] = await Promise.all([
      prisma.organization.findUnique({
        where: { id: orgId },
        include: {
          owner: { select: { id: true, fullName: true, email: true, phoneNumber: true } },
          members: {
            include: { user: { select: { id: true, fullName: true, email: true, isSyntheticEmail: true } } },
            orderBy: { joinedAt: 'desc' },
          },
        },
      }),
      prisma.batch.findMany({
        where: { organizationId: orgId },
        include: { _count: { select: { students: true, teachers: true } } },
      }),
      prisma.orgSubscription.findMany({
        where: { organizationId: orgId },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.orgPayment.findMany({
        where: { organizationId: orgId },
        orderBy: { createdAt: 'desc' },
        take: 25,
        // Keep payment history independent of the seat top-up settlement fields.
        select: {
          id: true,
          organizationId: true,
          paidByUserId: true,
          razorpayPaymentId: true,
          razorpayOrderId: true,
          amount: true,
          currency: true,
          planType: true,
          billingCycle: true,
          seatCount: true,
          paymentKind: true,
          status: true,
          createdAt: true,
        },
      }),
    ]);

    if (!org) {
      res.status(404).json({ error: 'Organization not found' });
      return;
    }

    res.json({
      organization: {
        ...org,
        storageUsedBytes: org.storageUsedBytes.toString(),
        storageLimitBytes: org.storageLimitBytes.toString(),
        members: org.members.map((m) => ({
          id: m.id,
          userId: m.userId,
          role: m.role,
          orgLoginId: m.orgLoginId,
          status: m.status,
          fullName: m.user.fullName,
          email: m.user.isSyntheticEmail ? null : m.user.email,
        })),
      },
      batches,
      subscriptions,
      payments: payments.map((p) => ({ ...p, amount: p.amount / 100 })),
    });
  } catch (err: any) {
    console.error('Admin organization detail error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/admin/organizations/:id/controls — Suspend/activate org or override quotas (SUPER_ADMIN)
router.patch('/organizations/:id/controls', authenticate, requireRoles(['SUPER_ADMIN']), async (req: AuthRequest, res: Response): Promise<void> => {
  const id = organizationIdSchema.safeParse(req.params.id);
  const controls = organizationControlsSchema.safeParse(req.body);
  if (!id.success || !controls.success) {
    res.status(400).json({ error: 'Enter a valid status or quota before saving.' });
    return;
  }
  const orgId = id.data;
  try {
    const updated = await prisma.$transaction(async (tx) => {
      const org = await tx.organization.update({
        where: { id: orgId },
        data: { ...controls.data, updatedAt: new Date() },
      });

      await tx.auditLog.create({
        data: {
          adminId: req.userId!,
          action: 'ADMIN_ORG_CONTROLS_UPDATED',
          targetType: 'ORGANIZATION',
          targetId: orgId,
          details: JSON.stringify({
            status: org.status,
            seatLimit: org.seatLimit,
            staffLimit: org.staffLimit,
            aiCreditsLimit: org.aiCreditsLimit,
            storageLimitBytes: org.storageLimitBytes.toString(),
            trialEndsAt: org.trialEndsAt,
          }),
        },
      });

      return org;
    });

    invalidateOrgDataCache(orgId);
    res.json({
      organization: {
        ...updated,
        storageUsedBytes: updated.storageUsedBytes.toString(),
        storageLimitBytes: updated.storageLimitBytes.toString(),
      },
    });
  } catch (err: any) {
    if (err?.code === 'P2025') {
      res.status(404).json({ error: 'Organization not found.' });
      return;
    }
    console.error('Admin org controls error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/admin/revenue/summary — Split B2C individual revenue vs B2B organization revenue
router.get('/revenue/summary', authenticate, requireRoles(['SUPER_ADMIN']), async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    const [b2cAgg, b2bAgg, orgCount, activeOrgSeats] = await Promise.all([
      prisma.payment.aggregate({
        where: { status: 'captured' },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.orgPayment.aggregate({
        where: { status: 'captured' },
        _sum: { amount: true },
        _count: { id: true },
      }),
      prisma.organization.count(),
      prisma.organizationMember.count({ where: { role: 'STUDENT', status: 'ACTIVE' } }),
    ]);

    const b2cInr = (b2cAgg._sum.amount ?? 0) / 100;
    const b2bInr = (b2bAgg._sum.amount ?? 0) / 100;

    res.json({
      b2c: { revenueInr: b2cInr, capturedPayments: b2cAgg._count.id },
      b2b: { revenueInr: b2bInr, capturedPayments: b2bAgg._count.id, totalOrganizations: orgCount, activeOrgSeats },
      totalRevenueInr: b2cInr + b2bInr,
    });
  } catch (err: any) {
    console.error('Admin revenue summary error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
