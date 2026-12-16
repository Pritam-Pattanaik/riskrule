import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { computeDailyDisciplineSummaries } from '../lib/discipline/disciplineSummary';
import { createNotification } from '../services/notificationService';
import { CoachMemoryWriter } from '../services/CoachMemoryWriter';
import { ContextService } from '../lib/ai/ContextService';
import { dashboardTradesCache, invalidateUserTradingData, orgScopeKey } from '../lib/runtimeCache';

const router = Router();
const tradeScope = (req: AuthRequest) => ({ userId: req.userId!, organizationId: req.orgId ?? null });

async function canAssignStrategy(req: AuthRequest, value: unknown): Promise<boolean> {
  if (value === undefined || value === null || value === '') return true;
  const strategyId = z.string().uuid().safeParse(value);
  if (!strategyId.success) return false;
  return Boolean(await prisma.strategy.findFirst({
    where: { id: strategyId.data, OR: [{ userId: req.userId! }, { isDefault: true, isActive: true }] },
    select: { id: true },
  }));
}

// GET /api/trades/summary/daily
router.get('/summary/daily', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const cacheKey = `${orgScopeKey(req.orgId)}:${req.userId!}:daily:${String(req.query.from || 'all')}`;
    const cached = dashboardTradesCache.get(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const fromDate = req.query.from ? new Date(req.query.from as string) : undefined;
    const trades = await prisma.trade.findMany({
      where: {
        ...tradeScope(req),
        ...(fromDate ? { date: { gte: fromDate } } : {}),
      },
      select: {
        date: true,
        exitTime: true,
        disciplineScore: true,
        disciplineSignals: true,
        disciplineReasons: true,
      },
      orderBy: { date: 'asc' }
    });
    const summaries = computeDailyDisciplineSummaries(trades);
    dashboardTradesCache.set(cacheKey, summaries);
    res.json(summaries);
  } catch (err: any) {
    console.error('Get daily summaries error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// GET /api/trades
router.get('/', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const limit = req.query.limit ? Math.min(Math.max(Number(req.query.limit), 1), 500) : undefined;
    const skip = req.query.skip ? Math.max(Number(req.query.skip), 0) : undefined;
    const cacheKey = `${orgScopeKey(req.orgId)}:${req.userId!}:list:${limit ?? 'all'}:${skip ?? 0}`;
    const cached = dashboardTradesCache.get(cacheKey);
    if (cached) {
      res.json(cached);
      return;
    }

    const result = await prisma.trade.findMany({
      where: tradeScope(req),
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      ...(limit ? { take: limit } : {}),
      ...(skip ? { skip } : {}),
    });
    dashboardTradesCache.set(cacheKey, result);
    res.json(result);
  } catch (err: any) {
    console.error('Get trades error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/trades
router.post('/', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const body = req.body;
    if (!await canAssignStrategy(req, body.strategyId)) {
      res.status(400).json({ error: 'Strategy is unavailable' });
      return;
    }
    const trade = await prisma.trade.create({
      data: {
        userId: req.userId!,
        organizationId: req.orgId || null,
        broker: body.broker || 'manual',
        brokerTradeId: body.brokerTradeId || null,
        date: new Date(body.date),
        symbol: body.symbol,
        market: body.market,
        instrumentType: body.instrumentType,
        direction: body.direction || null,
        entryPrice: body.entryPrice?.toString() || null,
        exitPrice: body.exitPrice?.toString() || null,
        quantity: body.quantity?.toString() || null,
        pnl: body.pnl?.toString() || null,
        charges: body.charges?.toString() || null,
        netPnl: body.netPnl?.toString() || null,
        status: body.status || null,
        strategyId: body.strategyId || null,
        setupDescription: body.setupDescription || null,
        mindset: body.mindset || null,
        decisionNotes: body.decisionNotes || null,
        learnings: body.learnings || null,
        disciplineScore: body.disciplineScore || null,
        disciplineReasons: body.disciplineReasons || null,
        disciplineSignals: body.disciplineSignals || null,
        disciplineVersion: body.disciplineVersion || 1,
        isManualOverride: body.isManualOverride || false,
        manualScore: body.manualScore || null,
        computedAt: body.computedAt ? new Date(body.computedAt) : null,
        tags: body.tags || [],
        stopLoss: body.stopLoss?.toString() || null,
        mistakes: body.mistakes || [],
        checklist: body.checklist || null,
        source: 'manual',
      },
    });

    invalidateUserTradingData(req.userId!, req.orgId);
    res.status(201).json(trade);

    // Asynchronous background memory sync & cache invalidation (non-blocking)
    ContextService.invalidateUserCache(req.userId!).catch(() => {});
    CoachMemoryWriter.sync(req.userId!).catch(() => {});
  } catch (err: any) {
    console.error('Create trade error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// PATCH /api/trades/:id
router.patch('/:id', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    const body = req.body;

    const updates: any = { updatedAt: new Date() };
    if (body.date !== undefined) updates.date = new Date(body.date);
    if (body.symbol !== undefined) updates.symbol = body.symbol;
    if (body.market !== undefined) updates.market = body.market;
    if (body.instrumentType !== undefined) updates.instrumentType = body.instrumentType;
    if (body.direction !== undefined) updates.direction = body.direction;
    if (body.entryPrice !== undefined) updates.entryPrice = body.entryPrice?.toString();
    if (body.exitPrice !== undefined) updates.exitPrice = body.exitPrice?.toString();
    if (body.quantity !== undefined) updates.quantity = body.quantity?.toString();
    if (body.pnl !== undefined) updates.pnl = body.pnl?.toString();
    if (body.charges !== undefined) updates.charges = body.charges?.toString();
    if (body.netPnl !== undefined) updates.netPnl = body.netPnl?.toString();
    if (body.status !== undefined) updates.status = body.status;
    if (body.strategyId !== undefined) updates.strategyId = body.strategyId || null;
    if (body.setupDescription !== undefined) updates.setupDescription = body.setupDescription;
    if (body.mindset !== undefined) updates.mindset = body.mindset;
    if (body.decisionNotes !== undefined) updates.decisionNotes = body.decisionNotes;
    if (body.learnings !== undefined) updates.learnings = body.learnings;
    if (body.disciplineScore !== undefined) updates.disciplineScore = body.disciplineScore;
    if (body.disciplineReasons !== undefined) updates.disciplineReasons = body.disciplineReasons;
    if (body.disciplineSignals !== undefined) updates.disciplineSignals = body.disciplineSignals;
    if (body.disciplineVersion !== undefined) updates.disciplineVersion = body.disciplineVersion;
    if (body.isManualOverride !== undefined) updates.isManualOverride = body.isManualOverride;
    if (body.manualScore !== undefined) updates.manualScore = body.manualScore;
    if (body.computedAt !== undefined) updates.computedAt = body.computedAt ? new Date(body.computedAt) : null;
    if (body.tags !== undefined) updates.tags = body.tags;
    if (body.stopLoss !== undefined) updates.stopLoss = body.stopLoss?.toString();
    if (body.mistakes !== undefined) updates.mistakes = body.mistakes;
    if (body.checklist !== undefined) updates.checklist = body.checklist;

    const existing = await prisma.trade.findFirst({
      where: { id, ...tradeScope(req) },
    });

    if (!existing) {
      res.status(404).json({ error: 'Trade not found' });
      return;
    }
    if (!await canAssignStrategy(req, body.strategyId)) {
      res.status(400).json({ error: 'Strategy is unavailable' });
      return;
    }

    const updated = await prisma.trade.update({
      where: { id, ...tradeScope(req) },
      data: updates,
    });

    // Check specific changes for notifications
    if (body.strategyId && existing.strategyId !== body.strategyId) {
      await createNotification({
        userId: req.userId!,
        title: 'Strategy Assigned',
        description: `Strategy applied to trade ${existing.symbol}`,
        category: 'Trading',
        priority: 'Information',
      });
    }

    if (body.isManualOverride && !existing.isManualOverride) {
      await createNotification({
        userId: req.userId!,
        title: 'Manual Discipline Override',
        description: `Discipline score manually overridden for ${existing.symbol}`,
        category: 'Risk',
        priority: 'Warning',
      });
    }

    invalidateUserTradingData(req.userId!, req.orgId);
    res.json(updated);

    // Asynchronous background memory sync & cache invalidation (non-blocking)
    ContextService.invalidateUserCache(req.userId!).catch(() => {});
    CoachMemoryWriter.sync(req.userId!).catch(() => {});
  } catch (err: any) {
    console.error('Update trade error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// DELETE /api/trades/:id
router.delete('/:id', authenticate, async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const id = req.params.id as string;
    await prisma.trade.deleteMany({
      where: { id, ...tradeScope(req) },
    });

    invalidateUserTradingData(req.userId!, req.orgId);
    res.json({ success: true });

    // Asynchronous background memory sync & cache invalidation (non-blocking)
    ContextService.invalidateUserCache(req.userId!).catch(() => {});
    CoachMemoryWriter.sync(req.userId!).catch(() => {});
  } catch (err: any) {
    console.error('Delete trade error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
