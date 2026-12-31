import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canonicalizeEmail,
  clearEmailDomainCacheForTests,
  findExistingUserByCanonicalEmail,
  isDisposableEmail,
  isDisposableMxHost,
  isSuspiciousGmailAliasTrick,
  isValidEmailFormat,
  validateEmail,
  verifyEmailDomainDeliverable,
} from '../../src/lib/disposableEmail';
import {
  buildSignupVerificationOtpHtml,
  buildSignupVerificationOtpText,
} from '../../src/services/emailService';

test('disposable email blocker covers maintained npm blocklist, wildcards, subdomains, and keywords', () => {
  for (const tempEmail of [
    'trader@mailinator.com',
    'user@sub.yopmail.fr',
    'burn@1secmail.com',
    'demo@mail.tm',
    'anon@0x01.tk',
    'sub@user.0x01.tk',
    'alias@anonaddy.me',
    'relay@mozmail.com',
    'custom@my-tempmail-hub.com',
    'fresh@tmailor.com',
    'bot@emailnator.com',
    'box@inboxes.com',
    'drop@mail.td',
    'temp@smailpro.com',
    'fast@tempail.com',
  ]) {
    assert.equal(isDisposableEmail(tempEmail), true, `Expected disposable detection for ${tempEmail}`);
    assert.ok(validateEmail(tempEmail), `Expected validateEmail error for ${tempEmail}`);
  }

  for (const legitEmail of [
    'trader@gmail.com',
    'desk@outlook.com',
    'support@riskrule.in',
    'team@yahoo.co.in',
  ]) {
    assert.equal(isValidEmailFormat(legitEmail), true);
    assert.equal(isDisposableEmail(legitEmail), false, `False positive on ${legitEmail}`);
    assert.equal(validateEmail(legitEmail), null);
  }
});

test('canonicalizeEmail normalizes Gmail dot/plus aliases and common +tag providers', () => {
  assert.equal(canonicalizeEmail('A.lice+promo@googlemail.com'), 'alice@gmail.com');
  assert.equal(canonicalizeEmail('a.l.i.c.e+test123@Gmail.COM'), 'alice@gmail.com');
  assert.equal(canonicalizeEmail('trader+alt1@outlook.com'), 'trader@outlook.com');
  assert.equal(canonicalizeEmail('trader+alt2@proton.me'), 'trader@proton.me');
  assert.equal(canonicalizeEmail('ops+team@custombroker.co.in'), 'ops+team@custombroker.co.in');
});

test('findExistingUserByCanonicalEmail catches Gmail dot and +tag duplicates via DB lookup', async () => {
  const seenEmails = new Map<string, { id: string; email: string }>([
    ['alice@gmail.com', { id: 'u-1', email: 'alice@gmail.com' }],
  ]);

  const mockDb = {
    user: {
      findUnique: async ({ where }: { where: { email: string } }) => seenEmails.get(where.email) ?? null,
    },
    $queryRaw: async (_strings: TemplateStringsArray, canonicalLocal: string) => {
      if (canonicalLocal === 'alice') {
        return [{ id: 'u-1', email: 'alice@gmail.com' }];
      }
      return [];
    },
  };

  const aliasHit = await findExistingUserByCanonicalEmail(mockDb, 'a.lice+free2@gmail.com');
  assert.equal(aliasHit?.id, 'u-1');

  const uniqueMiss = await findExistingUserByCanonicalEmail(mockDb, 'bob.trader@gmail.com');
  assert.equal(uniqueMiss, null);
});

