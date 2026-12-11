import { prisma } from '../../../db';
import { cache } from '../../redis';
import { logger } from '../../logger';
import { wrapUserData } from '../promptGuard';
import { resolveEffectiveRulesForUser } from '../../../services/orgRuleService';

export interface AssembledUserProfile {
  rulesSerialized: string;
  strategiesSerialized: string;
  goalsSerialized: string;
}

export class UserProfileAssembler {
  private static CACHE_TTL_SECONDS = 3600; // 1 hour

  static async assemble(userId: string, organizationId: string | null = null): Promise<AssembledUserProfile> {
    const cacheKey = `ai:user-profile:${userId}`;

    try {
      const cached = organizationId ? null : await cache.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch (err: any) {
      logger.warn(`[UserProfileAssembler] Cache get failed: ${err.message}`);
    }

    const [rules, strategies, goals] = await Promise.all([
      organizationId
        ? resolveEffectiveRulesForUser(userId, organizationId).then(({ personal, effective }) => ({ ...personal, ...effective }))
        : prisma.tradingRule.findFirst({ where: { userId } }),
      prisma.strategy.findMany({ where: { userId }, take: 10 }),
      prisma.goal.findMany({ where: { userId, active: true }, take: 5 }),
    ]);

    // Format rules
    let rulesSerialized = 'No custom trading rules defined.';
    if (rules) {
      const ruleItems: string[] = [];
      if (rules.windowStart && rules.windowEnd) {
        ruleItems.push(`• Allowed Trading Window: ${rules.windowStart} to ${rules.windowEnd}`);
      }
      if (rules.maxTradesPerDay) {
        ruleItems.push(`• Max Trades Per Day: ${rules.maxTradesPerDay}`);
      }
      if (rules.maxDailyLoss) {
        ruleItems.push(`• Max Daily Loss Limit: ₹${rules.maxDailyLoss.toString()}`);
      }
      if (rules.maxLossPerTrade) {
        ruleItems.push(`• Max Loss Per Trade: ₹${rules.maxLossPerTrade.toString()}`);
      }
      if (rules.allowedMarkets && rules.allowedMarkets.length > 0) {
        ruleItems.push(`• Allowed Markets: ${wrapUserData('allowed_markets', rules.allowedMarkets.join(', '), 120)}`);
      }
      if (rules.allowedInstruments && rules.allowedInstruments.length > 0) {
        ruleItems.push(`• Allowed Instruments: ${wrapUserData('allowed_instruments', rules.allowedInstruments.join(', '), 120)}`);
      }
      if ((rules as any).description) {
        ruleItems.push(`• Trading Manifesto / Philosophy: ${wrapUserData('rule_manifesto', (rules as any).description, 300)}`);
      }
      if ((rules as any).customRules && (rules as any).customRules.length > 0) {
        const safeRules = (rules as any).customRules.slice(0, 10).map((r: string) => wrapUserData('custom_rule', r, 150));
        ruleItems.push(`• Core Discipline Commandments:\n  - ${safeRules.join('\n  - ')}`);
      }
      if (ruleItems.length > 0) {
        rulesSerialized = ruleItems.join('\n');
      }
    }

    // Format strategies
    const strategiesSerialized = strategies.length > 0
      ? strategies.map(s => `• ${wrapUserData('strategy_name', s.name, 80)}${s.description ? ` (${wrapUserData('strategy_desc', s.description, 200)})` : ''}${s.rules ? ` - Rules: ${wrapUserData('strategy_rules', s.rules, 200)}` : ''}`).join('\n')
      : 'No explicit strategies defined.';

    // Format goals
    const goalsSerialized = goals.length > 0
      ? goals.map(g => `• [${String(g.type || '').toUpperCase().slice(0, 20)}] ${wrapUserData('goal_desc', g.description, 200)}${g.target ? ` (Target: ${wrapUserData('goal_target', g.target, 80)})` : ''}`).join('\n')
      : 'No active accountability goals.';

    const result: AssembledUserProfile = {
      rulesSerialized,
      strategiesSerialized,
      goalsSerialized,
    };

    try {
      if (!organizationId) await cache.setex(cacheKey, this.CACHE_TTL_SECONDS, JSON.stringify(result));
    } catch (err: any) {
      logger.warn(`[UserProfileAssembler] Cache set failed: ${err.message}`);
    }

    return result;
  }

  static async clearCache(userId: string): Promise<void> {
    try {
      await cache.del(`ai:user-profile:${userId}`);
    } catch (err: any) {
      logger.warn(`[UserProfileAssembler] Cache del failed: ${err.message}`);
    }
  }
}
