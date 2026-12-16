import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import type { Server } from 'node:http';
import { after, before, test } from 'node:test';
import nodemailer from 'nodemailer';
import { stubPrisma } from '../helpers/stubPrisma';

let server: Server | undefined;
let baseUrl: string;
let prisma: typeof import('../../src/db').prisma;
let signAccessToken: typeof import('../../src/lib/jwt').signAccessToken;
const userId = '00000000-0000-4000-8000-000000000001';
const orgId = '00000000-0000-4000-8000-000000000002';
const tradeId = '00000000-0000-4000-8000-000000000003';
const memberId = '00000000-0000-4000-8000-000000000004';
const batchId = '00000000-0000-4000-8000-000000000005';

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
    server!.close((error) => error ? reject(error) : resolve());
  });
});

test('real middleware serves health and CSRF and rejects an unprotected mutation', async () => {
  const health = await fetch(`${baseUrl}/health`);
  assert.equal(health.status, 200);
  assert.equal((await health.json()).status, 'ok');
  const csrf = await fetch(`${baseUrl}/auth/csrf`);
  assert.equal(csrf.status, 200);
  assert.equal(typeof (await csrf.json()).csrfToken, 'string');
  const response = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  });
  assert.equal(response.status, 403);
  assert.equal((await response.json()).code, 'INVALID_CSRF_TOKEN');
  assert.equal((await fetch(`${baseUrl}/trades`)).status, 401);
});

test('Admin can load a bounded organization page while revenue requires Super Admin', async (t) => {
  stubPrisma(t, prisma.user, 'findUnique', async () => ({
    id: userId, tokenVersion: 1, role: 'ADMIN', plan: 'FREE', mustChangePassword: false, orgMemberships: [],
  }));
  const list = stubPrisma(t, prisma.organization, 'findMany', async (_args: unknown) => [{
    id: orgId, name: 'Fixture Academy', orgCode: 'FIXTURE', owner: null, status: 'TRIAL', planType: 'ORG_TRIAL',
    seatLimit: 5, staffLimit: 2, storageUsedBytes: 0n, storageLimitBytes: 1024n,
  }]);
  stubPrisma(t, prisma.organization, 'count', async () => 6);
  stubPrisma(t, prisma.organizationMember, 'groupBy', async () => [
    { organizationId: orgId, role: 'STUDENT', _count: { _all: 3 } },
    { organizationId: orgId, role: 'TEACHER', _count: { _all: 1 } },
  ]);
  stubPrisma(t, prisma.orgPayment, 'groupBy', async () => [{ organizationId: orgId, _sum: { amount: 129900 } }]);
  const headers = { authorization: `Bearer ${signAccessToken({ id: userId, tokenVersion: 1 })}` };
  const response = await fetch(`${baseUrl}/admin/organizations?q=Fixture&page=2&pageSize=5`, { headers });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.total, 6);
  assert.equal(body.page, 2);
  assert.equal(body.organizations[0].activeStudents, 3);
  assert.equal(body.organizations[0].activeStaff, 1);
  assert.equal(body.organizations[0].totalRevenueInr, 1299);
  assert.equal((list.mock.calls[0].arguments[0] as { take: number }).take, 5);
  assert.equal((await fetch(`${baseUrl}/admin/organizations?pageSize=200`, { headers })).status, 400);
  assert.equal((await fetch(`${baseUrl}/admin/revenue/summary`, { headers })).status, 403);
});

