import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { once } from 'node:events';
import type { Server } from 'node:http';
import { createRequire } from 'node:module';
import { Socket } from 'node:net';
import { resolve } from 'node:path';
import { after, before, test } from 'node:test';
import dotenv from 'dotenv';

let server: Server | undefined;
let api: string;
let prisma: typeof import('../../src/db').prisma;
let pipelineDb: typeof import('../../src/db/pipeline').pipelineDb;
let settleCapturedPayment: typeof import('../../src/services/billing').settleCapturedPayment;
let redis: typeof import('../../src/lib/redis').redis;
const connect = Socket.prototype.connect;
const playwrightModule = process.env.RISK_STAGING_PLAYWRIGHT_MODULE;

function requireLocalDatabase(key: 'DATABASE_URL' | 'PIPELINE_DATABASE_URL', database: string): void {
  const url = new URL(process.env[key] ?? '');
  assert.equal(url.protocol, 'postgresql:');
  assert.equal(url.hostname, '127.0.0.1');
  assert.equal(url.pathname, '/' + database);
  assert(url.port);
}

before(async () => {
  assert.equal(process.env.RISK_STAGING_LOCAL, '1', 'Use an isolated local staging run');
  requireLocalDatabase('DATABASE_URL', 'riskrule_core_qa');
  requireLocalDatabase('PIPELINE_DATABASE_URL', 'riskrule_pipeline_qa');

  // Prevent application modules from loading provider credentials from workspace files.
  dotenv.config = () => ({ parsed: {} });
  for (const key of Object.keys(process.env)) {
    if (/^(R2_|AWS_|RAZORPAY_|RESEND_|SMTP_|GMAIL_|SENTRY_|D(HAN|ELTA)_|ANGEL|ANTHROPIC_|GROQ_|OPENAI_|MARKETAUX_|NEWSDATA_)/.test(key)) {
      delete process.env[key];
    }
  }
  // Empty values also prevent dotenv from filling these keys through another module instance.
  for (const key of ['SMTP_HOST', 'SMTP_USER', 'SMTP_PASS', 'GMAIL_USER', 'GMAIL_APP_PASSWORD', 'RESEND_API_KEY']) {
    process.env[key] = '';
  }
  Socket.prototype.connect = function (this: Socket, ...args: unknown[]) {
    const target = Array.isArray(args[0]) ? args[0][0] : args[0];
    const host = typeof target === 'object' && target !== null && 'host' in target ? target.host :
      typeof args[1] === 'string' ? args[1] : undefined;
    if (host !== undefined && host !== '127.0.0.1' && host !== '::1' && host !== 'localhost') {
      throw new Error('Disposable staging accepts loopback connections only');
    }
    return Reflect.apply(connect, this, args);
  };
  process.env.NODE_ENV = 'production';
  process.env.ENABLE_BACKGROUND_WORKERS = 'false';
  process.env.REDIS_URL = 'redis://127.0.0.1:1';
  process.env.JWT_SECRET = randomBytes(48).toString('base64url');
  process.env.CSRF_SECRET = randomBytes(48).toString('base64url');
  process.env.BROKER_ENCRYPTION_KEY = randomBytes(48).toString('base64url');

  const { default: app } = await import('../../src/index');
  ({ prisma } = await import('../../src/db'));
  ({ pipelineDb } = await import('../../src/db/pipeline'));
  ({ settleCapturedPayment } = await import('../../src/services/billing'));
  ({ redis } = await import('../../src/lib/redis'));
  if (playwrightModule) {
    const { default: express } = await import('express');
    const web = express();
    const dist = resolve('dist');
    web.use((req, res, next) => {
      if (req.path.startsWith('/api/')) return app(req, res, next);
      next();
    });
    web.use(express.static(dist));
    web.get('/{*path}', (_req, res) => res.sendFile('index.html', { root: dist }));
    server = web.listen(0, '127.0.0.1');
  } else {
    server = app.listen(0, '127.0.0.1');
  }
  await once(server, 'listening');
  const address = server.address();
  assert(address && typeof address !== 'string');
  api = 'http://127.0.0.1:' + address.port + '/api';
});

after(async () => {
  if (server?.listening) {
    await new Promise<void>((resolve, reject) => server!.close(error => error ? reject(error) : resolve()));
  }
  await Promise.all([prisma?.$disconnect(), pipelineDb?.$disconnect()]);
  redis?.disconnect();
  Socket.prototype.connect = connect;
});

