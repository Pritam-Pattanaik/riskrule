import assert from 'node:assert/strict';
import crypto, { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import http, { type Server } from 'node:http';
import { after, before, test } from 'node:test';
import { stubPrisma } from '../helpers/stubPrisma';

let server: Server | undefined;
let baseUrl: string;
let prisma: typeof import('../../src/db').prisma;
let signAccessToken: typeof import('../../src/lib/jwt').signAccessToken;

const USER_ID = '00000000-0000-4000-8000-000000000301';

async function getCsrfContext(): Promise<{ csrfToken: string; cookie: string }> {
  const res = await fetch(`${baseUrl}/auth/csrf`);
  assert.equal(res.status, 200);
  const { csrfToken } = await res.json();
  const cookie = res.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
  return { csrfToken, cookie };
}

before(async () => {
  process.env.NODE_ENV = 'production';
  process.env.ENABLE_BACKGROUND_WORKERS = 'false';
  process.env.SENTRY_DSN = '';
  process.env.DATABASE_URL = 'postgresql://fixture@127.0.0.1:1/fixture';
  process.env.PIPELINE_DATABASE_URL = process.env.DATABASE_URL;
  process.env.REDIS_URL = 'redis://127.0.0.1:1';
  process.env.JWT_SECRET = randomBytes(48).toString('base64url');
  process.env.CSRF_SECRET = randomBytes(48).toString('base64url');
  process.env.BROKER_ENCRYPTION_KEY = randomBytes(48).toString('base64url');

  const { default: app } = await import('../../src/index');
  ({ prisma } = await import('../../src/db'));
  ({ signAccessToken } = await import('../../src/lib/jwt'));

  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  assert(address && typeof address !== 'string');
  baseUrl = `http://127.0.0.1:${address.port}/api`;
});

after(async () => {
  const { redis } = await import('../../src/lib/redis');
  redis.disconnect();
  if (!server?.listening) return;
  await new Promise<void>((resolve, reject) => {
    server!.close((err) => (err ? reject(err) : resolve()));
  });
});

test('POST /api/support validates payload and returns 400 on invalid input', async (t) => {
  stubPrisma(t, prisma.user, 'findUnique', async () => ({
    id: USER_ID,
    tokenVersion: 1,
    role: 'USER',
    plan: 'PRO',
    mustChangePassword: false,
    orgMemberships: [],
  }));

  const { csrfToken, cookie } = await getCsrfContext();
  const token = signAccessToken({ id: USER_ID, tokenVersion: 1 });

  const res = await fetch(`${baseUrl}/support`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
      cookie,
      'csrf-token': csrfToken,
    },
    body: JSON.stringify({
      subject: 'Hi',
      description: 'short',
    }),
  });

  assert.equal(res.status, 400);
});

test('POST /api/support returns 503 when CRM webhook bridge is unconfigured', async (t) => {
  const prevUrl = process.env.CRM_BASE_URL;
  const prevSecret = process.env.RISKRULE_WEBHOOK_SECRET;
  delete process.env.CRM_BASE_URL;
  delete process.env.RISKRULE_WEBHOOK_SECRET;

  t.after(() => {
    if (prevUrl !== undefined) process.env.CRM_BASE_URL = prevUrl;
    if (prevSecret !== undefined) process.env.RISKRULE_WEBHOOK_SECRET = prevSecret;
  });

  stubPrisma(t, prisma.user, 'findUnique', async () => ({
    id: USER_ID,
    tokenVersion: 1,
    role: 'USER',
    plan: 'PRO',
    mustChangePassword: false,
    orgMemberships: [],
    email: 'trader@riskrule.in',
    fullName: 'Test Trader',
    phoneNumber: '+919876543210',
    isSyntheticEmail: false,
  }));

  const { csrfToken, cookie } = await getCsrfContext();
  const token = signAccessToken({ id: USER_ID, tokenVersion: 1 });

  const res = await fetch(`${baseUrl}/support`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
      cookie,
      'csrf-token': csrfToken,
    },
    body: JSON.stringify({
      subject: 'Dhan token refresh issue',
      category: 'Broker Synchronization',
      priority: 'High',
      broker: 'dhan',
      description: 'My Dhan sync fails with expired session even after refreshing.',
    }),
  });

  assert.equal(res.status, 503);
});

