import test from 'node:test';
import assert from 'node:assert/strict';
import { neonConfig } from '@neondatabase/serverless';
import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaPg } from '@prisma/adapter-pg';
import { createPrismaAdapter, shouldUseNeonAdapter } from '../../src/db/adapterFactory';
import { formatShortDbError, isPipelineDbConnectivityError } from '../../src/db/pipeline';
import { cache } from '../../src/lib/redis';
import {
  clearAllRuntimeCaches,
  dashboardTradesCache,
  invalidateAllStrategiesCache,
  invalidateOrgDataCache,
  invalidatePlatformRulesCache,
  invalidateTradingRulesCache,
  invalidateUserAuthCache,
  invalidateUserTradingData,
  marketHolidaysCache,
  orgLiteCache,
  orgMembershipCache,
  orgScopeKey,
  platformRulesCache,
  strategiesCache,
  tradingRulesCache,
  userAuthCache,
} from '../../src/lib/runtimeCache';
import { economicCalendarService } from '../../src/market/EconomicCalendarService';

test('Neon adapter selector picks Neon serverless for neon.tech URLs and pg for loopback', () => {
  const prevForcePg = process.env.PRISMA_USE_PG_ADAPTER;
  const prevForceNeon = process.env.PRISMA_USE_NEON_ADAPTER;

  try {
    delete process.env.PRISMA_USE_PG_ADAPTER;
    delete process.env.PRISMA_USE_NEON_ADAPTER;

    const neonUrl = 'postgresql://user:pass@ep-misty-cloud-1234.us-east-2.aws.neon.tech/riskrule?sslmode=require';
    assert.equal(shouldUseNeonAdapter(neonUrl), true);

    const neonAdapter = createPrismaAdapter(neonUrl);
    assert.ok(neonAdapter instanceof PrismaNeon);
    assert.equal(neonConfig.poolQueryViaFetch, true);

    assert.equal(shouldUseNeonAdapter('postgresql://user:pass@localhost:5432/riskrule'), false);
    assert.equal(shouldUseNeonAdapter('postgresql://user:pass@127.0.0.1:5432/riskrule'), false);
    assert.equal(shouldUseNeonAdapter('postgresql://user:pass@[::1]:5432/riskrule'), false);
    assert.equal(shouldUseNeonAdapter('postgresql://user:pass@postgres.internal:5432/riskrule'), false);

    const localAdapter = createPrismaAdapter('postgresql://user:pass@127.0.0.1:5432/riskrule');
    assert.ok(localAdapter instanceof PrismaPg);

    process.env.PRISMA_USE_PG_ADAPTER = 'true';
    assert.equal(shouldUseNeonAdapter(neonUrl), false);
    assert.ok(createPrismaAdapter(neonUrl) instanceof PrismaPg);

    delete process.env.PRISMA_USE_PG_ADAPTER;
    process.env.PRISMA_USE_NEON_ADAPTER = 'true';
    assert.equal(shouldUseNeonAdapter('postgresql://user:pass@127.0.0.1:5432/riskrule'), false);
    assert.equal(shouldUseNeonAdapter('postgresql://user:pass@pg-proxy.example.com:5432/riskrule'), true);
  } finally {
    if (prevForcePg === undefined) delete process.env.PRISMA_USE_PG_ADAPTER;
    else process.env.PRISMA_USE_PG_ADAPTER = prevForcePg;

    if (prevForceNeon === undefined) delete process.env.PRISMA_USE_NEON_ADAPTER;
    else process.env.PRISMA_USE_NEON_ADAPTER = prevForceNeon;
  }
});

test('in-memory LRU cache supports set, setex, get, del, and delByPrefix without Redis', async () => {
  await cache.set('test:prefix:alpha', 'one', 60);
  await cache.setex('test:prefix:beta', 60, 'two');
  await cache.set('test:other:gamma', 'three', 60);

  assert.equal(await cache.get('test:prefix:alpha'), 'one');
  assert.equal(await cache.get('test:prefix:beta'), 'two');
  assert.equal(await cache.get('test:other:gamma'), 'three');

  await cache.delByPrefix('test:prefix:');
  assert.equal(await cache.get('test:prefix:alpha'), null);
  assert.equal(await cache.get('test:prefix:beta'), null);
  assert.equal(await cache.get('test:other:gamma'), 'three');

  await cache.del('test:other:gamma');
  assert.equal(await cache.get('test:other:gamma'), null);
});