async function change(path: string, body: object, token?: string) {
  const csrf = await fetch(api + '/auth/csrf');
  assert.equal(csrf.status, 200);
  const cookie = csrf.headers.get('set-cookie')?.split(';')[0];
  assert(cookie);
  const { csrfToken } = await csrf.json();
  const headers = { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken, Cookie: cookie,
    ...(token ? { Authorization: 'Bearer ' + token } : {}) };
  return fetch(api + path, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(8000) });
}

function get(path: string, token: string) {
  return fetch(api + path, { headers: { Authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(8000) });
}

const password = 'StagingOnlyTest1';
const sharedSignup = { password, phoneNumber: '9876543210' };
const id = () => randomBytes(5).toString('hex');

async function signupRetail() {
  const email = 'trader-' + id() + '@example.com';
  const response = await change('/auth/signup', { ...sharedSignup, email, fullName: 'Staging Trader' });
  assert.equal(response.status, 201, await response.clone().text());
  return { email, ...await response.json() };
}

async function signupAcademy() {
  const suffix = id();
  const orgCode = 'QA' + suffix.toUpperCase();
  const email = 'owner-' + suffix + '@example.com';
  const response = await change('/auth/org/signup', {
    ...sharedSignup, email, orgCode, organizationName: 'Staging Academy ' + suffix, ownerName: 'Staging Owner',
  });
  assert.equal(response.status, 201, await response.clone().text());
  return { email, orgCode, ...await response.json() };
}

test('provider-independent staging uses both initialized PostgreSQL databases', async () => {
  assert.equal((await fetch(api + '/health')).status, 200);
  const [core] = await prisma.$queryRaw<Array<{ name: string }>>`SELECT current_database()::text AS name`;
  const [pipeline] = await pipelineDb.$queryRaw<Array<{ name: string }>>`SELECT current_database()::text AS name`;
  assert.equal(core.name, 'riskrule_core_qa');
  assert.equal(pipeline.name, 'riskrule_pipeline_qa');
});

test('retail registration, sign-in, and trade ledger persist through HTTP', async () => {
  const account = await signupRetail();
  const login = await change('/auth/login', { email: account.email, password });
  assert.equal(login.status, 200, await login.clone().text());
  const { token } = await login.json();
  const trade = await change('/trades', {
    date: '2026-12-03T06:00:00.000Z', symbol: 'QA-FIXTURE', market: 'NSE', instrumentType: 'EQUITY',
    direction: 'LONG', entryPrice: 100, exitPrice: 120, quantity: 3, pnl: 60, charges: 5, netPnl: 55, status: 'WIN',
  }, token);
  assert.equal(trade.status, 201, await trade.clone().text());
  const recorded = await trade.json();
  const ledger = await get('/trades', token);
  assert.equal(ledger.status, 200);
  assert((await ledger.json()).some((item: { id: string }) => item.id === recorded.id));
  assert.equal(Number((await prisma.trade.findUniqueOrThrow({ where: { id: recorded.id } })).netPnl), 55);
});

test('organization registration, role sign-in, and concurrent seat provisioning persist', async () => {
  const first = await signupAcademy();
  const second = await signupAcademy();
  const login = await change('/auth/org/login', { orgCode: first.orgCode, identifier: first.email, password });
  assert.equal(login.status, 200, await login.clone().text());
  const { token } = await login.json();
  await prisma.organization.update({ where: { id: first.organization.id }, data: { seatLimit: 1 } });
  const responses = await Promise.all(['QA-1', 'QA-2'].map(orgLoginId =>
    change('/org/students', { fullName: 'Staging Student', orgLoginId }, token),
  ));
  assert.equal(responses.filter(response => response.status === 201).length, 1);
  assert(responses.some(response => response.status >= 400 && response.status < 500));
  const member = await prisma.organizationMember.findFirstOrThrow({ where: { organizationId: first.organization.id, role: 'STUDENT' } });
  const overview = await get('/org/overview', token);
  assert.equal(overview.status, 200);
  assert.equal((await overview.json()).kpis.activeStudents, 1);
  const otherOverview = await get('/org/overview', second.token);
  assert.equal(otherOverview.status, 200);
  assert.equal((await otherOverview.json()).kpis.activeStudents, 0);
  assert.equal((await get('/org/students/' + member.userId, second.token)).status, 404);
});

test('built frontend completes institute registration, owner sign-in, and first student access', {
  skip: !playwrightModule && 'Set RISK_STAGING_PLAYWRIGHT_MODULE to a Playwright installation',
}, async () => {
  assert(playwrightModule);
  const { chromium } = createRequire(__filename)(playwrightModule);
  const browser = await chromium.launch({ channel: 'chrome' });
  const origin = new URL(api).origin;
  const unique = id();
  const code = 'QA' + unique.toUpperCase();
  const email = `browser-${unique}@example.com`;
  const institute = `Staging Academy ${unique}`;
  try {
    const open = async (pathname: string) => {
      const context = await browser.newContext({ viewport: { width: 390, height: 900 }, serviceWorkers: 'block' });
      await context.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      const page = await context.newPage();
      const requests: string[] = [];
      page.on('request', request => requests.push(new URL(request.url()).pathname));
      page.setDefaultTimeout(12_000);
      await page.goto(origin + pathname);
      await page.getByRole('button', { name: 'Customize', exact: true }).click();
      await page.getByRole('button', { name: 'Reject optional cookies', exact: true }).click();
      return { context, page, requests };
    };
    const registration = await open('/');
    const page = registration.page;
    await page.getByRole('navigation', { name: 'Institute access' }).getByRole('link', { name: 'Register an institute' }).click();
    await page.getByLabel('Institute or organization name').fill(institute);
    await page.getByLabel('Organization code').fill(code.toLowerCase());
    await page.getByLabel('Owner full name').fill('Browser Test Owner');
    await page.getByLabel('Work email').fill(email);
    await page.getByLabel('Mobile number').fill(sharedSignup.phoneNumber);
    await page.getByLabel('Owner Password').fill(password);
    const signup = page.waitForResponse(response => response.url().endsWith('/api/auth/org/signup'));
    await page.getByRole('button', { name: 'Start institute trial' }).click();
    assert.equal((await signup).status(), 201);
    await page.getByRole('heading', { name: `${institute} dashboard` }).waitFor();
    assert((await registration.context.cookies()).some((cookie: { name: string; httpOnly: boolean; secure: boolean }) =>
      cookie.name === 'token' && cookie.httpOnly && cookie.secure));
    await page.reload();
    await page.getByRole('heading', { name: `${institute} dashboard` }).waitFor();
    await registration.context.close();

    const login = await open('/org/login');
    await login.page.getByLabel('Organization code').fill(code.toLowerCase());
    await login.page.getByLabel('Student ID or work email').fill(email);
    await login.page.getByLabel('Password', { exact: true }).fill(password);
    const signedIn = login.page.waitForResponse(response => response.url().endsWith('/api/auth/org/login'));
    await login.page.getByRole('button', { name: 'Sign in', exact: true }).click();
    assert.equal((await signedIn).status(), 200);
    await login.page.getByRole('heading', { name: `${institute} dashboard` }).waitFor();
    await login.page.goto(origin + '/app/org/students');
    await login.page.getByRole('button', { name: 'Add Student' }).click();
    await login.page.getByLabel('Student Name').fill('Staging Browser Student');
    await login.page.getByLabel('Login ID').fill('ST-001');
    const provisioning = login.page.waitForResponse(response => response.url().endsWith('/api/org/students') && response.request().method() === 'POST');
    await login.page.getByRole('button', { name: 'Provision ID' }).click();
    const provisioned = await provisioning;
    assert.equal(provisioned.status(), 201);
    const { credential } = await provisioned.json();
    await login.page.getByRole('heading', { name: 'One-Time Student Credentials Issued' }).waitFor();
    await login.context.close();
    for (const requests of [registration.requests, login.requests]) {
      assert(!requests.some(path => /^\/api\/(trades|brokers)(?:\/|$)/.test(path)), 'Institute pages requested trader data');
    }

    const student = await open('/org/login');
    await student.page.getByLabel('Organization code').fill(code);
    await student.page.getByLabel('Student ID or work email').fill(credential.orgLoginId);
    await student.page.getByLabel('Password', { exact: true }).fill(credential.tempPassword);
    await student.page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await student.page.waitForURL('**/org/force-password');
    await student.page.reload();
    await student.page.getByLabel('Temporary Password').fill(credential.tempPassword);
    const privatePassword = 'NewStagingOnlyTest1';
    await student.page.getByLabel('New Private Password').fill(privatePassword);
    await student.page.getByLabel('Confirm New Password').fill(privatePassword);
    const rotation = student.page.waitForResponse(response => response.url().endsWith('/api/auth/force-change-password'));
    await student.page.getByRole('button', { name: 'Save Password & Continue' }).click();
    assert.equal((await rotation).status(), 200);
    await student.page.waitForURL('**/app');
    await student.page.getByRole('heading', { name: 'Trading dashboard' }).waitFor();
    if (!student.requests.includes('/api/trades')) {
      await student.page.waitForRequest(request => new URL(request.url()).pathname === '/api/trades');
    }
    await student.context.close();

    const persisted = await prisma.organization.findUniqueOrThrow({ where: { orgCode: code } });
    assert.equal(persisted.name, institute);
    const member = await prisma.organizationMember.findFirstOrThrow({
      where: { organizationId: persisted.id, orgLoginId: credential.orgLoginId }, include: { user: true },
    });
    assert.equal(member.user.mustChangePassword, false);
  } finally {
    await browser.close();
  }
});

test('admin organization filters paginate database results and honor the current role', async () => {
  const { signAccessToken } = await import('../../src/lib/jwt');
  const unique = id();
  const admin = await prisma.user.create({ data: { email: `admin-${unique}@example.com`, password: 'fixture', role: 'ADMIN' } });
  const token = signAccessToken(admin);
  await prisma.organization.createMany({ data: Array.from({ length: 52 }, (_, index) => ({
    orgCode: `QA${unique}${index}`, name: `Admin test ${unique} ${index}`, ownerId: admin.id,
  })) });
  const path = `/admin/organizations?q=${unique}`;
  const [first, second] = await Promise.all([get(path + '&page=1', token), get(path + '&page=2', token)]);
  assert.equal(first.status, 200);
  assert.equal(second.status, 200);
  const firstPage = await first.json();
  const secondPage = await second.json();
  assert.equal(firstPage.total, 52);
  assert.equal(firstPage.organizations.length, 25);
  assert.equal(secondPage.organizations.length, 25);
  assert.equal(new Set([...firstPage.organizations, ...secondPage.organizations].map(org => org.id)).size, 50);
  assert.equal((await get('/admin/revenue/summary', token)).status, 403);
  await prisma.user.update({ where: { id: admin.id }, data: { role: 'SUPER_ADMIN' } });
  assert.equal((await get('/admin/revenue/summary', token)).status, 200);
  await prisma.user.update({ where: { id: admin.id }, data: { role: 'USER' } });
  assert.equal((await get(path, token)).status, 403);
});

test('concurrent retail settlement records one activation in PostgreSQL', async () => {
  const account = await signupRetail();
  const payment = await prisma.payment.create({
    data: { userId: account.user.id, amount: 149900, planType: 'PRO', billingCycle: 'monthly', razorpayOrderId: 'test_order_' + id() },
  });
  const razorpayPaymentId = 'test_payment_' + id();
  const outcomes = await Promise.all((['verify', 'webhook'] as const).map(source =>
    settleCapturedPayment({ paymentId: payment.id, razorpayPaymentId, source }),
  ));
  assert.equal(outcomes.filter(result => result.activated).length, 1);
  assert.equal((await prisma.payment.findUniqueOrThrow({ where: { id: payment.id } })).status, 'captured');
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: account.user.id } })).plan, 'PRO');
  assert.equal(await prisma.subscription.count({ where: { userId: account.user.id } }), 1);
  assert.equal(await prisma.notification.count({ where: { userId: account.user.id } }), 1);
});