test('Super Admin can load organization payment history before the seat top-up migration', async (t) => {
  stubPrisma(t, prisma.user, 'findUnique', async () => ({
    id: userId, tokenVersion: 1, role: 'SUPER_ADMIN', plan: 'FREE', mustChangePassword: false, orgMemberships: [],
  }));
  stubPrisma(t, prisma.organization, 'findUnique', async () => ({
    id: orgId, name: 'Fixture Academy', storageUsedBytes: 0n, storageLimitBytes: 1024n, members: [],
  }));
  stubPrisma(t, prisma.batch, 'findMany', async () => []);
  stubPrisma(t, prisma.orgSubscription, 'findMany', async () => []);
  const legacyPayment = {
    id: 'fixture-payment', organizationId: orgId, paidByUserId: userId, razorpayPaymentId: 'pay_fixture',
    razorpayOrderId: 'order_fixture', razorpaySignature: 'fixture-signature', amount: 129900, currency: 'INR',
    planType: 'ORG_TRIAL', billingCycle: 'monthly', seatCount: 5, paymentKind: 'PLAN', status: 'captured',
    createdAt: '2026-12-03T00:00:00.000Z',
  };
  stubPrisma(t, prisma.orgPayment, 'findMany', async ({ select }: { select?: Record<string, boolean> }) => {
    assert(select, 'Selecting all payment fields requires the seat top-up migration');
    return [Object.fromEntries(Object.entries(select).filter(([, selected]) => selected).map(([field]) => {
      assert(Object.hasOwn(legacyPayment, field), `Legacy payment table is missing ${field}`);
      return [field, legacyPayment[field as keyof typeof legacyPayment]];
    }))];
  });
  const headers = { authorization: `Bearer ${signAccessToken({ id: userId, tokenVersion: 1 })}` };
  const response = await fetch(`${baseUrl}/admin/organizations/${orgId}`, { headers });
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.organization.storageLimitBytes, '1024');
  assert.equal(body.payments[0].amount, 1299);
  assert.equal(body.payments[0].razorpayPaymentId, 'pay_fixture');
  assert.equal(Object.hasOwn(body.payments[0], 'razorpaySignature'), false);
});

test('student feedback is scoped to an owned trade in the active academy', async (t) => {
  stubPrisma(t, prisma.user, 'findUnique', async () => ({
    id: userId, tokenVersion: 1, role: 'USER', plan: 'FREE', mustChangePassword: false, orgMemberships: [{ id: 'member' }],
  }));
  stubPrisma(t, prisma.organizationMember, 'findUnique', async () => ({
    userId, status: 'ACTIVE', role: 'STUDENT', orgLoginId: 'ST-01', teacherBatches: [], studentBatches: [],
    organization: { status: 'ACTIVE', trialEndsAt: null, subscriptions: [], staffHidePnl: true },
  }));
  let recordVisible = true;
  const trade = stubPrisma(t, prisma.trade, 'findFirst', async (_args: unknown) => recordVisible
    ? { id: tradeId, userId, symbol: 'NIFTY', date: new Date('2026-12-03') }
    : null);
  stubPrisma(t, prisma.mentorReview, 'findMany', async () => [{ id: 'fixture-review', feedback: 'Review your entry timing.' }]);
  const headers = { authorization: `Bearer ${signAccessToken({ id: userId, tokenVersion: 1, orgId })}` };
  const path = `${baseUrl}/mentor-reviews/trade/${tradeId}`;
  const response = await fetch(path, { headers });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).reviews[0].feedback, 'Review your entry timing.');
  assert.deepEqual((trade.mock.calls[0].arguments[0] as { where: object }).where, { id: tradeId, organizationId: orgId });
  recordVisible = false;
  assert.equal((await fetch(path, { headers })).status, 404);
});

