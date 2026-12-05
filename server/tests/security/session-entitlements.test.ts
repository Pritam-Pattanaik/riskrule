import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import type { Response } from 'express';
import type { AuthRequest } from '../../src/middleware/auth';
import { effectiveOrganizationStatus } from '../../src/lib/orgEntitlements';
import { databasePoolConfig } from '../../src/db/poolConfig';
import { stubPrisma } from '../helpers/stubPrisma';

const userId = '00000000-0000-4000-8000-000000000001';
const orgId = '00000000-0000-4000-8000-000000000002';
const date = new Date('2026-12-03T00:00:00.000Z');
let prisma: typeof import('../../src/db').prisma;
let authenticate: typeof import('../../src/middleware/auth').authenticate;
let authenticateAccountRecovery: typeof authenticate;
let signAccessToken: typeof import('../../src/lib/jwt').signAccessToken;

before(async () => {
  process.env.JWT_SECRET = randomBytes(48).toString('base64url');
  process.env.CSRF_SECRET = randomBytes(48).toString('base64url');
  process.env.BROKER_ENCRYPTION_KEY = randomBytes(48).toString('base64url');
  process.env.DATABASE_URL = 'postgresql://fixture@127.0.0.1:1/fixture';
  ({ prisma } = await import('../../src/db'));
  ({ authenticate, authenticateAccountRecovery } = await import('../../src/middleware/auth'));
  ({ signAccessToken } = await import('../../src/lib/jwt'));
});

test('academy trial and paid access expire at the entitlement boundary', () => {
  const trial = { status: 'TRIAL', trialEndsAt: date, subscriptions: [] };
  assert.equal(effectiveOrganizationStatus(trial, new Date(date.getTime() - 1)), 'TRIAL');
  assert.equal(effectiveOrganizationStatus(trial, date), 'EXPIRED');
  const paid = { status: 'ACTIVE', trialEndsAt: null, subscriptions: [{ status: 'active', currentPeriodEnd: date }] };
  assert.equal(effectiveOrganizationStatus(paid, new Date(date.getTime() - 1)), 'ACTIVE');
  assert.equal(effectiveOrganizationStatus(paid, date), 'EXPIRED');
  assert.equal(effectiveOrganizationStatus({ ...paid, status: 'SUSPENDED' }, date), 'SUSPENDED');
});

test('remote databases verify their TLS peers and a plain loopback database is still supported', () => {
  for (const mode of ['disable', 'require', 'no-verify', 'verify-ca', 'verify-full']) {
    const remote = databasePoolConfig(`postgresql://user@db.example.test/core?sslmode=${mode}`);
    assert.equal(new URL(remote.connectionString!).searchParams.get('sslmode'), 'verify-full');
  }
  const local = 'postgresql://user@127.0.0.1:5432/core';
  assert.equal(databasePoolConfig(local).connectionString, local);
});

async function checkSession(
  middleware: typeof authenticate,
  scope: string | null,
  transport: 'header' | 'cookie' | 'query' = 'header',
) {
  const token = signAccessToken({ id: userId, tokenVersion: 1, orgId: scope });
  const req = {
    headers: transport === 'header' ? { authorization: `Bearer ${token}` } : {},
    cookies: transport === 'cookie' ? { token } : {},
    query: transport === 'query' ? { token } : {},
    path: '/stream',
  } as unknown as AuthRequest;
  let status = 200;
  let body: { code?: string } | undefined;
  let continued = false;
  const res = {
    status(code: number) { status = code; return this; },
    json(value: { code?: string }) { body = value; },
  };
  await middleware(req, res as unknown as Response, () => { continued = true; });
  return { status, body, continued, orgStatus: req.orgStatus };
}

test('expired owner may renew through account recovery only, while expired students remain denied', async (t) => {
  stubPrisma(t, prisma.user, 'findUnique', async () => ({
    id: userId, tokenVersion: 1, role: 'USER', plan: 'FREE', mustChangePassword: false,
    orgMemberships: [{ id: 'member' }],
  }));
  let role = 'ORG_OWNER';
  stubPrisma(t, prisma.organizationMember, 'findUnique', async () => ({
    role, status: 'ACTIVE', orgLoginId: 'ORG-01', teacherBatches: [],
    organization: { status: 'TRIAL', trialEndsAt: new Date(0), subscriptions: [], staffHidePnl: true },
  }));

  const normal = await checkSession(authenticate, orgId);
  assert.equal(normal.status, 403);
  assert.equal(normal.body?.code, 'ORG_ACCESS_EXPIRED');
  const renewal = await checkSession(authenticateAccountRecovery, orgId, 'cookie');
  assert.equal(renewal.continued, true);
  assert.equal(renewal.orgStatus, 'EXPIRED');
  role = 'STUDENT';
  assert.equal((await checkSession(authenticateAccountRecovery, orgId)).status, 403);
});

test('organization accounts stay scoped and password rotation gates ordinary requests', async (t) => {
  stubPrisma(t, prisma.user, 'findUnique', async () => ({
    id: userId, tokenVersion: 1, role: 'USER', plan: 'FREE', mustChangePassword: true,
    orgMemberships: [{ id: 'member' }],
  }));
  stubPrisma(t, prisma.organizationMember, 'findUnique', async () => ({
    role: 'STUDENT', status: 'ACTIVE', orgLoginId: 'ORG-01', teacherBatches: [],
    organization: { status: 'ACTIVE', trialEndsAt: null, subscriptions: [], staffHidePnl: true },
  }));

  assert.equal((await checkSession(authenticate, null)).body?.code, 'ORG_LOGIN_REQUIRED');
  assert.equal((await checkSession(authenticate, orgId)).body?.code, 'PASSWORD_CHANGE_REQUIRED');
  assert.equal((await checkSession(authenticateAccountRecovery, orgId)).continued, true);
  assert.equal((await checkSession(authenticate, orgId, 'query')).status, 401);
});