test('notification streams end at session expiry and require current authorization to reopen', async () => {
  const { default: jwt } = await import('jsonwebtoken');
  const { config } = await import('../../src/config/env');
  const account = await signupRetail();
  const user = await prisma.user.findUniqueOrThrow({ where: { id: account.user.id } });
  const token = jwt.sign({ userId: user.id, v: user.tokenVersion }, config.jwtSecret, {
    algorithm: 'HS256', issuer: config.jwtIssuer, audience: config.jwtAudience, expiresIn: 2,
  });
  const connection = await get('/notifications/stream', token);
  assert.equal(connection.status, 200);
  assert.match(connection.headers.get('content-type') ?? '', /text\/event-stream/);
  assert.match(await connection.text(), /event: connected/);
  assert.equal((await get('/notifications/stream', token)).status, 401);
});

test('a password reset link completes only once and invalidates the previous session', async () => {
  const account = await signupRetail();
  const token = randomBytes(32).toString('hex');
  await prisma.passwordResetToken.create({ data: {
    userId: account.user.id, tokenHash: createHash('sha256').update(token).digest('hex'),
    expiresAt: new Date(Date.now() + 60_000),
  } });
  const choices = ['NewStagingPass1', 'NewStagingPass2'];
  const attempts = await Promise.all(choices.map(password => change('/auth/reset-password', { token, password })));
  assert.deepEqual(attempts.map(response => response.status).sort(), [200, 400]);
  const acceptedPassword = choices[attempts.findIndex(response => response.status === 200)];
  assert.equal((await get('/auth/me', account.token)).status, 401);
  assert.equal((await change('/auth/login', { email: account.email, password: acceptedPassword })).status, 200);
  assert.equal(await prisma.passwordResetToken.count({ where: { userId: account.user.id } }), 0);
  assert.equal(await prisma.auditLog.count({ where: { targetId: account.user.id, action: 'PASSWORD_RESET_COMPLETED' } }), 1);
});

