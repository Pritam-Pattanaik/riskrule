import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import { emitCrmEvent, emitCrmSupportTicket } from '../../src/services/crmWebhook';

test('crmWebhook safely no-ops when CRM_BASE_URL or RISKRULE_WEBHOOK_SECRET is unset', async () => {
  const prevUrl = process.env.CRM_BASE_URL;
  const prevSecret = process.env.RISKRULE_WEBHOOK_SECRET;
  delete process.env.CRM_BASE_URL;
  delete process.env.RISKRULE_WEBHOOK_SECRET;
  try {
    const out = await emitCrmEvent({ event: 'user.registered', email: 'test@riskrule.in' });
    assert.equal(out.skipped, true);
    assert.equal(out.delivered, false);
  } finally {
    if (prevUrl !== undefined) process.env.CRM_BASE_URL = prevUrl;
    if (prevSecret !== undefined) process.env.RISKRULE_WEBHOOK_SECRET = prevSecret;
  }
});

test('crmWebhook sends valid HMAC-SHA256 signed requests to /webhooks/riskrule and /webhooks/support', async (t) => {
  const secret = 'test-shared-webhook-secret-32-chars-min';
  const received: Array<{ url: string; sig: string; eventId: string; raw: Buffer }> = [];

  const server = http.createServer(async (req, res) => {
    const chunks: Buffer[] = [];
    for await (const c of req) chunks.push(c as Buffer);
    received.push({
      url: req.url || '',
      sig: String(req.headers['x-riskrule-signature'] || ''),
      eventId: String(req.headers['x-riskrule-event-id'] || ''),
      raw: Buffer.concat(chunks),
    });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ ok: true, id: 'tkt-1', code: '#001' }));
  });

  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const addr = server.address() as { port: number };
  const prevUrl = process.env.CRM_BASE_URL;
  const prevSecret = process.env.RISKRULE_WEBHOOK_SECRET;
  process.env.CRM_BASE_URL = `http://127.0.0.1:${addr.port}`;
  process.env.RISKRULE_WEBHOOK_SECRET = secret;

  t.after(async () => {
    if (prevUrl !== undefined) process.env.CRM_BASE_URL = prevUrl;
    else delete process.env.CRM_BASE_URL;
    if (prevSecret !== undefined) process.env.RISKRULE_WEBHOOK_SECRET = prevSecret;
    else delete process.env.RISKRULE_WEBHOOK_SECRET;
    await new Promise<void>((r) => server.close(() => r()));
  });

  const res1 = await emitCrmEvent({ event: 'payment.captured', userId: 'u-1', amountInr: 999 }, 'evt-pay-1');
  assert.equal(res1.delivered, true);

  const res2 = await emitCrmSupportTicket({ subject: 'Need help', description: 'Sync stopped working' }, 'evt-sup-1');
  assert.equal(res2.delivered, true);
  assert.equal(res2.body?.code, '#001');

  assert.equal(received.length, 2);
  assert.equal(received[0].url, '/webhooks/riskrule');
  assert.equal(received[1].url, '/webhooks/support');

  for (const item of received) {
    const expected = 'sha256=' + crypto.createHmac('sha256', secret).update(item.raw).digest('hex');
    assert.equal(item.sig, expected);
  }
});