test('academy owners can replace assignments as one scoped operation', async (t) => {
  let role = 'ORG_OWNER';
  stubPrisma(t, prisma.user, 'findUnique', async () => ({
    id: userId, tokenVersion: 1, role: 'USER', plan: 'FREE', mustChangePassword: false, orgMemberships: [{ id: memberId }],
  }));
  stubPrisma(t, prisma.organizationMember, 'findUnique', async () => ({
    userId, status: 'ACTIVE', role, orgLoginId: 'ORG-01', teacherBatches: [],
    organization: { status: 'ACTIVE', trialEndsAt: null, subscriptions: [], staffHidePnl: true },
  }));

  const scope = t.mock.fn(async (_args: unknown) => ({ role: 'STUDENT' }));
  const remove = t.mock.fn(async (_args: unknown) => ({ count: 1 }));
  const add = t.mock.fn(async (_args: unknown) => ({ count: 1 }));
  const audit = t.mock.fn(async (_args: unknown) => ({ id: 'fixture-audit' }));
  const tx = {
    $queryRaw: async () => [{ id: memberId }],
    organizationMember: { findFirst: scope },
    batch: { count: async () => 1 },
    batchStudent: { deleteMany: remove, createMany: add },
    auditLog: { create: audit },
  };
  const transaction = stubPrisma(t, prisma, '$transaction', async (run: (db: typeof tx) => Promise<void>) => run(tx));

  const csrf = await fetch(`${baseUrl}/auth/csrf`);
  const { csrfToken } = await csrf.json();
  const cookie = csrf.headers.getSetCookie().map((header) => header.split(';')[0]).join('; ');
  const headers = {
    authorization: `Bearer ${signAccessToken({ id: userId, orgId, tokenVersion: 1 })}`,
    'content-type': 'application/json',
    'csrf-token': csrfToken,
    cookie,
  };
  const replace = () => fetch(`${baseUrl}/org/members/${memberId}/batches`, {
    method: 'PUT', headers, body: JSON.stringify({ batchIds: [batchId, batchId] }),
  });

  const response = await replace();
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).batchIds, [batchId]);
  assert.equal(transaction.mock.callCount(), 1);
  assert.equal((scope.mock.calls[0].arguments[0] as { where: { organizationId: string } }).where.organizationId, orgId);
  assert.deepEqual(remove.mock.calls[0].arguments[0], { where: { memberId, batchId: { notIn: [batchId] } } });
  assert.deepEqual(add.mock.calls[0].arguments[0], { data: [{ memberId, batchId }], skipDuplicates: true });
  assert.equal(audit.mock.callCount(), 1);

  role = 'TEACHER';
  assert.equal((await replace()).status, 403);
  assert.equal(transaction.mock.callCount(), 1);
});

test('GET /api/brokers omits credential fields and falls back gracefully on P2022', async (t) => {
  stubPrisma(t, prisma.user, 'findUnique', async () => ({
    id: userId, tokenVersion: 1, role: 'USER', plan: 'FREE', mustChangePassword: false, orgMemberships: [],
  }));
  let simulateMissingColumn = true;
  const findManyStub = stubPrisma(t, prisma.brokerConnection, 'findMany', async (args: any) => {
    assert.equal(Object.hasOwn(args.select, 'apiKey'), false);
    assert.equal(Object.hasOwn(args.select, 'apiSecret'), false);
    assert.equal(Object.hasOwn(args.select, 'accessToken'), false);
    assert.equal(Object.hasOwn(args.select, 'refreshToken'), false);
    assert.equal(Object.hasOwn(args.select, 'metadata'), false);
    if (simulateMissingColumn && args.select.accountAlias) {
      const err: any = new Error('The column `broker_connections.account_alias` does not exist');
      err.code = 'P2022';
      throw err;
    }
    return [{ id: 'b-1', broker: 'dhan', clientId: 'CL1', isActive: true, lastSyncedAt: null, createdAt: null }];
  });

  const headers = { authorization: `Bearer ${signAccessToken({ id: userId, tokenVersion: 1 })}` };
  const res = await fetch(`${baseUrl}/brokers`, { headers });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body[0].broker, 'dhan');
  assert.equal(body[0].accountAlias, null);
  assert.equal(findManyStub.mock.callCount(), 2);

  simulateMissingColumn = false;
  assert.equal((await fetch(`${baseUrl}/brokers`, { headers })).status, 200);
});

