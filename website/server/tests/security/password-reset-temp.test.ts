import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import type { Server } from 'node:http';
import { after, before, test } from 'node:test';
import bcrypt from 'bcrypt';
import nodemailer from 'nodemailer';
import {
  generateTemporaryPassword,
  validateOrgPassword,
} from '../../src/lib/orgAuth';
import {
  buildTemporaryPasswordEmailHtml,
  buildTemporaryPasswordEmailText,
} from '../../src/services/emailService';
import { stubPrisma } from '../helpers/stubPrisma';

let server: Server | undefined;
let baseUrl: string;
let prisma: typeof import('../../src/db').prisma;

const USER_ID = '00000000-0000-4000-8000-000000000101';
const ORG_ID = '00000000-0000-4000-8000-000000000202';

interface CookieJar {
  csrfToken: string;
  cookieHeader: string;
}

async function fetchCsrfJar(existingCookie = ''): Promise<CookieJar> {
  const res = await fetch(`${baseUrl}/auth/csrf`, {
    headers: existingCookie ? { cookie: existingCookie } : {},
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  const cookies = new Map<string, string>();
  for (const part of existingCookie.split(';').map((s) => s.trim()).filter(Boolean)) {
    const eq = part.indexOf('=');
    if (eq > 0) cookies.set(part.slice(0, eq), part.slice(eq + 1));
  }
  for (const setCookie of res.headers.getSetCookie()) {
    const pair = setCookie.split(';')[0];
    const eq = pair.indexOf('=');
    if (eq > 0) cookies.set(pair.slice(0, eq), pair.slice(eq + 1));
  }
  const cookieHeader = Array.from(cookies.entries()).map(([k, v]) => `${k}=${v}`).join('; ');
  return { csrfToken: body.csrfToken, cookieHeader };
}

function mergeCookies(existing: string, res: Response): string {
  const cookies = new Map<string, string>();
  for (const part of existing.split(';').map((s) => s.trim()).filter(Boolean)) {
    const eq = part.indexOf('=');
    if (eq > 0) cookies.set(part.slice(0, eq), part.slice(eq + 1));
  }
  for (const setCookie of res.headers.getSetCookie()) {
    const pair = setCookie.split(';')[0];
    const eq = pair.indexOf('=');
    if (eq > 0) cookies.set(pair.slice(0, eq), pair.slice(eq + 1));
  }
  return Array.from(cookies.entries()).map(([k, v]) => `${k}=${v}`).join('; ');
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
  process.env.SMTP_HOST = 'smtp.example.test';
  process.env.SMTP_PORT = '587';
  process.env.SMTP_USER = 'noreply@riskrule.in';
  process.env.SMTP_PASS = 'test-smtp-password';
  process.env.EMAIL_PUBLIC_URL = 'https://www.riskrule.in';

  const { default: app } = await import('../../src/index');
  ({ prisma } = await import('../../src/db'));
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
    server!.close((error) => (error ? reject(error) : resolve()));
  });
});

test('generateTemporaryPassword generates strong, unambiguous passwords', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 50; i++) {
    const pwd = generateTemporaryPassword(12);
    assert.equal(pwd.length, 12);
    assert.equal(validateOrgPassword(pwd), null);
    assert.doesNotMatch(pwd, /[<>&"'0O1lI]/);
    seen.add(pwd);
  }
  assert.equal(seen.size, 50);
});

