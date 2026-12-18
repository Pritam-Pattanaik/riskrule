import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer, type Server, type ServerResponse } from 'node:http';
import { after, before, test, type TestContext } from 'node:test';
import { stubPrisma } from '../helpers/stubPrisma';

const userId = '00000000-0000-4000-8000-000000000010';
const conversationId = '00000000-0000-4000-8000-000000000011';
const fastModel = 'fixture-fast';
const deepModel = 'fixture-deep';
const models: string[] = [];
let api: string;
let token: string;
let appServer: Server;
let upstreamServer: Server;
let answer: (payload: { model: string; stream?: boolean }, res: ServerResponse) => void;
let prisma: typeof import('../../src/db').prisma;
let pipelineDb: typeof import('../../src/db/pipeline').pipelineDb;

async function listen(server: Server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert(address && typeof address !== 'string');
  return `http://127.0.0.1:${address.port}`;
}

before(async () => {
  upstreamServer = createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk);
    const payload = JSON.parse(Buffer.concat(chunks).toString());
    models.push(payload.model);
    answer(payload, res);
  });
  const upstream = await listen(upstreamServer);
  Object.assign(process.env, {
    NODE_ENV: 'production',
    ENABLE_BACKGROUND_WORKERS: 'false',
    TRIAGE_ENABLED: 'true',
    SCORING_ENABLED: 'true',
    DELIVERY_ENABLED: 'false',
    SENTRY_DSN: '',
    GROQ_API_KEY: '',
    ANTHROPIC_API_KEY: '',
    DATABASE_URL: 'postgresql://fixture@127.0.0.1:1/fixture',
    PIPELINE_DATABASE_URL: 'postgresql://fixture@127.0.0.1:1/fixture',
    REDIS_URL: 'redis://127.0.0.1:1',
    JWT_SECRET: randomBytes(48).toString('base64url'),
    CSRF_SECRET: randomBytes(48).toString('base64url'),
    NEMOTRON_API_KEY: 'fixture',
    NEMOTRON_BASE_URL: upstream,
    NEMOTRON_FAST_MODEL: fastModel,
    NEMOTRON_DEEP_MODEL: deepModel,
    FAST_PROVIDER: 'nemotron',
    DEEP_PROVIDER: 'nemotron',
  });
  const { default: app } = await import('../../src/index');
  ({ prisma } = await import('../../src/db'));
  ({ pipelineDb } = await import('../../src/db/pipeline'));
  const { signAccessToken } = await import('../../src/lib/jwt');
  token = signAccessToken({ id: userId, tokenVersion: 0 });
  appServer = createServer(app);
  api = await listen(appServer) + '/api';
});

after(async () => {
  const { redis } = await import('../../src/lib/redis');
  redis.disconnect();
  await Promise.all([appServer, upstreamServer].filter(Boolean).map(server => new Promise<void>(resolve => {
    server.close(() => resolve());
    server.closeAllConnections();
  })));
});

function authenticateAsTrader(t: TestContext) {
  stubPrisma(t, prisma.user, 'findUnique', async () => ({
    id: userId, role: 'USER', tokenVersion: 0, plan: 'ELITE', mustChangePassword: false, orgMemberships: [],
  }));
}

async function request(path: string, body?: object, signal?: AbortSignal) {
  const headers = new Headers({ Authorization: 'Bearer ' + token });
  if (!body) return fetch(api + path, { headers, signal });
  const csrf = await fetch(api + '/auth/csrf');
  headers.set('Cookie', csrf.headers.getSetCookie()[0].split(';')[0]);
  headers.set('X-CSRF-Token', (await csrf.json()).csrfToken);
  headers.set('Content-Type', 'application/json');
  return fetch(api + path, { method: 'POST', headers, body: JSON.stringify(body), signal });
}