test('POST /api/brokers normalizes broker id and fails closed with 503 if encryption key is absent', async (t) => {
  const { config } = await import('../../src/config/env');
  const originalKey = config.brokerEncryptionKey;
  t.after(() => { config.brokerEncryptionKey = originalKey; });

  stubPrisma(t, prisma.user, 'findUnique', async () => ({
    id: userId, email: 'user1@riskrule.in', tokenVersion: 1, role: 'USER', plan: 'FREE', mustChangePassword: false, orgMemberships: [],
  }));
  stubPrisma(t, prisma.brokerClientBinding, 'findUnique', async () => null);
  stubPrisma(t, prisma.brokerClientBinding, 'create', async () => ({ id: 'bind-1' }));
  stubPrisma(t, prisma.brokerConnection, 'findFirst', async () => null);
  stubPrisma(t, prisma.brokerConnection, 'create', async (args: any) => ({
    id: 'b-new',
    broker: args.data.broker,
    accountAlias: args.data.accountAlias,
    clientId: args.data.clientId,
    isActive: true,
    lastSyncedAt: null,
    createdAt: new Date().toISOString(),
  }));
  stubPrisma(t, prisma, '$transaction', async (run: any) =>
    run({
      brokerClientBinding: prisma.brokerClientBinding,
      brokerConnection: prisma.brokerConnection,
    }),
  );

  const csrf = await fetch(`${baseUrl}/auth/csrf`);
  const { csrfToken } = await csrf.json();
  const cookie = csrf.headers.getSetCookie().map((h) => h.split(';')[0]).join('; ');
  const headers = {
    authorization: `Bearer ${signAccessToken({ id: userId, tokenVersion: 1 })}`,
    'content-type': 'application/json',
    'csrf-token': csrfToken,
    cookie,
  };

  const okRes = await fetch(`${baseUrl}/brokers`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ broker: ' DHAN ', apiKey: 'test-token', clientId: ' cl-1 ' }),
  });
  assert.equal(okRes.status, 201);
  const okBody = await okRes.json();
  assert.equal(okBody.broker, 'dhan');
  assert.equal(okBody.clientId, 'CL-1');

  config.brokerEncryptionKey = '';
  const noKeyRes = await fetch(`${baseUrl}/brokers`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ broker: 'dhan', apiKey: 'test-token', clientId: 'CL-1' }),
  });
  assert.equal(noKeyRes.status, 503);
});

test('POST /api/brokers enforces one Client ID per email across accounts and locks verified users', async (t) => {
  const { hashOwnerEmail } = await import('../../src/lib/brokers/clientBinding');
  const otherUserId = '00000000-0000-4000-8000-000000000099';
  const emailAHash = hashOwnerEmail('user1@riskrule.in');

  const verifiedBinding = {
    id: 'bind-locked',
    broker: 'dhan',
    normalizedClientId: '1111734625',
    userId,
    ownerEmailHash: emailAHash,
    isVerified: true,
  };

  stubPrisma(t, prisma.user, 'findUnique', async (args: any) => {
    const id = args?.where?.id;
    return {
      id,
      email: id === otherUserId ? 'user2@riskrule.in' : 'user1@riskrule.in',
      tokenVersion: 1,
      role: 'USER',
      plan: 'FREE',
      mustChangePassword: false,
      orgMemberships: [],
    };
  });
  stubPrisma(t, prisma.brokerClientBinding, 'findUnique', async (args: any) => {
    if (args?.where?.unique_broker_client_id?.normalizedClientId === '1111734625') {
      return verifiedBinding;
    }
    if (args?.where?.unique_user_broker_binding?.userId === userId) {
      return verifiedBinding;
    }
    return null;
  });
  stubPrisma(t, prisma.brokerConnection, 'findFirst', async () => null);
  stubPrisma(t, prisma, '$transaction', async (run: any) =>
    run({
      brokerClientBinding: prisma.brokerClientBinding,
      brokerConnection: prisma.brokerConnection,
    }),
  );

  const csrf = await fetch(`${baseUrl}/auth/csrf`);
  const { csrfToken } = await csrf.json();
  const cookie = csrf.headers.getSetCookie().map((h) => h.split(';')[0]).join('; ');

  // Second user / email attempting to use Email A's Client ID -> 409 Conflict
  const otherUserRes = await fetch(`${baseUrl}/brokers`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${signAccessToken({ id: otherUserId, tokenVersion: 1 })}`,
      'content-type': 'application/json',
      'csrf-token': csrfToken,
      cookie,
    },
    body: JSON.stringify({ broker: 'dhan', apiKey: 'other-token', clientId: '1111 734625' }),
  });
  assert.equal(otherUserRes.status, 409);
  assert.equal((await otherUserRes.json()).code, 'CLIENT_ID_ALREADY_BOUND');

  // Same user attempting to switch to a different Client ID once verified -> 409 Conflict
  const switchIdRes = await fetch(`${baseUrl}/brokers`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${signAccessToken({ id: userId, tokenVersion: 1 })}`,
      'content-type': 'application/json',
      'csrf-token': csrfToken,
      cookie,
    },
    body: JSON.stringify({ broker: 'dhan', apiKey: 'user1-token', clientId: '9999888877' }),
  });
  assert.equal(switchIdRes.status, 409);
  assert.equal((await switchIdRes.json()).code, 'USER_CLIENT_ID_LOCKED');
});