test('temporary password email templates escape HTML and include instructions', () => {
  const html = buildTemporaryPasswordEmailHtml({
    firstName: '<img src=x onerror=alert(1)>Aarav',
    tempPassword: 'Ab9#Xy7@Kp2!',
    loginUrl: 'https://www.riskrule.in/login',
    expiryMinutes: 15,
    supportEmail: 'admin.riskrule@gmail.com',
    appUrl: 'https://www.riskrule.in',
  });
  const text = buildTemporaryPasswordEmailText({
    firstName: 'Aarav',
    tempPassword: 'Ab9#Xy7@Kp2!',
    loginUrl: 'https://www.riskrule.in/org/login',
    expiryMinutes: 15,
    supportEmail: 'admin.riskrule@gmail.com',
  });

  assert.doesNotMatch(html, /<img src=x/i);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;Aarav/);
  assert.match(html, /Ab9#Xy7@Kp2!/);
  assert.match(html, /Expires in 15 min/);
  assert.match(html, /https:\/\/www\.riskrule\.in\/login/);
  assert.match(text, /Ab9#Xy7@Kp2!/);
  assert.match(text, /https:\/\/www\.riskrule\.in\/org\/login/);
  assert.match(text, /15 minutes/);
});

test('end-to-end temporary password reset: forgot -> email -> sign in -> forced update -> change password', async (t) => {
  const originalPassword = 'OldUserPass1';
  const userState = {
    id: USER_ID,
    email: 'trader.reset@riskrule.in',
    password: await bcrypt.hash(originalPassword, 4),
    fullName: 'Reset Trader',
    phoneNumber: '+919876543210',
    avatarUrl: null as string | null,
    timezone: 'Asia/Kolkata',
    role: 'USER',
    plan: 'FREE',
    referralCode: 'RISK1234',
    isSyntheticEmail: false,
    mustChangePassword: false,
    tokenVersion: 1,
    updatedAt: new Date(),
    orgMemberships: [] as Array<{ id: string }>,
  };

  let resetTokens: Array<{
    id: string;
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    createdAt: Date;
    ipAddress?: string;
    userAgent?: string;
  }> = [];
  const auditLogs: Array<{ action: string; targetId: string }> = [];

  const sentMails: Array<{ to: string; subject: string; text: string; html: string }> = [];
  t.mock.method(nodemailer, 'createTransport', () => ({
    sendMail: async (mail: { to: string; subject: string; text: string; html: string }) => {
      sentMails.push(mail);
      return { messageId: 'fixture-msg-id' };
    },
  }));

  stubPrisma(t, prisma.user, 'findFirst', async (args: any) => {
    const targetEmail = args?.where?.email?.equals?.toLowerCase?.() ?? args?.where?.email?.toLowerCase?.();
    if (targetEmail && targetEmail === userState.email.toLowerCase()) {
      return { ...userState };
    }
    return null;
  });
  stubPrisma(t, prisma.user, 'findUnique', async (args: any) => {
    if (args?.where?.id === userState.id || args?.where?.email === userState.email) {
      return { ...userState };
    }
    return null;
  });
  stubPrisma(t, prisma.user, 'update', async (args: any) => {
    if (args?.data?.password) userState.password = args.data.password;
    if (typeof args?.data?.mustChangePassword === 'boolean') userState.mustChangePassword = args.data.mustChangePassword;
    if (args?.data?.tokenVersion?.increment) userState.tokenVersion += args.data.tokenVersion.increment;
    if (args?.data?.updatedAt) userState.updatedAt = args.data.updatedAt;
    return { ...userState };
  });

  stubPrisma(t, prisma.passwordResetToken, 'findFirst', async (args: any) => {
    const prefix = args?.where?.tokenHash?.startsWith;
    const gt = args?.where?.expiresAt?.gt;
    const matches = resetTokens.filter(
      (r) => r.userId === args?.where?.userId && (!prefix || r.tokenHash.startsWith(prefix)) && (!gt || r.expiresAt > gt),
    );
    return matches.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0] ?? null;
  });
  stubPrisma(t, prisma.passwordResetToken, 'deleteMany', async (args: any) => {
    const before = resetTokens.length;
    resetTokens = resetTokens.filter((r) => {
      if (args?.where?.id && r.id !== args.where.id) return true;
      if (args?.where?.userId && r.userId !== args.where.userId) return true;
      if (args?.where?.tokenHash && typeof args.where.tokenHash === 'string' && r.tokenHash !== args.where.tokenHash) return true;
      if (args?.where?.tokenHash?.startsWith && !r.tokenHash.startsWith(args.where.tokenHash.startsWith)) return true;
      if (args?.where?.expiresAt?.gt && !(r.expiresAt > args.where.expiresAt.gt)) return true;
      return false;
    });
    return { count: before - resetTokens.length };
  });
  stubPrisma(t, prisma.passwordResetToken, 'create', async (args: any) => {
    const row = {
      id: `tok-${resetTokens.length + 1}`,
      userId: args.data.userId,
      tokenHash: args.data.tokenHash,
      expiresAt: args.data.expiresAt,
      createdAt: new Date(),
      ipAddress: args.data.ipAddress,
      userAgent: args.data.userAgent,
    };
    resetTokens.push(row);
    return row;
  });
  stubPrisma(t, prisma.auditLog, 'create', async (args: any) => {
    auditLogs.push({ action: args.data.action, targetId: args.data.targetId });
    return { id: `audit-${auditLogs.length}` };
  });
  stubPrisma(t, prisma, '$transaction', async (run: any) => {
    const tx = {
      $queryRaw: async () => [{ id: userState.id }],
      user: prisma.user,
      passwordResetToken: prisma.passwordResetToken,
      auditLog: prisma.auditLog,
    };
    return run(tx);
  });

  // 1. Unknown email gets identical generic response without sending email
  const jar0 = await fetchCsrfJar();
  const unknownRes = await fetch(`${baseUrl}/auth/forgot-password`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'csrf-token': jar0.csrfToken, cookie: jar0.cookieHeader },
    body: JSON.stringify({ email: 'nobody@riskrule.in' }),
  });
  assert.equal(unknownRes.status, 200);
  const unknownJson = await unknownRes.json();
  assert.equal(sentMails.length, 0);

  // 2. Real email triggers temporary password email WITHOUT overwriting permanent password or invalidating tokenVersion
  const forgotRes = await fetch(`${baseUrl}/auth/forgot-password`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'csrf-token': jar0.csrfToken, cookie: jar0.cookieHeader },
    body: JSON.stringify({ email: '  TRADER.RESET@riskrule.in ' }),
  });
  assert.equal(forgotRes.status, 200);
  assert.deepEqual(await forgotRes.json(), unknownJson);
  assert.equal(sentMails.length, 1);
  assert.equal(userState.mustChangePassword, false);
  assert.equal(userState.tokenVersion, 1);
  assert.equal(await bcrypt.compare(originalPassword, userState.password), true);
  assert.equal(resetTokens.length, 1);
  assert.ok(resetTokens[0].tokenHash.startsWith('temp:'));

  // Extract the temporary password from the email text
  const match = sentMails[0].text.match(/Use this one-time temporary password to sign in:\n([^\n]+)/);
  assert(match && match[1], 'Temporary password must appear in email body');
  const tempPassword = match[1].trim();
  assert.equal(validateOrgPassword(tempPassword), null);

  // 3. Sign in with temporary password succeeds, returns mustChangePassword: true, rotates tokenVersion, consumes token
  const loginRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'csrf-token': jar0.csrfToken, cookie: jar0.cookieHeader },
    body: JSON.stringify({ email: userState.email, password: tempPassword }),
  });
  assert.equal(loginRes.status, 200);
  const loginJson = await loginRes.json();
  assert.equal(loginJson.user.mustChangePassword, true);
  assert.equal(userState.mustChangePassword, true);
  assert.equal(userState.tokenVersion, 2);
  assert.equal(resetTokens.length, 0);

  const recoveryCookie = mergeCookies(jar0.cookieHeader, loginRes);
  const recoveryJar = await fetchCsrfJar(recoveryCookie);

  // 4. Ordinary authenticated endpoints reject while mustChangePassword === true
  const blockedProfileRes = await fetch(`${baseUrl}/auth/profile`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', 'csrf-token': recoveryJar.csrfToken, cookie: recoveryJar.cookieHeader },
    body: JSON.stringify({ fullName: 'Blocked Update' }),
  });
  assert.equal(blockedProfileRes.status, 403);
  assert.equal((await blockedProfileRes.json()).code, 'PASSWORD_CHANGE_REQUIRED');

  // /auth/me still works under accountRecovery
  const meRecoveryRes = await fetch(`${baseUrl}/auth/me`, {
    headers: { cookie: recoveryJar.cookieHeader },
  });
  assert.equal(meRecoveryRes.status, 200);
  assert.equal((await meRecoveryRes.json()).user.mustChangePassword, true);

  // 5. Force-change-password rejects same password or wrong temp password
  const samePwdRes = await fetch(`${baseUrl}/auth/force-change-password`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'csrf-token': recoveryJar.csrfToken, cookie: recoveryJar.cookieHeader },
    body: JSON.stringify({ currentPassword: tempPassword, newPassword: tempPassword }),
  });
  assert.equal(samePwdRes.status, 400);

  const wrongCurRes = await fetch(`${baseUrl}/auth/force-change-password`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'csrf-token': recoveryJar.csrfToken, cookie: recoveryJar.cookieHeader },
    body: JSON.stringify({ currentPassword: 'WrongPassword1', newPassword: 'BrandNewPassword1' }),
  });
  assert.equal(wrongCurRes.status, 401);

  // 6. Force-change-password succeeds with tempPassword + newStrongPassword
  const newPassword = 'BrandNewPassword1!';
  const forceRes = await fetch(`${baseUrl}/auth/force-change-password`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'csrf-token': recoveryJar.csrfToken, cookie: recoveryJar.cookieHeader },
    body: JSON.stringify({ currentPassword: tempPassword, newPassword }),
  });
  assert.equal(forceRes.status, 200);
  assert.deepEqual(await forceRes.json(), { success: true, mustChangePassword: false });
  assert.equal(userState.mustChangePassword, false);
  assert.equal(userState.tokenVersion, 3);

  // Old recovery session cookie is now invalidated (tokenVersion mismatch)
  const staleMeRes = await fetch(`${baseUrl}/auth/me`, {
    headers: { cookie: recoveryJar.cookieHeader },
  });
  assert.equal(staleMeRes.status, 401);

  // New session cookie works for /auth/me and /auth/change-password
  const activeCookie = mergeCookies(recoveryJar.cookieHeader, forceRes);
  const activeJar = await fetchCsrfJar(activeCookie);
  const activeMeRes = await fetch(`${baseUrl}/auth/me`, {
    headers: { cookie: activeJar.cookieHeader },
  });
  assert.equal(activeMeRes.status, 200);
  assert.equal((await activeMeRes.json()).user.mustChangePassword, false);

  // Old temporary password no longer signs in
  const replayTempRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'csrf-token': jar0.csrfToken, cookie: jar0.cookieHeader },
    body: JSON.stringify({ email: userState.email, password: tempPassword }),
  });
  assert.equal(replayTempRes.status, 401);

  // 7. Authenticated settings password change (/auth/change-password) works and rotates tokenVersion
  const finalPassword = 'FinalSettingsPass9!';
  const changeRes = await fetch(`${baseUrl}/auth/change-password`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'csrf-token': activeJar.csrfToken, cookie: activeJar.cookieHeader },
    body: JSON.stringify({ currentPassword: newPassword, newPassword: finalPassword }),
  });
  assert.equal(changeRes.status, 200);
  assert.equal(userState.tokenVersion, 4);

  // Sign in with final password succeeds with mustChangePassword: false
  const finalLoginRes = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'csrf-token': jar0.csrfToken, cookie: jar0.cookieHeader },
    body: JSON.stringify({ email: userState.email, password: finalPassword }),
  });
  assert.equal(finalLoginRes.status, 200);
  assert.equal((await finalLoginRes.json()).user.mustChangePassword, false);
  assert.deepEqual(
    auditLogs.map((l) => l.action),
    ['PASSWORD_RESET_REQUESTED', 'TEMP_PASSWORD_SIGN_IN', 'FORCE_PASSWORD_CHANGE_COMPLETED', 'PASSWORD_CHANGED'],
  );
});