test('POST /api/support returns 502 when CRM returns non-2xx error', async (t) => {
  const secret = 'test-support-webhook-secret-32-chars';
  const crmServer = http.createServer((_req, res) => {
    res.writeHead(500, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ error: 'CRM down' }));
  });
  await new Promise<void>((r) => crmServer.listen(0, '127.0.0.1', r));
  const crmAddr = crmServer.address() as { port: number };

  const prevUrl = process.env.CRM_BASE_URL;
  const prevSecret = process.env.RISKRULE_WEBHOOK_SECRET;
  process.env.CRM_BASE_URL = `http://127.0.0.1:${crmAddr.port}`;
  process.env.RISKRULE_WEBHOOK_SECRET = secret;

  t.after(async () => {
    if (prevUrl !== undefined) process.env.CRM_BASE_URL = prevUrl;
    else delete process.env.CRM_BASE_URL;
    if (prevSecret !== undefined) process.env.RISKRULE_WEBHOOK_SECRET = prevSecret;
    else delete process.env.RISKRULE_WEBHOOK_SECRET;
    await new Promise<void>((r) => crmServer.close(() => r()));
  });

  stubPrisma(t, prisma.user, 'findUnique', async () => ({
    id: USER_ID,
    tokenVersion: 1,
    role: 'USER',
    plan: 'PRO',
    mustChangePassword: false,
    orgMemberships: [],
    email: 'trader@riskrule.in',
    fullName: 'Test Trader',
    phoneNumber: '+919876543210',
    isSyntheticEmail: false,
  }));

  const { csrfToken, cookie } = await getCsrfContext();
  const token = signAccessToken({ id: USER_ID, tokenVersion: 1 });

  const res = await fetch(`${baseUrl}/support`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
      cookie,
      'csrf-token': csrfToken,
    },
    body: JSON.stringify({
      subject: 'Billing invoice missing',
      category: 'Billing & Subscriptions',
      priority: 'Medium',
      description: 'Cannot see my latest monthly invoice in billing history.',
    }),
  });

  assert.equal(res.status, 502);
});

test('POST /api/support forwards signed payload to CRM and returns 201 ticket receipt', async (t) => {
  const secret = 'test-support-webhook-secret-32-chars';
  const received: Array<{ url: string; sig: string; eventId: string; body: any; raw: Buffer }> = [];

  const crmServer = http.createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const raw = Buffer.concat(chunks);
    received.push({
      url: req.url || '',
      sig: String(req.headers['x-riskrule-signature'] || ''),
      eventId: String(req.headers['x-riskrule-event-id'] || ''),
      body: JSON.parse(raw.toString('utf8')),
      raw,
    });
    res.writeHead(201, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, id: 'crm-ticket-99', code: '#SUP-099' }));
  });
  await new Promise<void>((r) => crmServer.listen(0, '127.0.0.1', r));
  const crmAddr = crmServer.address() as { port: number };

  const prevUrl = process.env.CRM_BASE_URL;
  const prevSecret = process.env.RISKRULE_WEBHOOK_SECRET;
  process.env.CRM_BASE_URL = `http://127.0.0.1:${crmAddr.port}`;
  process.env.RISKRULE_WEBHOOK_SECRET = secret;

  t.after(async () => {
    if (prevUrl !== undefined) process.env.CRM_BASE_URL = prevUrl;
    else delete process.env.CRM_BASE_URL;
    if (prevSecret !== undefined) process.env.RISKRULE_WEBHOOK_SECRET = prevSecret;
    else delete process.env.RISKRULE_WEBHOOK_SECRET;
    await new Promise<void>((r) => crmServer.close(() => r()));
  });

  stubPrisma(t, prisma.user, 'findUnique', async () => ({
    id: USER_ID,
    tokenVersion: 1,
    role: 'USER',
    plan: 'ELITE',
    mustChangePassword: false,
    orgMemberships: [],
    email: 'trader@riskrule.in',
    fullName: 'Aarav Trader',
    phoneNumber: '+919876543210',
    isSyntheticEmail: false,
  }));

  const { csrfToken, cookie } = await getCsrfContext();
  const token = signAccessToken({ id: USER_ID, tokenVersion: 1 });

  const res = await fetch(`${baseUrl}/support`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${token}`,
      cookie,
      'csrf-token': csrfToken,
    },
    body: JSON.stringify({
      subject: 'Dhan order import duplicate fill',
      category: 'Order & Trade Import',
      priority: 'High',
      broker: 'dhan',
      description: 'Today NIFTY CE trade appeared twice after manual sync.',
    }),
  });

  assert.equal(res.status, 201);
  const json = await res.json();
  assert.equal(json.ok, true);
  assert.equal(json.ticketId, 'crm-ticket-99');
  assert.equal(json.code, '#SUP-099');
  assert.equal(json.category, 'Order & Trade Import');
  assert.equal(json.priority, 'High');
  assert.ok(typeof json.createdAt === 'string');

  assert.equal(received.length, 1);
  assert.equal(received[0].url, '/webhooks/support');
  assert.ok(received[0].eventId.startsWith(`support:${USER_ID}:`));
  assert.equal(received[0].body.customerEmail, 'trader@riskrule.in');
  assert.equal(received[0].body.customerName, 'Aarav Trader');
  assert.equal(received[0].body.channel, 'In-App Support');
  assert.equal(received[0].body.broker, 'dhan');

  const expectedSig = 'sha256=' + crypto.createHmac('sha256', secret).update(received[0].raw).digest('hex');
  assert.equal(received[0].sig, expectedSig);
});

test('GET /api/support/tickets handles unconfigured bridge and returns live CRM tickets when configured', async (t) => {
  stubPrisma(t, prisma.user, 'findUnique', async () => ({
    id: USER_ID,
    tokenVersion: 1,
    role: 'USER',
    plan: 'PRO',
    mustChangePassword: false,
    orgMemberships: [],
  }));

  const prevUrl = process.env.CRM_BASE_URL;
  const prevSecret = process.env.RISKRULE_WEBHOOK_SECRET;
  delete process.env.CRM_BASE_URL;
  delete process.env.RISKRULE_WEBHOOK_SECRET;

  t.after(() => {
    if (prevUrl !== undefined) process.env.CRM_BASE_URL = prevUrl;
    else delete process.env.CRM_BASE_URL;
    if (prevSecret !== undefined) process.env.RISKRULE_WEBHOOK_SECRET = prevSecret;
    else delete process.env.RISKRULE_WEBHOOK_SECRET;
  });

  const token = signAccessToken({ id: USER_ID, tokenVersion: 1 });
  const unconfigured = await fetch(`${baseUrl}/support/tickets`, {
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(unconfigured.status, 200);
  const unconfiguredJson = await unconfigured.json();
  assert.equal(unconfiguredJson.bridgeConfigured, false);
  assert.deepEqual(unconfiguredJson.tickets, []);

  const secret = 'test-support-webhook-secret-32-chars';
  const crmServer = http.createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    assert.equal(req.url, '/webhooks/support/list');
    assert.equal(body.riskruleUserId, USER_ID);
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ ok: true, tickets: [{ id: 'tk-1', code: '#001', status: 'In Progress' }] }));
  });
  await new Promise<void>((r) => crmServer.listen(0, '127.0.0.1', r));
  const crmAddr = crmServer.address() as { port: number };
  process.env.CRM_BASE_URL = `http://127.0.0.1:${crmAddr.port}`;
  process.env.RISKRULE_WEBHOOK_SECRET = secret;
  t.after(() => new Promise<void>((r) => crmServer.close(() => r())));

  const res = await fetch(`${baseUrl}/support/tickets`, {
    headers: { authorization: `Bearer ${token}` },
  });
  assert.equal(res.status, 200);
  const json = await res.json();
  assert.equal(json.bridgeConfigured, true);
  assert.equal(json.tickets.length, 1);
  assert.equal(json.tickets[0].id, 'tk-1');
});

