import crypto from 'crypto';
import { logger } from '../lib/logger';

function resolveCrmBaseUrl(): string {
  const raw = String(process.env.CRM_BASE_URL || process.env.CRM_WEBHOOK_URL || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(raw);
    const isLocal = ['127.0.0.1', 'localhost', '::1'].includes(parsed.hostname);
    if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocal)) {
      return '';
    }
    return parsed.origin + parsed.pathname.replace(/\/$/, '').replace(/\/webhooks\/(riskrule|support)$/, '');
  } catch {
    return '';
  }
}

async function postSignedCrmWebhook(
  path: '/webhooks/riskrule' | '/webhooks/support' | '/webhooks/support/list' | '/webhooks/support/reply' | '/webhooks/support/csat',
  payload: Record<string, unknown>,
  eventId?: string,
): Promise<{ delivered: boolean; status?: number; body?: Record<string, unknown>; skipped?: boolean }> {
  const baseUrl = resolveCrmBaseUrl();
  const secret = String(process.env.RISKRULE_WEBHOOK_SECRET || '').trim();
  if (!baseUrl || !secret) {
    return { delivered: false, skipped: true };
  }

  const rawBody = Buffer.from(JSON.stringify(payload), 'utf8');
  const signature = 'sha256=' + crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const id = eventId || crypto.randomUUID();

  try {
    const timeoutMs = Number(process.env.CRM_WEBHOOK_TIMEOUT_MS) || 6000;
    const res = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-RiskRule-Signature': signature,
        'X-RiskRule-Event-Id': id,
      },
      body: rawBody,
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'error',
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      logger.warn(`[CRM Webhook] ${path} returned HTTP ${res.status}`, { eventId: id });
      return { delivered: false, status: res.status, body: data };
    }
    return { delivered: true, status: res.status, body: data };
  } catch (err: any) {
    logger.warn(`[CRM Webhook] ${path} failed`, { eventId: id, error: err?.message });
    return { delivered: false };
  }
}

export function emitCrmEvent(payload: Record<string, unknown>, eventId?: string) {
  return postSignedCrmWebhook('/webhooks/riskrule', payload, eventId);
}

export function emitCrmSupportTicket(payload: Record<string, unknown>, eventId?: string) {
  return postSignedCrmWebhook('/webhooks/support', payload, eventId);
}

export function fetchCrmCustomerTickets(riskruleUserId: string) {
  return postSignedCrmWebhook('/webhooks/support/list', { riskruleUserId });
}

export function replyCrmSupportTicket(payload: { riskruleUserId: string; ticketId: string; body: string }) {
  return postSignedCrmWebhook('/webhooks/support/reply', payload);
}

export function submitCrmSupportCsat(payload: {
  riskruleUserId: string;
  ticketId: string;
  rating: number;
  comment?: string;
}) {
  return postSignedCrmWebhook('/webhooks/support/csat', payload);
}