test('verifyEmailDomainDeliverable enforces MX presence, disposable MX hosts, and resilient DNS fallback', async () => {
  clearEmailDomainCacheForTests();

  const valid = await verifyEmailDomainDeliverable('trader@gmail.com', {
    resolveMxFn: async () => [{ exchange: 'gmail-smtp-in.l.google.com', priority: 5 }],
  });
  assert.equal(valid.ok, true);

  const nullMx = await verifyEmailDomainDeliverable('user@deadnullmx.org', {
    resolveMxFn: async () => [{ exchange: '.', priority: 0 }],
  });
  assert.equal(nullMx.ok, false);

  const disposableMx = await verifyEmailDomainDeliverable('fresh@brandnewburner123.xyz', {
    resolveMxFn: async () => [{ exchange: 'mx1.mail.tm', priority: 10 }],
  });
  assert.equal(disposableMx.ok, false);
  assert.equal(isDisposableMxHost('sub.guerrillamail.com'), true);

  const missingDomain = await verifyEmailDomainDeliverable('user@nonexistent-domain-xyz.com', {
    resolveMxFn: async () => {
      const err = new Error('queryMx ENOTFOUND') as Error & { code?: string };
      err.code = 'ENOTFOUND';
      throw err;
    },
  });
  assert.equal(missingDomain.ok, false);

  const transientDnsError = await verifyEmailDomainDeliverable('user@gmail.com', {
    resolveMxFn: async () => {
      const err = new Error('DNS ETIMEDOUT') as Error & { code?: string };
      err.code = 'ETIMEDOUT';
      throw err;
    },
  });
  assert.equal(transientDnsError.ok, true);

  // Remote disposable API catches rotating domain & MX-host backend even if not in npm package
  const remoteBlocked = await verifyEmailDomainDeliverable('ops@brandnewrotating99.com', {
    resolveMxFn: async () => [{ exchange: 'mx1.hiddenburner-farm.org', priority: 10 }],
    checkRemoteFn: async (domain, mxHosts) => {
      assert.equal(domain, 'brandnewrotating99.com');
      assert.deepEqual(mxHosts, ['mx1.hiddenburner-farm.org']);
      return { disposable: true, checked: true };
    },
  });
  assert.equal(remoteBlocked.ok, false);

  const remoteAllowed = await verifyEmailDomainDeliverable('ops@zerodha.com', {
    resolveMxFn: async () => [{ exchange: 'aspmx.l.google.com', priority: 10 }],
    checkRemoteFn: async () => ({ disposable: false, checked: true }),
  });
  assert.equal(remoteAllowed.ok, true);
});

test('blocks automated multi-dot Gmail alias generators and supports BLOCKED_EMAIL_DOMAINS env', async (t) => {
  const prevBlocked = process.env.BLOCKED_EMAIL_DOMAINS;
  t.after(() => {
    if (prevBlocked === undefined) delete process.env.BLOCKED_EMAIL_DOMAINS;
    else process.env.BLOCKED_EMAIL_DOMAINS = prevBlocked;
  });

  assert.equal(isSuspiciousGmailAliasTrick('e.m.a.i.l.n.a.t.o.r@gmail.com'), true);
  assert.equal(isSuspiciousGmailAliasTrick('a.b.c.d.e@gmail.com'), true);
  assert.equal(isSuspiciousGmailAliasTrick('first.last@gmail.com'), false);
  assert.equal(isSuspiciousGmailAliasTrick('first.middle.last@gmail.com'), false);

  const botGmail = await verifyEmailDomainDeliverable('a.b.c.d.e@gmail.com', { skipDns: true });
  assert.equal(botGmail.ok, false);

  process.env.BLOCKED_EMAIL_DOMAINS = 'custom-new-temp.org';
  assert.equal(isDisposableEmail('user@custom-new-temp.org'), true);
});

test('signup verification OTP email templates escape HTML and include the 6-digit code', () => {
  const html = buildSignupVerificationOtpHtml({
    firstName: '<img src=x onerror=alert(1)>',
    code: '492817',
    expiryMinutes: 10,
    supportEmail: 'admin.riskrule@gmail.com',
    appUrl: 'https://www.riskrule.in',
  });
  const text = buildSignupVerificationOtpText({
    firstName: 'Akash',
    code: '492817',
    expiryMinutes: 10,
    supportEmail: 'admin.riskrule@gmail.com',
  });

  assert.equal(html.includes('<img src=x'), false);
  assert.ok(html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  assert.ok(html.includes('492817'));
  assert.ok(html.includes('admin.riskrule@gmail.com'));
  assert.ok(text.includes('492817'));
});