test('organization user temporary password cannot bypass org login and locks out after 5 wrong guesses', async (t) => {
  const orgUser = {
    id: USER_ID,
    email: 'owner.reset@apex.in',
    password: await bcrypt.hash('OwnerSecret1', 4),
    fullName: 'Apex Owner',
    phoneNumber: null,
    avatarUrl: null,
    timezone: 'Asia/Kolkata',
    role: 'USER',
    plan: 'FREE',
    referralCode: 'RISK5678',
    isSyntheticEmail: false,
    mustChangePassword: false,
    tokenVersion: 1,
    updatedAt: new Date(),
    orgMemberships: [{ id: 'member-1' }],
  };
  const tempPassword = generateTemporaryPassword(12);
  let resetTokens = [
    {
      id: 'tok-org-1',
      userId: orgUser.id,
      tokenHash: `temp:${await bcrypt.hash(tempPassword, 4)}`,
      expiresAt: new Date(Date.now() + 15 * 60_000),
      createdAt: new Date(),
    },
  ];

  stubPrisma(t, prisma.user, 'findFirst', async () => ({ ...orgUser }));
  stubPrisma(t, prisma.organization, 'findUnique', async () => ({
    id: ORG_ID,
    name: 'Apex Desk',
    orgCode: 'APEX',
    status: 'ACTIVE',
    planType: 'ORG_PRO',
    seatLimit: 25,
    staffLimit: 5,
    subscriptions: [],
  }));
  stubPrisma(t, prisma.organizationMember, 'findFirst', async () => ({
    id: 'member-1',
    userId: orgUser.id,
    role: 'ORG_OWNER',
    orgLoginId: 'OWNER',
    status: 'ACTIVE',
    user: { ...orgUser },
    teacherBatches: [],
  }));
  stubPrisma(t, prisma.user, 'update', async (args: any) => {
    if (args?.data?.password) orgUser.password = args.data.password;
    if (typeof args?.data?.mustChangePassword === 'boolean') orgUser.mustChangePassword = args.data.mustChangePassword;
    if (args?.data?.tokenVersion?.increment) orgUser.tokenVersion += args.data.tokenVersion.increment;
    return { ...orgUser };
  });
  stubPrisma(t, prisma.passwordResetToken, 'findFirst', async (args: any) => {
    const gt = args?.where?.expiresAt?.gt;
    return resetTokens.find((r) => r.userId === args?.where?.userId && (!gt || r.expiresAt > gt)) ?? null;
  });
  stubPrisma(t, prisma.passwordResetToken, 'deleteMany', async (args: any) => {
    const before = resetTokens.length;
    resetTokens = resetTokens.filter((r) => {
      if (args?.where?.id && r.id !== args.where.id) return true;
      if (args?.where?.userId && r.userId !== args.where.userId) return true;
      return false;
    });
    return { count: before - resetTokens.length };
  });
  stubPrisma(t, prisma.auditLog, 'create', async () => ({ id: 'audit-org' }));
  stubPrisma(t, prisma, '$transaction', async (run: any) =>
    run({
      $queryRaw: async () => [{ id: orgUser.id }],
      user: prisma.user,
      passwordResetToken: prisma.passwordResetToken,
      auditLog: prisma.auditLog,
    }),
  );

  const jar = await fetchCsrfJar();

  // Retail /auth/login rejects org user with 403 ORG_LOGIN_REQUIRED WITHOUT consuming temp token
  const retailAttempt = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'csrf-token': jar.csrfToken, cookie: jar.cookieHeader },
    body: JSON.stringify({ email: orgUser.email, password: tempPassword }),
  });
  assert.equal(retailAttempt.status, 403);
  assert.equal((await retailAttempt.json()).code, 'ORG_LOGIN_REQUIRED');
  assert.equal(resetTokens.length, 1);

  // 4 wrong temp password attempts on org login leave token intact, 5th burns it
  for (let i = 0; i < 4; i++) {
    const bad = await fetch(`${baseUrl}/auth/org/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'csrf-token': jar.csrfToken, cookie: jar.cookieHeader },
      body: JSON.stringify({ orgCode: 'APEX', identifier: orgUser.email, password: 'WrongTempPassword1!' }),
    });
    assert.equal(bad.status, 401);
  }
  assert.equal(resetTokens.length, 1);

  const fifthBad = await fetch(`${baseUrl}/auth/org/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'csrf-token': jar.csrfToken, cookie: jar.cookieHeader },
    body: JSON.stringify({ orgCode: 'APEX', identifier: orgUser.email, password: 'WrongTempPassword1!' }),
  });
  assert.equal(fifthBad.status, 401);
  assert.equal(resetTokens.length, 0);
});