test('unavailable email delivery preserves a generic response and leaves no active reset token', async () => {
  const account = await signupRetail();
  const requestReset = (email: string) => change('/auth/forgot-password', { email });
  const [real, missing] = await Promise.all([requestReset(account.email), requestReset('unknown-' + id() + '@example.com')]);
  assert.equal(real.status, 200);
  assert.equal(missing.status, 200);
  assert.deepEqual(await real.json(), await missing.json());
  assert.equal(await prisma.passwordResetToken.count({ where: { userId: account.user.id } }), 0);
});

test('vault confirmation and deletion keep quota consistent in PostgreSQL', async (t) => {
  const { S3Client, HeadObjectCommand, DeleteObjectCommand } = await import('@aws-sdk/client-s3');
  const { config } = await import('../../src/config/env');
  const { confirmOrgUpload, deleteOrgAssetById, requestOrgUploadUrl, VaultError } = await import('../../src/services/r2VaultService');
  const sizes = new Map<string, number>();
  let allowDelete = false;
  // Keep transport in memory. The database and locking are real.
  t.mock.method(S3Client.prototype, 'send', async (command: HeadObjectCommand | DeleteObjectCommand) => {
    const key = command.input.Key!;
    if (command instanceof HeadObjectCommand) return { ContentLength: sizes.get(key) };
    if (!allowDelete) throw new Error('Simulated storage failure');
    sizes.delete(key);
    return {};
  });
  Object.assign(config.r2, { accountId: 'fixture', accessKeyId: 'fixture', secretAccessKey: 'fixture', bucketName: 'test' });

  const account = await signupAcademy();
  const orgId = account.organization.id;
  const userId = account.user.id;
  const actor = { orgId, userId, orgRole: 'ORG_OWNER' };
  await prisma.organization.update({ where: { id: orgId }, data: { storageLimitBytes: 100n } });
  const ticket = await requestOrgUploadUrl({
    ...actor, assignedBatchIds: [], category: 'REPORT', title: 'New report',
    fileName: 'report.pdf', mimeType: 'application/pdf', sizeBytes: 60,
  });
  const signedHeaders = new URL(ticket.uploadUrl).searchParams.get('X-Amz-SignedHeaders')?.split(';');
  assert(signedHeaders?.includes('if-none-match'));
  assert(signedHeaders?.includes('content-type'));
  assert.deepEqual(ticket.uploadHeaders, { 'Content-Type': 'application/pdf', 'If-None-Match': '*' });
  await assert.rejects(deleteOrgAssetById({ ...actor, assetId: ticket.assetId }), (error: unknown) =>
    error instanceof VaultError && error.statusCode === 409);

  const makeAsset = async (storedSize: number) => {
    const r2Key = 'orgs/' + orgId + '/report/' + userId + '/' + id() + '.pdf';
    sizes.set(r2Key, storedSize);
    return prisma.orgAsset.create({ data: {
      organizationId: orgId, uploadedById: userId, category: 'REPORT',
      title: 'Staging report', r2Key, mimeType: 'application/pdf', sizeBytes: 60,
      createdAt: new Date(Date.now() - 120_000),
    } });
  };
  const empty = await makeAsset(0);
  await assert.rejects(confirmOrgUpload({ ...actor, assetId: empty.id }), (error: unknown) =>
    error instanceof VaultError && error.statusCode === 400);
  const assets = await Promise.all([makeAsset(60), makeAsset(60)]);
  const results = await Promise.allSettled(assets.map(asset => confirmOrgUpload({ ...actor, assetId: asset.id })));
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
  const active = await prisma.orgAsset.findFirstOrThrow({ where: { organizationId: orgId, status: 'ACTIVE' } });
  const remaining = () => prisma.organization.findUniqueOrThrow({ where: { id: orgId } });
  assert.equal((await remaining()).storageUsedBytes, 60n);
  await confirmOrgUpload({ ...actor, assetId: active.id });
  assert.equal((await remaining()).storageUsedBytes, 60n);

  await assert.rejects(deleteOrgAssetById({ ...actor, assetId: active.id }), (error: unknown) =>
    error instanceof VaultError && error.statusCode === 502);
  assert.equal((await remaining()).storageUsedBytes, 60n);
  assert.equal((await prisma.orgAsset.findUniqueOrThrow({ where: { id: active.id } })).status, 'ACTIVE');
  allowDelete = true;
  await deleteOrgAssetById({ ...actor, assetId: active.id });
  await deleteOrgAssetById({ ...actor, assetId: empty.id });
  assert.equal((await remaining()).storageUsedBytes, 0n);
  assert.equal(sizes.has(empty.r2Key), false);
});