test('POST /api/brokers/sync/:broker survives notification errors and releases lock cleanly', async (t) => {
  const { brokerAdapterRegistry } = await import('../../src/lib/brokers/BrokerAdapterRegistry');
  const { ContextService } = await import('../../src/lib/ai/ContextService');
  const { CoachMemoryWriter } = await import('../../src/services/CoachMemoryWriter');

  stubPrisma(t, prisma.user, 'findUnique', async () => ({
    id: userId, tokenVersion: 1, role: 'USER', plan: 'FREE', mustChangePassword: false, orgMemberships: [],
  }));
  stubPrisma(t, prisma.brokerConnection, 'findFirst', async () => ({
    id: 'b-1', userId, broker: 'dhan', clientId: 'CL-1', apiKey: 'plain-api-key',
    apiSecret: null, accessToken: null, refreshToken: null, metadata: null, lastSyncedAt: null,
  }));
  stubPrisma(t, prisma.tradingRule, 'findUnique', async () => null);
  stubPrisma(t, prisma.brokerConnection, 'update', async () => ({ id: 'b-1' }));
  stubPrisma(t, prisma.notification, 'create', async () => { throw new Error('Simulated notification DB blip'); });
  stubPrisma(t, prisma, '$transaction', async (run: any) =>
    run({
      $executeRaw: async () => 1,
      trade: { updateMany: async () => ({ count: 0 }) },
      brokerConnection: prisma.brokerConnection,
      brokerClientBinding: { upsert: async () => ({ id: 'bind-1', isVerified: true }) },
    }),
  );
  t.mock.method(ContextService, 'invalidateUserCache', async () => { });
  t.mock.method(CoachMemoryWriter, 'sync', async () => { });

  let returnNeedsReauth = false;
  t.mock.method(brokerAdapterRegistry, 'getAdapter', () => ({
    providerId: 'dhan',
    sync: async () => returnNeedsReauth
      ? { tradesToInsert: [], tradesToUpdate: [], latestTradeTime: null, fetchedDates: [], needsReauth: true }
      : { tradesToInsert: [], tradesToUpdate: [], latestTradeTime: null, fetchedDates: [] },
  }));

  const csrf = await fetch(`${baseUrl}/auth/csrf`);
  const { csrfToken } = await csrf.json();
  const cookie = csrf.headers.getSetCookie().map((h) => h.split(';')[0]).join('; ');
  const headers = {
    authorization: `Bearer ${signAccessToken({ id: userId, tokenVersion: 1 })}`,
    'content-type': 'application/json',
    'csrf-token': csrfToken,
    cookie,
  };

  const syncOk = await fetch(`${baseUrl}/brokers/sync/DHAN`, { method: 'POST', headers, body: '{}' });
  assert.equal(syncOk.status, 200);
  assert.equal((await syncOk.json()).count, 0);

  returnNeedsReauth = true;
  const syncReauth = await fetch(`${baseUrl}/brokers/sync/dhan`, { method: 'POST', headers, body: '{}' });
  assert.equal(syncReauth.status, 401);
  assert.equal((await syncReauth.json()).needsReauth, true);
});