function stream(res: ServerResponse, content: string, complete = true) {
  res.writeHead(200, { 'Content-Type': 'text/event-stream' });
  res.write(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`);
  res.end(complete ? 'data: [DONE]\n\n' : '');
}

function structured(res: ServerResponse, content: unknown) {
  res.writeHead(200, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(content) } }] }));
}

test('explicit report and structured tasks survive a generic chat mode', async () => {
  const { AIRouter } = await import('../../src/lib/ai/AIRouter');
  for (const [name, tier] of [['Daily', 'fast'], ['Weekly', 'deep'], ['Monthly', 'deep']] as const) {
    const messageText = `[REPORTS] ${name} Review`;
    const taskType = AIRouter.inferReportTaskType(messageText);
    assert(taskType);
    assert.equal(AIRouter.route({ taskType, mode: 'general', messageText }).provider, tier);
    assert.equal(AIRouter.route({ taskType, mode: 'psychology', messageText }).taskType, taskType);
  }
  assert.equal(AIRouter.route({ taskType: 'coach_chat_general', mode: 'strategy' }).provider, 'deep');
});

test('Nemotron falls back before output and reports an interrupted body after output', async () => {
  const { getAIProviderForTask } = await import('../../src/lib/ai/providerFactory');
  const { provider } = getAIProviderForTask({ taskType: 'market_summary' });
  models.length = 0;
  const seen: string[] = [];
  answer = ({ model }, res) => {
    if (model === deepModel) {
      res.writeHead(500).end('startup failure');
      return;
    }
    stream(res, 'backup reply');
  };
  await provider.streamChat([], chunk => seen.push(chunk));
  assert.deepEqual(models, [deepModel, fastModel]);
  assert.deepEqual(seen, ['backup reply']);

  models.length = 0;
  seen.length = 0;
  answer = (_, res) => stream(res, 'partial reply', false);
  await assert.rejects(provider.streamChat([], chunk => seen.push(chunk)), /before completion/);
  assert.deepEqual(models, [deepModel]);
  assert.deepEqual(seen, ['partial reply']);
});

test('Nemotron abort and timeouts close stalled streaming, text, and JSON bodies after headers', async () => {
  const { NemotronProvider } = await import('../../src/lib/ai/providers/NemotronProvider');
  for (const kind of ['abort', 'stream', 'text', 'json']) {
    const controller = new AbortController();
    const singleModel = process.env.NEMOTRON_DEEP_MODEL;
    process.env.NEMOTRON_DEEP_MODEL = fastModel;
    let closed: Promise<unknown> | undefined;
    answer = (_, res) => {
      closed = once(res, 'close');
      res.writeHead(200, { 'Content-Type': 'text/event-stream' });
      res.flushHeaders();
      if (kind === 'abort') {
        res.write('data: {"choices":[{"delta":{"content":"first chunk"}}]}\n\n');
      }
    };
    try {
      const provider = new NemotronProvider();
      const options = { timeoutMs: 550 };
      const operation = kind === 'text' ? provider.generateText([], options)
        : kind === 'json' ? provider.generateJSON([], options)
        : provider.streamChat([], () => controller.abort(), controller.signal, options);
      await assert.rejects(operation, kind === 'abort' ? { name: 'AbortError' } : /timed out/);
      assert(closed, 'upstream sent headers');
      await closed;
    } finally {
      process.env.NEMOTRON_DEEP_MODEL = singleModel;
    }
  }
});

test('Coach saves a deep report before done and retains it after a failed regeneration', async (t) => {
  authenticateAsTrader(t);
  const { ContextService } = await import('../../src/lib/ai/ContextService');
  t.mock.method(ContextService, 'assembleMasterContext', async () => ({
    mode: 'general',
    marketContext: { sessionPhase: 'closed' },
    tradeContext: { patterns: [] },
    userProfile: {},
    journalContext: {},
    memoryContext: {},
  }));
  const messages: Array<{ id: string; role: string; content: string }> = [];
  stubPrisma(t, prisma.aiConversation, 'findUnique', async () => ({ messages: [...messages] }));
  stubPrisma(t, prisma.aiMessage, 'create', async ({ data }) => {
    const row = { ...data, id: data.role === 'assistant' ? 'saved-report' : 'saved-question' };
    messages.push(row);
    return row;
  });
  const removed = stubPrisma(t, prisma.aiMessage, 'deleteMany', async () => ({ count: 1 }));
  stubPrisma(t, prisma.aiConversation, 'update', async () => ({}));
  const transaction = stubPrisma(t, prisma, '$transaction', async callback => callback(prisma));
  const input = { conversationId, message: '[REPORTS] Weekly Review', mode: 'general' };

  models.length = 0;
  answer = (_, res) => stream(res, 'Here is your completed weekly trade review.');
  const done = await (await request('/ai/chat', input)).text();
  assert.match(done, /event: done\ndata: .*"messageId":"saved-report"/);
  assert.deepEqual(models, [deepModel]);
  assert.equal(messages[1]?.content, 'Here is your completed weekly trade review.');

  answer = (_, res) => stream(res, 'Here is an incomplete replacement that must not be saved.', false);
  const failed = await (await request('/ai/chat', { ...input, isRegeneration: true })).text();
  assert.match(failed, /event: error/);
  assert.doesNotMatch(failed, /event: done/);
  assert.equal(transaction.mock.callCount(), 1);
  assert.equal(removed.mock.callCount(), 0);
  assert.equal(messages.length, 2);

  const controller = new AbortController();
  let upstreamClosed: Promise<unknown> | undefined;
  answer = (_, res) => {
    upstreamClosed = once(res, 'close');
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.write('data: {"choices":[{"delta":{"content":"The replacement has started but will not finish."}}]}\n\n');
  };
  const interrupted = await request('/ai/chat', { ...input, isRegeneration: true }, controller.signal);
  const reader = interrupted.body!.getReader();
  assert.match(new TextDecoder().decode((await reader.read()).value), /event: chunk/);
  controller.abort();
  assert(upstreamClosed);
  await upstreamClosed;
  assert.equal(transaction.mock.callCount(), 1);
  assert.equal(messages.length, 2);
});

test('Lunar trade context uses current workspace, closed trades and recorded net results', async (t) => {
  const { TradeContextAssembler } = await import('../../src/lib/ai/assemblers/TradeContextAssembler');
  const { cache } = await import('../../src/lib/redis');
  const fixtureUser = 'scoped-trade-fixture';
  t.after(() => cache.del(`ai:trade-context:${fixtureUser}`));
  const find = stubPrisma(t, prisma.trade, 'findMany', async ({ where }) => {
    const trade = { date: new Date('2026-12-08T22:00:00Z'), status: 'WIN', netPnl: 240, pnl: 800 };
    return where.organizationId
      ? [{ ...trade, symbol: 'ORG-TRADE', strategy: { id: 'setup', userId: fixtureUser, name: 'Opening range' } },
         { ...trade, symbol: 'OPEN-TRADE', status: 'OPEN' }]
      : [{ ...trade, symbol: 'RETAIL-TRADE' }];
  });
  const org = await TradeContextAssembler.assemble(fixtureUser, 'org');
  assert.equal(org.totalTrades, 1);
  assert.match(org.statsSerialized, /9 Dec 2026/);
  assert.match(org.statsSerialized, /Opening range.*1 closed trades.*₹240 net P&L/);
  assert.match(org.statsSerialized, /Net realized P&L: \+₹240/);
  assert.doesNotMatch(org.recentTradesSerialized, /OPEN-TRADE|₹800/);
  const retail = await TradeContextAssembler.assemble(fixtureUser);
  assert.match(retail.recentTradesSerialized, /RETAIL-TRADE/);
  assert.doesNotMatch(retail.recentTradesSerialized, /ORG-TRADE/);
  assert.deepEqual(find.mock.calls.map(call => call.arguments[0].where.organizationId), ['org', null]);
});

test('Markets serves a generated and cached summary and completes its SSE stream', async (t) => {
  authenticateAsTrader(t);
  const { marketDataService } = await import('../../src/market/MarketDataService');
  const { yahooNewsService } = await import('../../src/market/YahooNewsService');
  t.mock.method(marketDataService, 'getQuotes', async () => [{ id: 'nifty', name: 'Nifty', price: 23400, changePercent: 0.33 }]);
  t.mock.method(yahooNewsService, 'getMarketNews', async () => []);
  const summary = { sentiment: 'NEUTRAL', highlights: ['Mixed activity'], risks: [], eventsToWatch: [] };
  models.length = 0;
  answer = ({ stream: streaming }, res) => {
    if (streaming) stream(res, JSON.stringify(summary));
    else structured(res, summary);
  };
  assert.equal((await (await request('/market/ai-summary')).json()).sentiment, 'NEUTRAL');
  assert.equal((await (await request('/market/ai-summary')).json()).highlights[0], 'Mixed activity');
  assert.deepEqual(models, [deepModel]);
  const frames = await (await request('/market/ai-summary/stream')).text();
  assert.match(frames, /"type":"delta"/);
  assert.match(frames, /"type":"complete"/);

  answer = (_, res) => stream(res, JSON.stringify(summary), false);
  const failed = await (await request('/market/ai-summary/stream')).text();
  assert.match(failed, /"type":"error"/);
  assert.doesNotMatch(failed, /"type":"complete"/);
});

test('Flow returns structured narratives and falls back on an invalid response', async (t) => {
  authenticateAsTrader(t);
  const { signalWorker } = await import('../../src/flow/workers/SignalWorker');
  t.mock.method(signalWorker, 'getIntelligence', async () => ({
    symbol: 'NIFTY', dataAge: 5, agreementScore: 50, agreementCount: 2,
    meaningfulStrikes: [], pcrIsValid: false, maxPain: 0, ivIsValid: false,
  }));
  models.length = 0;
  answer = (_, res) => structured(res, { headline: 'Options activity is mixed', observations: ['Call and put activity differ.'] });
  assert.equal((await (await request('/v1/flow/narrative/NIFTY')).json()).data.headline, 'Options activity is mixed');
  assert.deepEqual(models, [deepModel]);
  answer = (_, res) => structured(res, { headline: null });
  assert.match((await (await request('/v1/flow/narrative/NIFTY')).json()).data.headline, /NIFTY options signals are mixed/);
});

test('News article enrichment and chat retain their response formats', async (t) => {
  authenticateAsTrader(t);
  stubPrisma(t, pipelineDb.enrichedNews, 'findUnique', async ({ where }) =>
    where.id === 'saved-article' ? { headline: 'Report released', aiSummary: 'New figures', whyItMatters: 'Sector context' } : null,
  );
  stubPrisma(t, pipelineDb.enrichedNews, 'upsert', async ({ create }) => create);
  models.length = 0;
  answer = (_, res) => structured(res, { aiSummary: 'A report was released', sectors: ['Financials'] });
  const enriched = await request('/news/enrich', { id: 'new-article', headline: 'Report released' });
  assert.equal(enriched.status, 200);
  assert.equal((await enriched.json()).aiSummary, 'A report was released');
  assert.deepEqual(models, [deepModel]);
  answer = (_, res) => stream(res, 'This is the context behind the release.');
  const articleChat = () => request('/news/saved-article/chat', { message: 'Explain the article.' });
  assert.match(await (await articleChat()).text(), /"text":"This is the context behind the release."/);
  answer = (_, res) => stream(res, 'Incomplete article reply', false);
  assert.match(await (await articleChat()).text(), /"error":"AI chat stream failed"/);
});

test('News workers persist routed fast triage and deep scoring outputs', async (t) => {
  const { triageItem } = await import('../../src/news-engine/processing/TriageWorker');
  const { scoreItem } = await import('../../src/news-engine/processing/ScoringWorker');
  const { queue } = await import('../../src/news-engine/queue/InProcessQueue');
  t.mock.method(queue, 'push', () => {});
  const triage = stubPrisma(t, pipelineDb.newsTriage, 'create', async ({ data }) => data);
  const impact = stubPrisma(t, pipelineDb.newsImpact, 'create', async ({ data }) => data);
  const updates = stubPrisma(t, pipelineDb.newsRawItem, 'update', async ({ data }) => data);
  stubPrisma(t, pipelineDb.newsImpact, 'findMany', async () => []);
  stubPrisma(t, pipelineDb.newsAuditLog, 'create', async () => ({ id: 'audit' }));
  stubPrisma(t, pipelineDb, '$transaction', async operations => Promise.all(operations));
  models.length = 0;
  const item = {
    id: 'news-item', enqueuedAt: Date.now(), attempts: 0,
    data: { rawItemId: 'news-item', headline: 'Sector report', body: 'Sector data', source: 'fixture',
      sectors: ['Financials'], category: 'macro', urgency: 'routine' },
  };
  answer = (_, res) => structured(res, { relevant: true, category: 'macro', urgency: 'routine' });
  await triageItem(item);
  answer = (_, res) => structured(res, {
    sector_impact: ['Financials'], direction: 'neutral', confidence: 'low',
    rationale: 'The release gives additional economic context.', historical_analogues: [], mode: 'EDUCATIONAL_MODE',
  });
  await scoreItem(item);
  assert.deepEqual(models, [fastModel, deepModel]);
  assert.equal(triage.mock.calls[0].arguments[0].data.category, 'macro');
  assert.deepEqual(impact.mock.calls[0].arguments[0].data.sectorImpact, ['Financials']);
  assert.deepEqual(updates.mock.calls.map(call => call.arguments[0].data.status), ['TRIAGED', 'SCORED']);
  await new Promise(resolve => setTimeout(resolve, 0)); // Allow the worker's feed cache warm-up to finish.
});

test('Markets falls back to a rule-based summary when the provider is rate limited', async (t) => {
  const { MarketAIService } = await import('../../src/market/MarketAIService');
  const { marketDataService } = await import('../../src/market/MarketDataService');
  const { yahooNewsService } = await import('../../src/market/YahooNewsService');
  t.mock.method(marketDataService, 'getQuotes', async () => [{ id: 'nifty', name: 'Nifty', price: 23400, changePercent: 0.33 }]);
  t.mock.method(yahooNewsService, 'getMarketNews', async () => []);
  answer = (_, res) => res.writeHead(429).end('fixture rate limit');
  const result = await new MarketAIService().generateSummaryJSON();
  assert.equal(result?.sentiment, 'BULLISH');
  assert(result.disclaimer);
});
