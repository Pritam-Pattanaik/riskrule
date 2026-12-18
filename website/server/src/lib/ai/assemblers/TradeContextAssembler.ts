import { prisma } from '../../../db';
import { cache } from '../../redis';
import { logger } from '../../logger';
import { runAllPatterns, computeFullStats, analyzeDisciplineCorrelation, analyzeSymbolPerformance, BehavioralPattern } from '../analytics';
import { TradeContextSerializer } from '../TradeContextSerializer';
import { wrapUserData } from '../promptGuard';

export interface AssembledTradeContext {
  totalTrades: number;
  recentTradesSerialized: string;
  statsSerialized: string;
  patterns: BehavioralPattern[];
  disciplineCorrelation: any;
  symbolPerformance: any;
  rawRecentTrades: any[];
}

export class TradeContextAssembler {
  private static CACHE_TTL_SECONDS = 300; // 5 minutes

  static async assemble(userId: string, organizationId: string | null = null): Promise<AssembledTradeContext> {
    const cacheKey = `ai:trade-context:${userId}`;

    // 1. Try cache
    try {
      const cached = await cache.get(cacheKey);
      if (cached) {
        const entry = JSON.parse(cached);
        if (entry.organizationId === organizationId && entry.context) return entry.context;
      }
    } catch (err: any) {
      logger.warn(`[TradeContextAssembler] Cache get failed: ${err.message}`);
    }

    // 2. Fetch up to 100 most recent trades for calculations
    const trades = await prisma.trade.findMany({
      where: { userId, organizationId },
      orderBy: { date: 'desc' },
      take: 100,
      include: { strategy: { select: { id: true, name: true, userId: true } } },
    });

    const closedTrades = trades.filter(trade => trade.status === 'WIN' || trade.status === 'LOSS' || trade.status === 'BREAKEVEN');
    if (closedTrades.length === 0) {
      const emptyResult: AssembledTradeContext = {
        totalTrades: 0,
        recentTradesSerialized: 'No closed trades in the current workspace sample.',
        statsSerialized: 'Closed trades: 0.',
        patterns: [],
        disciplineCorrelation: { highDiscWinRate: 0, lowDiscWinRate: 0, delta: 0 },
        symbolPerformance: { best: 'N/A', worst: 'N/A', winRates: {} },
        rawRecentTrades: [],
      };
      return emptyResult;
    }

    // 3. Deterministic Computations
    const recentClosedTrades = closedTrades.slice().sort((left, right) =>
      (right.exitTime ?? right.date).getTime() - (left.exitTime ?? left.date).getTime(),
    );
    const rangeStart = recentClosedTrades[recentClosedTrades.length - 1];
    const rangeEnd = recentClosedTrades[0];
    const dateRange = `${TradeContextSerializer.formatDate(rangeStart.exitTime ?? rangeStart.date)} to ${TradeContextSerializer.formatDate(rangeEnd.exitTime ?? rangeEnd.date)}`;
    const strategies = new Map<string, { label: string; trades: typeof closedTrades }>();
    for (const trade of closedTrades) {
      if (!trade.strategy || trade.strategy.userId !== userId) continue;
      const group = strategies.get(trade.strategy.id) ?? { label: trade.strategy.name, trades: [] };
      group.trades.push(trade);
      strategies.set(trade.strategy.id, group);
    }
    const strategyStats = [...strategies.values()]
      .sort((left, right) => right.trades.length - left.trades.length)
      .slice(0, 8)
      .map(group => {
        const stats = computeFullStats(group.trades);
        return `• ${wrapUserData('strategy_name', group.label, 80)}: ${stats.totalTrades} closed trades, ${stats.winRate}% win rate, ${TradeContextSerializer.formatPnl(stats.totalPnl)} net P&L`;
      });

    const result: AssembledTradeContext = {
      totalTrades: closedTrades.length,
      recentTradesSerialized: TradeContextSerializer.serializeRecentTrades(recentClosedTrades, 5),
      statsSerialized: [
        `Closed-trade sample: ${closedTrades.length} from the ${trades.length} most recent workspace records (${dateRange}, IST).`,
        TradeContextSerializer.serializeStats(computeFullStats(closedTrades), closedTrades.some(trade => trade.status === 'LOSS')),
        strategyStats.length ? `Recorded strategy results (up to 8 with the most trades):\n${strategyStats.join('\n')}` : 'No strategy assignments in this sample.',
      ].join('\n'),
      patterns: runAllPatterns(closedTrades),
      disciplineCorrelation: analyzeDisciplineCorrelation(closedTrades),
      symbolPerformance: analyzeSymbolPerformance(closedTrades),
      rawRecentTrades: recentClosedTrades.slice(0, 5),
    };

    // 4. Save to cache
    try {
      await cache.setex(cacheKey, this.CACHE_TTL_SECONDS, JSON.stringify({ organizationId, context: result }));
    } catch (err: any) {
      logger.warn(`[TradeContextAssembler] Cache set failed: ${err.message}`);
    }

    return result;
  }

  static async clearCache(userId: string): Promise<void> {
    try {
      await cache.del(`ai:trade-context:${userId}`);
    } catch (err: any) {
      logger.warn(`[TradeContextAssembler] Cache del failed: ${err.message}`);
    }
  }
}
