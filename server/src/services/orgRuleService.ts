import { prisma } from '../db';
import {
  BatchRuleTemplateShape,
  TradingRuleShape,
  mergeBatchAndStudentRules,
} from '../lib/orgRuleClamping';

/**
 * Resolves a user's effective trading rules, merging personal TradingRule with
 * any assigned organization BatchRuleTemplate (enforcing floor locks when active).
 */
export async function resolveEffectiveRulesForUser(
  userId: string,
  orgId?: string | null,
): Promise<{
  effective: TradingRuleShape & { lockedByBatch: boolean };
  personal: any | null;
  batchTemplate: (BatchRuleTemplateShape & { batchId: string; batchName: string }) | null;
}> {
  const personal = await prisma.tradingRule.findUnique({ where: { userId } });

  const studentRule: Partial<TradingRuleShape> | null = personal
    ? {
        windowStart: personal.windowStart,
        windowEnd: personal.windowEnd,
        maxTradesPerDay: personal.maxTradesPerDay,
        maxDailyLoss: personal.maxDailyLoss ? parseFloat(String(personal.maxDailyLoss)) : null,
        maxLossPerTrade: personal.maxLossPerTrade ? parseFloat(String(personal.maxLossPerTrade)) : null,
        allowedInstruments: personal.allowedInstruments,
        allowedMarkets: personal.allowedMarkets,
        customRules: personal.customRules,
      }
    : null;

  let batchTemplate: (BatchRuleTemplateShape & { batchId: string; batchName: string }) | null = null;

  if (orgId) {
    const enrollment = await prisma.batchStudent.findFirst({
      where: {
        member: { organizationId: orgId, userId, status: 'ACTIVE' },
        batch: { isActive: true, ruleTemplate: { isNot: null } },
      },
      orderBy: { enrolledAt: 'desc' },
      include: {
        batch: {
          select: {
            id: true,
            name: true,
            ruleTemplate: true,
          },
        },
      },
    });

    if (enrollment?.batch?.ruleTemplate) {
      const tpl = enrollment.batch.ruleTemplate;
      batchTemplate = {
        batchId: enrollment.batch.id,
        batchName: enrollment.batch.name,
        windowStart: tpl.windowStart,
        windowEnd: tpl.windowEnd,
        maxTradesPerDay: tpl.maxTradesPerDay,
        maxDailyLoss: tpl.maxDailyLoss ? parseFloat(String(tpl.maxDailyLoss)) : null,
        maxLossPerTrade: tpl.maxLossPerTrade ? parseFloat(String(tpl.maxLossPerTrade)) : null,
        allowedInstruments: tpl.allowedInstruments,
        allowedMarkets: tpl.allowedMarkets,
        customRules: tpl.customRules,
        floorLocked: tpl.floorLocked,
      };
    }
  }

  const effective = mergeBatchAndStudentRules(batchTemplate, studentRule);
  return { effective, personal, batchTemplate };
}
