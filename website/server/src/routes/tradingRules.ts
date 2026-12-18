import { Router, Response } from 'express';
import { prisma } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { resolveEffectiveRulesForUser } from '../services/orgRuleService';
import { invalidateTradingRulesCache, orgScopeKey, tradingRulesCache } from '../lib/runtimeCache';

const router = Router();

// GET /api/trading-rules
router.get('/', authenticate, async (req: AuthRequest, res: Response): Promise<any> => {
  try {
    const cacheKey = `${orgScopeKey(req.orgId)}:${req.userId!}`;
    if (tradingRulesCache.has(cacheKey)) {
      return res.json(tradingRulesCache.get(cacheKey));
    }

    if (req.orgId) {
      const resolved = await resolveEffectiveRulesForUser(req.userId!, req.orgId);
      const payload = (!resolved.personal && !resolved.batchTemplate)
        ? null
        : {
            ...(resolved.personal || {}),
            ...resolved.effective,
            batchTemplate: resolved.batchTemplate,
          };
      tradingRulesCache.set(cacheKey, payload);
      return res.json(payload);
    }

    const rules = await prisma.tradingRule.findUnique({
      where: { userId: req.userId! },
    });
    const payload = rules || null;
    tradingRulesCache.set(cacheKey, payload);
    res.json(payload);
  } catch (err: any) {
    console.error('Trading rules error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/trading-rules
router.post('/', authenticate, async (req: AuthRequest, res: Response): Promise<any> => {
  try {
    const {
      windowStart, windowEnd,
      maxTradesPerDay, maxDailyLoss, maxLossPerTrade,
      allowedInstruments, allowedMarkets,
      description, customRules,
    } = req.body;

    let payload: any = {
      windowStart: windowStart || null,
      windowEnd: windowEnd || null,
      maxTradesPerDay: maxTradesPerDay || null,
      maxDailyLoss: maxDailyLoss ? String(maxDailyLoss) : null,
      maxLossPerTrade: maxLossPerTrade ? String(maxLossPerTrade) : null,
      allowedInstruments: allowedInstruments?.length ? allowedInstruments : [],
      allowedMarkets: allowedMarkets?.length ? allowedMarkets : [],
      description: description || null,
      customRules: Array.isArray(customRules) ? customRules : [],
      updatedAt: new Date(),
    };

    if (req.orgId) {
      const { batchTemplate } = await resolveEffectiveRulesForUser(req.userId!, req.orgId);
      if (batchTemplate?.floorLocked) {
        const { mergeBatchAndStudentRules } = await import('../lib/orgRuleClamping');
        const clamped = mergeBatchAndStudentRules(batchTemplate, {
          windowStart: payload.windowStart,
          windowEnd: payload.windowEnd,
          maxTradesPerDay: payload.maxTradesPerDay ? Number(payload.maxTradesPerDay) : null,
          maxDailyLoss: payload.maxDailyLoss ? Number(payload.maxDailyLoss) : null,
          maxLossPerTrade: payload.maxLossPerTrade ? Number(payload.maxLossPerTrade) : null,
          allowedInstruments: payload.allowedInstruments,
          allowedMarkets: payload.allowedMarkets,
          customRules: payload.customRules,
        });
        payload = {
          ...payload,
          windowStart: clamped.windowStart,
          windowEnd: clamped.windowEnd,
          maxTradesPerDay: clamped.maxTradesPerDay,
          maxDailyLoss: clamped.maxDailyLoss !== null ? String(clamped.maxDailyLoss) : null,
          maxLossPerTrade: clamped.maxLossPerTrade !== null ? String(clamped.maxLossPerTrade) : null,
          allowedInstruments: clamped.allowedInstruments,
          allowedMarkets: clamped.allowedMarkets,
          customRules: clamped.customRules,
        };
      }
    }

    const result = await prisma.tradingRule.upsert({
      where: { userId: req.userId! },
      update: payload,
      create: { userId: req.userId!, ...payload },
    });

    invalidateTradingRulesCache(req.userId!, req.orgId);
    res.json(result);
  } catch (err: any) {
    console.error('Trading rules error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