test('organization seat quotes apply only to their current billing period and within plan capacity', async () => {
  const { settleOrgCapturedPayment } = await import('../../src/services/billing');
  const account = await signupAcademy();
  const orgId = account.organization.id;
  await prisma.organization.update({ where: { id: orgId }, data: { status: 'ACTIVE', planType: 'ORG_STARTER', seatLimit: 999 } });
  const now = Date.now();
  const period = await prisma.orgSubscription.create({ data: {
    organizationId: orgId, planType: 'ORG_STARTER', billingCycle: 'monthly', seatCount: 999, status: 'active',
    razorpaySubscriptionId: 'test_period_' + id(), razorpayPlanId: 'starter_fixture',
    currentPeriodStart: new Date(now - 10_000), currentPeriodEnd: new Date(now + 86_400_000),
  } });
  const quote = (subscriptionId: string | null, endsAt: Date | null) => prisma.orgPayment.create({ data: {
    organizationId: orgId, paidByUserId: account.user.id, amount: 29900, planType: 'ORG_STARTER',
    billingCycle: 'monthly', seatCount: 1, paymentKind: 'SEAT_TOPUP',
    quotedSubscriptionId: subscriptionId, quotedPeriodEnd: endsAt,
  } });
  const orders = await Promise.all([quote(period.id, period.currentPeriodEnd), quote(period.id, period.currentPeriodEnd)]);
  const capture = (orgPaymentId: string, paymentRef: string) => settleOrgCapturedPayment({
    orgPaymentId, razorpayPaymentId: paymentRef, source: 'verify',
  });
  const results = await Promise.all(orders.map(order => capture(order.id, 'test_capture_' + id())));
  assert.equal(results.filter(result => result.activated).length, 1);
  assert.equal(results.filter(result => result.requiresReview).length, 1);
  const remaining = () => prisma.organization.findUniqueOrThrow({ where: { id: orgId } });
  assert.equal((await remaining()).seatLimit, 1000);
  assert.equal((await prisma.orgSubscription.findUniqueOrThrow({ where: { id: period.id } })).seatCount, 1000);
  const pendingReview = await prisma.orgPayment.findFirstOrThrow({ where: { organizationId: orgId, reviewReason: 'PLAN_SEAT_LIMIT' } });
  assert.equal(pendingReview.status, 'captured');
  assert.equal((await capture(pendingReview.id, pendingReview.razorpayPaymentId!)).requiresReview, true);

  const staleQuote = await quote(period.id, new Date(now - 1000));
  assert.equal((await capture(staleQuote.id, 'test_stale_' + id())).requiresReview, true);
  assert.equal((await prisma.orgPayment.findUniqueOrThrow({ where: { id: staleQuote.id } })).reviewReason, 'QUOTE_PERIOD_CHANGED');
  const legacyQuote = await quote(null, null);
  assert.equal((await capture(legacyQuote.id, 'test_legacy_' + id())).requiresReview, true);
  assert.equal((await remaining()).seatLimit, 1000);
});