test('POST /api/auth/signup/send-otp and POST /api/auth/signup block disposable mail, alias duplicates, and require valid OTP', async (t) => {
  const { cache } = await import('../../src/lib/redis');
  const prevSmtpHost = process.env.SMTP_HOST;
  const prevSmtpUser = process.env.SMTP_USER;
  const prevSmtpPass = process.env.SMTP_PASS;
  const prevFrom = process.env.SMTP_FROM_EMAIL;

  process.env.SMTP_HOST = 'smtp.fixture.local';
  process.env.SMTP_USER = 'noreply@riskrule.in';
  process.env.SMTP_PASS = `fixture-${randomBytes(6).toString('hex')}`;
  process.env.SMTP_FROM_EMAIL = 'noreply@riskrule.in';

  const sentMessages: Array<{ to: string; subject: string; text: string }> = [];
  t.mock.method(nodemailer, 'createTransport', () => ({
    sendMail: async (mail: { to: string; subject: string; text: string }) => {
      sentMessages.push(mail);
      return { messageId: 'fixture-msg-1' };
    },
  }));

  t.after(async () => {
    await cache.del('signup-otp:fresh.trader@gmail.com').catch(() => { });
    await cache.del('signup-otp-cd:fresh.trader@gmail.com').catch(() => { });
    if (prevSmtpHost === undefined) delete process.env.SMTP_HOST; else process.env.SMTP_HOST = prevSmtpHost;
    if (prevSmtpUser === undefined) delete process.env.SMTP_USER; else process.env.SMTP_USER = prevSmtpUser;
    if (prevSmtpPass === undefined) delete process.env.SMTP_PASS; else process.env.SMTP_PASS = prevSmtpPass;
    if (prevFrom === undefined) delete process.env.SMTP_FROM_EMAIL; else process.env.SMTP_FROM_EMAIL = prevFrom;
  });

  stubPrisma(t, prisma.user, 'findUnique', async ({ where }: { where: { email?: string; referralCode?: string } }) => {
    if (where.email === 'alice@gmail.com') {
      return { id: userId, email: 'alice@gmail.com' };
    }
    return null;
  });
  stubPrisma(t, prisma, '$queryRaw', async (_sql: TemplateStringsArray, local?: string) => {
    if (local === 'alice') {
      return [{ id: userId, email: 'alice@gmail.com' }];
    }
    return [];
  });
  stubPrisma(t, prisma.user, 'create', async ({ data }: { data: Record<string, unknown> }) => ({
    id: userId,
    email: data.email,
    fullName: data.fullName,
    phoneNumber: data.phoneNumber,
    avatarUrl: null,
    timezone: 'Asia/Kolkata',
    role: 'USER',
    referralCode: data.referralCode,
    plan: 'FREE',
    tokenVersion: 1,
  }));

  const csrf = await fetch(`${baseUrl}/auth/csrf`);
  const { csrfToken } = await csrf.json();
  const cookie = csrf.headers.getSetCookie().map((h) => h.split(';')[0]).join('; ');
  const headers = { 'content-type': 'application/json', 'csrf-token': csrfToken, cookie };

  // 1. Disposable domain rejected before sending OTP
  for (const tempEmail of ['throwaway@mail.tm', 'fresh@tmailor.com']) {
    const tempRes = await fetch(`${baseUrl}/auth/signup/send-otp`, {
      method: 'POST', headers, body: JSON.stringify({ email: tempEmail }),
    });
    assert.equal(tempRes.status, 400, `Expected 400 for ${tempEmail}`);
  }

  // 1b. Invalid/VoIP/dummy phone rejected on send-otp before sending OTP email
  for (const badPhone of ['9876543210', '+445601234567']) {
    const badPhoneRes = await fetch(`${baseUrl}/auth/signup/send-otp`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ email: 'fresh.trader@gmail.com', phoneNumber: badPhone }),
    });
    assert.equal(badPhoneRes.status, 400, `Expected 400 for phone ${badPhone}`);
  }

  // 1c. Public SMS inbox, landline, and bot-dotted Gmail alias rejected on signup directly
  for (const [badEmail, badPhone] of [
    ['fresh.trader@gmail.com', '+12018577757'],
    ['fresh.trader@gmail.com', '+911123456789'],
    ['a.b.c.d.e@gmail.com', '+919820198201'],
  ]) {
    const badSignupRes = await fetch(`${baseUrl}/auth/signup`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        email: badEmail,
        phoneNumber: badPhone,
        password: 'ValidPassword1',
        fullName: 'Fresh Trader',
      }),
    });
    assert.equal(badSignupRes.status, 400, `Expected 400 for ${badEmail} / ${badPhone}`);
  }
  assert.equal(sentMessages.length, 0);

  // 2. Gmail dot/plus alias duplicating alice@gmail.com rejected
  const aliasRes = await fetch(`${baseUrl}/auth/signup/send-otp`, {
    method: 'POST', headers, body: JSON.stringify({ email: 'a.l.i.c.e+promo@gmail.com' }),
  });
  assert.equal(aliasRes.status, 400);

  // 3. Signup without OTP fails closed
  const missingOtpRes = await fetch(`${baseUrl}/auth/signup`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      email: 'fresh.trader@gmail.com',
      phoneNumber: '+919820198201',
      password: 'ValidPassword1',
      fullName: 'Fresh Trader',
    }),
  });
  assert.equal(missingOtpRes.status, 400);
  assert.equal((await missingOtpRes.json()).code, 'EMAIL_OTP_REQUIRED');

  // 4. Send valid OTP to clean email & phone
  const sendRes = await fetch(`${baseUrl}/auth/signup/send-otp`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ email: 'fresh.trader@gmail.com', fullName: 'Fresh Trader', phoneNumber: '098201-98201' }),
  });
  assert.equal(sendRes.status, 200);
  assert.equal(sentMessages.length, 1);
  const codeMatch = sentMessages[0].text.match(/\b(\d{6})\b/);
  assert.ok(codeMatch, 'Expected 6-digit OTP in verification email');

  // 5. Wrong OTP rejected
  const wrongOtpRes = await fetch(`${baseUrl}/auth/signup`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      email: 'fresh.trader@gmail.com',
      phoneNumber: '+919820198201',
      password: 'ValidPassword1',
      fullName: 'Fresh Trader',
      emailOtp: '000000',
    }),
  });
  assert.equal(wrongOtpRes.status, 400);

  // 6. Valid OTP completes registration and stores canonical E.164 phone
  const okRes = await fetch(`${baseUrl}/auth/signup`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      email: 'fresh.trader@gmail.com',
      phoneNumber: '098201-98201',
      password: 'ValidPassword1',
      fullName: 'Fresh Trader',
      emailOtp: codeMatch[1],
    }),
  });
  assert.equal(okRes.status, 201);
  const created = await okRes.json();
  assert.equal(created.user.email, 'fresh.trader@gmail.com');
  assert.equal(created.user.phoneNumber, '+919820198201');
});

