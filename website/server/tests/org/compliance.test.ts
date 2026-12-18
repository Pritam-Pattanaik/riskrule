import test from 'node:test';
import assert from 'node:assert/strict';

import { evaluateDailyCompliance, getIndiaTradingDayRange, rankRedFlagStudents } from '../../src/lib/orgCompliance';

test('compliance follows the India trading date across UTC and IST midnight', () => {
  const range = getIndiaTradingDayRange(new Date('2026-12-02T18:30:00Z'));
  assert.equal(range.start.toISOString(), '2026-12-02T18:30:00.000Z');
  assert.equal(range.end.toISOString(), '2026-12-03T18:29:59.999Z');
  const utcMidnight = getIndiaTradingDayRange(new Date('2026-12-03T00:00:00Z'));
  assert.equal(utcMidnight.start.getTime(), range.start.getTime());
});

test('evaluateDailyCompliance scores a fully disciplined 5/5 trading day', () => {
  const res = evaluateDailyCompliance({
    hasPreMarketPlan: true,
    hasBrokerSyncedToday: true,
    hasActiveBrokerConnection: true,
    hasPostMarketReflection: true,
    trades: [
      {
        disciplineScore: 88,
        ruleBreachCount: 0,
        hasScreenshot: true,
        hasNotesOrMistakes: true,
      },
    ],
  });

  assert.equal(res.completedCount, 5);
  assert.equal(res.compliancePercent, 100);
  assert.equal(res.steps.rulesAdhered, 'PASS');
  assert.equal(res.steps.evidenceAttached, true);
});

test('evaluateDailyCompliance flags rule breaches and missing evidence accurately', () => {
  const res = evaluateDailyCompliance({
    hasPreMarketPlan: true,
    hasBrokerSyncedToday: false,
    hasActiveBrokerConnection: true,
    hasPostMarketReflection: false,
    trades: [
      {
        disciplineScore: 40,
        ruleBreachCount: 2,
        hasScreenshot: false,
        hasNotesOrMistakes: false,
      },
    ],
  });

  assert.equal(res.steps.rulesAdhered, 'BREACH');
  assert.equal(res.steps.evidenceAttached, false);
  assert.equal(res.steps.brokerSynced, true); // active broker + trades synced
  assert.equal(res.completedCount, 2); // preMarketPlan + brokerSynced
  assert.equal(res.compliancePercent, 40);
});

test('rankRedFlagStudents prioritizes active rule breaches above inactivity', () => {
  const ranked = rankRedFlagStudents([
    {
      studentUserId: 's-clean',
      orgLoginId: 'ST-01',
      fullName: 'Clean Trader',
      batchNames: ['Batch A'],
      ruleBreachesToday: 0,
      criticalCoachPatterns: 0,
      daysSinceLastSyncOrTrade: 0,
      avgDisciplineScore: 84,
    },
    {
      studentUserId: 's-inactive',
      orgLoginId: 'ST-02',
      fullName: 'Inactive Trader',
      batchNames: ['Batch A'],
      ruleBreachesToday: 0,
      criticalCoachPatterns: 0,
      daysSinceLastSyncOrTrade: 5,
      avgDisciplineScore: 70,
    },
    {
      studentUserId: 's-breach',
      orgLoginId: 'ST-03',
      fullName: 'Tilted Trader',
      batchNames: ['Batch A'],
      ruleBreachesToday: 2,
      criticalCoachPatterns: 1,
      daysSinceLastSyncOrTrade: 0,
      avgDisciplineScore: 41,
    },
  ]);

  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].studentUserId, 's-breach');
  assert.ok(ranked[0].flags.includes('RULE_BREACH_TODAY'));
  assert.ok(ranked[0].flags.includes('CRITICAL_BEHAVIOR_PATTERN'));
  assert.equal(ranked[1].studentUserId, 's-inactive');
});