test('POST /api/support/tickets/:id/reply and /csat validate input and proxy signed payloads', async (t) => {
  stubPrisma(t, prisma.user, 'findUnique', async () => ({
    id: USER_ID,
    tokenVersion: 1,
    role: 'USER',
    plan: 'PRO',
    mustChangePassword: false,
    orgMemberships: [],
  }));

  const secret = 'test-support-webhook-secret-32-chars';
  const calls: Array<{ url: string; body: any }> = [];
  const crmServer = http.createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    calls.push({ url: req.url || '', body });
    if (req.url === '/webhooks/support/reply') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, ticketId: body.ticketId, status: 'In Progress' }));
      return;
    }
    if (req.url === '/webhooks/support/csat') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, ticketId: body.ticketId, csatScore: body.rating }));
      return;
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise<void>((r) => crmServer.listen(0, '127.0.0.1', r));
  const crmAddr = crmServer.address() as { port: number };

  const prevUrl = process.env.CRM_BASE_URL;
  const prevSecret = process.env.RISKRULE_WEBHOOK_SECRET;
  process.env.CRM_BASE_URL = `http://127.0.0.1:${crmAddr.port}`;
  process.env.RISKRULE_WEBHOOK_SECRET = secret;
  t.after(async () => {
    if (prevUrl !== undefined) process.env.CRM_BASE_URL = prevUrl;
    else delete process.env.CRM_BASE_URL;
    if (prevSecret !== undefined) process.env.RISKRULE_WEBHOOK_SECRET = prevSecret;
    else delete process.env.RISKRULE_WEBHOOK_SECRET;
    await new Promise<void>((r) => crmServer.close(() => r()));
  });

  const { csrfToken, cookie } = await getCsrfContext();
  const token = signAccessToken({ id: USER_ID, tokenVersion: 1 });

  const badReply = await fetch(`${baseUrl}/support/tickets/tk-1/reply`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, cookie, 'csrf-token': csrfToken },
    body: JSON.stringify({ body: 'x' }),
  });
  assert.equal(badReply.status, 400);

  const okReply = await fetch(`${baseUrl}/support/tickets/tk-1/reply`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, cookie, 'csrf-token': csrfToken },
    body: JSON.stringify({ body: 'Uploaded fresh API key now.' }),
  });
  assert.equal(okReply.status, 200);
  assert.equal((await okReply.json()).status, 'In Progress');

  const badCsat = await fetch(`${baseUrl}/support/tickets/tk-1/csat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, cookie, 'csrf-token': csrfToken },
    body: JSON.stringify({ rating: 6 }),
  });
  assert.equal(badCsat.status, 400);

  const okCsat = await fetch(`${baseUrl}/support/tickets/tk-1/csat`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}`, cookie, 'csrf-token': csrfToken },
    body: JSON.stringify({ rating: 5, comment: 'Solved quickly' }),
  });
  assert.equal(okCsat.status, 200);
  assert.equal((await okCsat.json()).csatScore, 5);
  assert.equal(calls.length, 2);
});