test('POST /api/brokers/sync/:broker returns 400 when stored credential was encrypted with another key', async (t) => {
  const { encryptSecret } = await import('../../src/lib/crypto');
  const otherKey = randomBytes(48).toString('base64url');
  const encryptedWithOtherKey = encryptSecret('dhan-secret-token', otherKey);

  stubPrisma(t, prisma.user, 'findUnique', async () => ({
    id: userId, tokenVersion: 1, role: 'USER', plan: 'FREE', mustChangePassword: false, orgMemberships: [],
  }));
  stubPrisma(t, prisma.brokerConnection, 'findFirst', async () => ({
    id: 'b-1', userId, broker: 'dhan', clientId: 'CL-1', apiKey: encryptedWithOtherKey,
    apiSecret: null, accessToken: null, refreshToken: null, metadata: null, lastSyncedAt: null,
  }));
  stubPrisma(t, prisma.tradingRule, 'findUnique', async () => null);
  stubPrisma(t, prisma.notification, 'create', async () => ({ id: 'n-1' }));

  const csrf = await fetch(`${baseUrl}/auth/csrf`);
  const { csrfToken } = await csrf.json();
  const cookie = csrf.headers.getSetCookie().map((h) => h.split(';')[0]).join('; ');
  const headers = {
    authorization: `Bearer ${signAccessToken({ id: userId, tokenVersion: 1 })}`,
    'content-type': 'application/json',
    'csrf-token': csrfToken,
    cookie,
  };

  const res = await fetch(`${baseUrl}/brokers/sync/dhan`, { method: 'POST', headers, body: '{}' });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.match(body.error, /Stored broker credentials could not be read/i);
});