test('runtimeCache write invalidation helpers isolate users and organizations accurately', async () => {
  clearAllRuntimeCaches();
  const userA = '11111111-1111-4111-8111-111111111111';
  const userB = '22222222-2222-4222-8222-222222222222';
  const org1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const org2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

  userAuthCache.set(userA, { id: userA });
  userAuthCache.set(`me:${orgScopeKey(null)}:${userA}:USER:PRO::false`, { payload: { user: { id: userA } } });
  userAuthCache.set(`me:${orgScopeKey(org1)}:${userA}:USER:FREE:ACTIVE:STUDENT:false`, { payload: { user: { id: userA } } });
  userAuthCache.set(`me:${orgScopeKey(null)}:${userB}:USER:FREE::false`, { payload: { user: { id: userB } } });
  orgMembershipCache.set(`${org1}:${userA}`, { role: 'STUDENT' });
  orgMembershipCache.set(`${org1}:${userB}`, { role: 'STUDENT' });

  invalidateUserAuthCache(userA);
  assert.equal(userAuthCache.get(userA), undefined);
  assert.equal(userAuthCache.get(`me:personal:${userA}:USER:PRO::false`), undefined);
  assert.equal(userAuthCache.get(`me:${org1}:${userA}:USER:FREE:ACTIVE:STUDENT:false`), undefined);
  assert.ok(userAuthCache.get(`me:personal:${userB}:USER:FREE::false`));
  assert.equal(orgMembershipCache.get(`${org1}:${userA}`), undefined);
  assert.ok(orgMembershipCache.get(`${org1}:${userB}`));

  dashboardTradesCache.set(`${org1}:${userA}:list`, [{ id: 't1' }]);
  dashboardTradesCache.set(`${org1}:${userB}:list`, [{ id: 't2' }]);
  strategiesCache.set(userA, [{ id: 's1' }]);
  strategiesCache.set(userB, [{ id: 's2' }]);
  orgLiteCache.set(`${org1}:overview:ORG_OWNER:all:ACTIVE`, { ok: true });
  orgLiteCache.set(`${org2}:overview:ORG_OWNER:all:ACTIVE`, { ok: true });
  await cache.set(`analytics:${org1}:${userA}:v1`, '{"score":90}', 60);
  await cache.set(`analytics:${org1}:${userB}:v1`, '{"score":80}', 60);

  invalidateUserTradingData(userA, org1);
  assert.equal(dashboardTradesCache.get(`${org1}:${userA}:list`), undefined);
  assert.ok(dashboardTradesCache.get(`${org1}:${userB}:list`));
  assert.equal(strategiesCache.get(userA), undefined);
  assert.ok(strategiesCache.get(userB));
  assert.equal(orgLiteCache.get(`${org1}:overview:ORG_OWNER:all:ACTIVE`), undefined);
  assert.ok(orgLiteCache.get(`${org2}:overview:ORG_OWNER:all:ACTIVE`));
  assert.equal(await cache.get(`analytics:${org1}:${userA}:v1`), null);
  assert.equal(await cache.get(`analytics:${org1}:${userB}:v1`), '{"score":80}');

  tradingRulesCache.set(`${org1}:${userA}`, { maxDailyLoss: 5000 });
  invalidateTradingRulesCache(userA, org1);
  assert.equal(tradingRulesCache.get(`${org1}:${userA}`), undefined);

  platformRulesCache.set('global', [{ id: 'r1' }]);
  invalidatePlatformRulesCache();
  assert.equal(platformRulesCache.get('global'), undefined);

  userAuthCache.set(`me:${org1}:${userB}:USER:FREE:ACTIVE:STUDENT:false`, { payload: { user: { id: userB } } });
  tradingRulesCache.set(`${org1}:${userB}`, { maxDailyLoss: 3000 });
  orgLiteCache.set(`${org1}:students:ORG_OWNER:all:all`, { students: [] });
  invalidateOrgDataCache(org1);
  assert.equal(userAuthCache.get(`me:${org1}:${userB}:USER:FREE:ACTIVE:STUDENT:false`), undefined);
  assert.equal(tradingRulesCache.get(`${org1}:${userB}`), undefined);
  assert.equal(orgLiteCache.get(`${org1}:students:ORG_OWNER:all:all`), undefined);
  assert.ok(orgLiteCache.get(`${org2}:overview:ORG_OWNER:all:ACTIVE`));

  invalidateAllStrategiesCache();
  assert.equal(strategiesCache.get(userB), undefined);
  assert.equal(await cache.get(`analytics:${org1}:${userB}:v1`), null);
});

test('economicCalendarService caches annual NSE holidays in marketHolidaysCache', async () => {
  marketHolidaysCache.clear();

  const first = await economicCalendarService.getMarketHolidays(2026);
  const second = await economicCalendarService.getMarketHolidays(2026);

  assert.ok(first.length >= 10);
  assert.strictEqual(first, second);
  assert.equal(first[0].date, '2026-01-26');
  assert.equal(first[0].occasion, 'Republic Day');
  assert.ok(marketHolidaysCache.has('nse:holidays:2026'));
});

test('pipeline DB error helpers extract single-line cause and classify TLS/connectivity errors', () => {
  const multiLinePrismaError = new Error(
    '\nInvalid `pipelineDb.newsRawItem.create()` invocation in\nSourceRegistry.ts:104:54\n\n  103 try {\n→ 104   const rawItem = await pipelineDb.newsRawItem.create(\nError opening a TLS connection: self-signed certificate in certificate chain\n',
  );

  assert.equal(
    formatShortDbError(multiLinePrismaError),
    'Error opening a TLS connection: self-signed certificate in certificate chain',
  );
  assert.equal(isPipelineDbConnectivityError(multiLinePrismaError), true);

  const validationError = Object.assign(new Error('Invalid constraint input'), { code: 'P2002' });
  assert.equal(isPipelineDbConnectivityError(validationError), false);
});

