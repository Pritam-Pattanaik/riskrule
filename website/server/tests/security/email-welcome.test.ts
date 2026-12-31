import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWelcomeEmailHtml,
  buildWelcomeEmailText,
  getSupportEmail,
  isDeliverableRecipientEmail,
  resolvePublicAppUrl,
  sendWelcomeEmail,
} from '../../src/services/emailService';

test('isDeliverableRecipientEmail permits real emails and skips synthetic/test addresses', () => {
  assert.equal(isDeliverableRecipientEmail('trader@gmail.com'), true);
  assert.equal(isDeliverableRecipientEmail('founder@riskrule.in'), true);
  assert.equal(isDeliverableRecipientEmail('student@students.riskrule.local', { isSyntheticEmail: true }), false);
  assert.equal(isDeliverableRecipientEmail('qa@example.com'), false);
  assert.equal(isDeliverableRecipientEmail('qa@foo.test'), false);
  assert.equal(isDeliverableRecipientEmail('not-an-email'), false);
});

test('resolvePublicAppUrl protects email links and assets from localhost URLs', () => {
  assert.equal(resolvePublicAppUrl('http://localhost:5173'), 'https://www.riskrule.in');
  assert.equal(resolvePublicAppUrl('https://www.riskrule.in/pricing'), 'https://www.riskrule.in');
  assert.equal(resolvePublicAppUrl('javascript:alert(1)'), 'https://www.riskrule.in');
});

test('buildWelcomeEmailHtml includes RiskRule logo, brand signature, support contact, and escapes HTML', () => {
  const html = buildWelcomeEmailHtml({
    firstName: '<script>alert(1)</script>Pritam',
    email: 'trader@gmail.com',
    appUrl: 'https://www.riskrule.in',
    supportEmail: 'admin.riskrule@gmail.com',
  });

  assert.match(html, /https:\/\/www\.riskrule\.in\/icon-192x192\.png/);
  assert.match(html, /Risk<span[^>]*>Rule<\/span>/);
  assert.match(html, /Team RiskRule/);
  assert.match(html, /admin\.riskrule@gmail\.com/);
  assert.match(html, /https:\/\/www\.riskrule\.in\/app/);
  assert.doesNotMatch(html, /<script>/i);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;Pritam/);
});

test('buildWelcomeEmailText & HTML support organization signups cleanly', () => {
  const org = { name: 'Alpha Trading Desk', orgCode: 'ALPHA01' };
  const html = buildWelcomeEmailHtml({
    firstName: 'Aarav',
    email: 'owner@alphadesk.in',
    appUrl: 'https://www.riskrule.in',
    supportEmail: 'admin.riskrule@gmail.com',
    organization: org,
  });
  const text = buildWelcomeEmailText({
    firstName: 'Aarav',
    email: 'owner@alphadesk.in',
    appUrl: 'https://www.riskrule.in',
    supportEmail: 'admin.riskrule@gmail.com',
    organization: org,
  });

  assert.match(html, /Academy Trial Active/);
  assert.match(html, /Alpha Trading Desk/);
  assert.match(html, /ALPHA01/);
  assert.match(html, /https:\/\/www\.riskrule\.in\/app\/org/);
  assert.match(text, /ALPHA01/);
  assert.match(text, /Team RiskRule/);
});

test('sendWelcomeEmail skips non-deliverable and synthetic recipients safely', async () => {
  const sentSynthetic = await sendWelcomeEmail({
    to: 'student@students.riskrule.local',
    name: 'Student',
    isSyntheticEmail: true,
  });
  const sentTestDomain = await sendWelcomeEmail({
    to: 'test@example.com',
    name: 'Test User',
    isSyntheticEmail: false,
  });

  assert.equal(sentSynthetic, false);
  assert.equal(sentTestDomain, false);
  assert.ok(getSupportEmail().includes('@'));
});

