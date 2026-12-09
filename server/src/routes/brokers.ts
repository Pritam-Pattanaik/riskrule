import { Router, Response } from 'express';
import { prisma } from '../db';
import { authenticate, AuthRequest } from '../middleware/auth';
import { brokerRateLimiter } from '../middleware/rateLimiters';
import { brokerAdapterRegistry } from '../lib/brokers/BrokerAdapterRegistry';
import { lockService } from '../services/lockService';
import { createNotification } from '../services/notificationService';
import { flowDataWorker } from '../flow/workers/FlowDataWorker';
import { decryptSecret, protectBrokerField } from '../lib/crypto';
import { resolveEffectiveRulesForUser } from '../services/orgRuleService';
import { logger } from '../lib/logger';
import { ContextService } from '../lib/ai/ContextService';
import { CoachMemoryWriter } from '../services/CoachMemoryWriter';
import { emitCrmEvent } from '../services/crmWebhook';

const router = Router();

function safeCreateNotification(input: Parameters<typeof createNotification>[0]): Promise<void> {
  return createNotification(input).then(() => undefined).catch((err: any) => {
    logger.warn('[Brokers] Non-fatal notification error', { message: err?.message });
  });
}

function isMissingEncryptionKeyError(err: any): boolean {
  return typeof err?.message === 'string' && err.message.includes('BROKER_ENCRYPTION_KEY');
}

function isInvalidEncryptedCredentialError(err: any): boolean {
  const msg = typeof err?.message === 'string' ? err.message : '';
  return (
    msg.includes('Malformed encrypted credential') ||
    msg.includes('unable to authenticate data') ||
    msg.includes('Invalid authentication tag')
  );
}

const SAFE_BROKER_SELECT = {
  id: true,
  broker: true,
  accountAlias: true,
  clientId: true,
  isActive: true,
  lastSyncedAt: true,
  createdAt: true,
} as const;

const LEGACY_BROKER_SELECT = {
  id: true,
  broker: true,
  clientId: true,
  isActive: true,
  lastSyncedAt: true,
  createdAt: true,
} as const;

// ─── GET /api/brokers ─────────────────────────────────────────────────────────
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    let brokers;
    try {
      brokers = await prisma.brokerConnection.findMany({
        where: { userId: req.userId! },
        select: SAFE_BROKER_SELECT,
      });
    } catch (err: any) {
      if (err?.code === 'P2022') {
        logger.warn('[Brokers] Falling back to legacy select (missing column)', { message: err?.message });
        const legacy = await prisma.brokerConnection.findMany({
          where: { userId: req.userId! },
          select: LEGACY_BROKER_SELECT,
        });
        brokers = legacy.map((b) => ({ ...b, accountAlias: null }));
      } else {
        throw err;
      }
    }
    res.json(brokers);
  } catch (err: any) {
    logger.error('[Brokers] Failed to fetch brokers', { code: err?.code, message: err?.message });
    res.status(500).json({ error: 'Failed to fetch brokers' });
  }
});

// ─── POST /api/brokers ────────────────────────────────────────────────────────
// For Angel One:
//   - Accepts: broker, apiKey, clientId, mpin, totpSecret (Base32)
//   - Immediately authenticates: auto-generates TOTP from secret → loginByPassword
//   - Stores: apiKey, clientId, accessToken, refreshToken, metadata {mpin, totpSecret}
//   - Daily re-auth is FULLY AUTOMATIC — no user action needed
//
// For other brokers: standard flow (apiKey + optional metadata)
router.post('/', authenticate, brokerRateLimiter, async (req: AuthRequest, res: Response): Promise<any> => {
  try {
    const { broker: rawBroker, apiKey, apiSecret, clientId, mpin, totpSecret, metadata, accountAlias } = req.body;
    const broker = typeof rawBroker === 'string' ? rawBroker.trim().toLowerCase() : '';

    if (!broker || !apiKey) {
      return res.status(400).json({ error: 'Broker and API Key are required' });
    }

    let accessToken: string | undefined;
    let refreshToken: string | undefined;
    let resolvedMetadata: string | undefined;

    // ── Angel One: Auto-auth on connect ───────────────────────────────────
    if (broker === 'angelone') {
      if (!clientId)    return res.status(400).json({ error: 'Client Code is required for Angel One.' });
      if (!mpin)        return res.status(400).json({ error: 'MPIN is required for Angel One.' });
      if (!totpSecret)  return res.status(400).json({ error: 'TOTP Secret (Base32) is required for Angel One.' });

      try {
        const { loginAngelOne } = await import('../lib/brokers/angelone');
        // loginAngelOne auto-generates TOTP from the Base32 secret internally
        const tokens = await loginAngelOne(clientId, mpin, totpSecret, apiKey);
        accessToken  = tokens.jwtToken;
        refreshToken = tokens.refreshToken;
        logger.info(`[AngelOne] Connected successfully for ${String(clientId).slice(0, 3)}***`);
      } catch (authErr: any) {
        logger.warn(`[AngelOne] Connection failed`, { message: authErr?.message });
        return res.status(400).json({ error: authErr.message });
      }

      // Persist mpin + totpSecret for automatic daily re-auth
      resolvedMetadata = JSON.stringify({ mpin, totpSecret });
    } else {
      resolvedMetadata = metadata || null;
    }

    // ── Upsert broker connection ───────────────────────────────────────────
    const existing = await prisma.brokerConnection.findFirst({
      where: { userId: req.userId!, broker },
      select: { id: true },
    });

    const dbData = {
      accountAlias:  accountAlias  || null,
      apiKey:       protectBrokerField(apiKey),
      apiSecret:    protectBrokerField(apiSecret),
      clientId:     clientId  || null,
      metadata:     protectBrokerField(resolvedMetadata),
      accessToken:  protectBrokerField(accessToken),
      refreshToken: protectBrokerField(refreshToken),
      isActive:     true,
    };

    if (existing) {
      let updated;
      try {
        updated = await prisma.brokerConnection.update({
          where: { id: existing.id },
          data: dbData,
          select: SAFE_BROKER_SELECT,
        });
      } catch (err: any) {
        if (err?.code === 'P2022') {
          const { accountAlias: _ignored, ...legacyData } = dbData;
          const legacyUpdated = await prisma.brokerConnection.update({
            where: { id: existing.id },
            data: legacyData,
            select: LEGACY_BROKER_SELECT,
          });
          updated = { ...legacyUpdated, accountAlias: null };
        } else {
          throw err;
        }
      }
      if (broker === 'dhan') {
        flowDataWorker.reloadProvider().catch(err => logger.warn('[Brokers] Flow provider reload error', { message: err?.message }));
      }
      void emitCrmEvent({ event: 'broker.connected', userId: req.userId, broker, connectedAt: new Date().toISOString() });
      return res.json(updated);
    } else {
      let inserted;
      try {
        inserted = await prisma.brokerConnection.create({
          data: { userId: req.userId!, broker, ...dbData },
          select: SAFE_BROKER_SELECT,
        });
      } catch (err: any) {
        if (err?.code === 'P2022') {
          const { accountAlias: _ignored, ...legacyData } = dbData;
          const legacyInserted = await prisma.brokerConnection.create({
            data: { userId: req.userId!, broker, ...legacyData },
            select: LEGACY_BROKER_SELECT,
          });
          inserted = { ...legacyInserted, accountAlias: null };
        } else {
          throw err;
        }
      }
      if (broker === 'dhan') {
        flowDataWorker.reloadProvider().catch(err => logger.warn('[Brokers] Flow provider reload error', { message: err?.message }));
      }
      void emitCrmEvent({ event: 'broker.connected', userId: req.userId, broker, connectedAt: new Date().toISOString() });
      return res.status(201).json(inserted);
    }
  } catch (err: any) {
    logger.error('[Brokers] Save error', { code: err?.code, message: err?.message });
    if (isMissingEncryptionKeyError(err)) {
      return res.status(503).json({ error: 'Broker credential encryption is not configured on the server.' });
    }
    res.status(500).json({ error: 'Failed to save broker configuration' });
  }
});

// ─── DELETE /api/brokers/:broker ──────────────────────────────────────────────
// :broker is the broker NAME ('angelone', 'dhan', etc.), never the UUID
router.delete('/:broker', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const broker = String(req.params.broker).trim().toLowerCase();
    await prisma.brokerConnection.deleteMany({
      where: { userId: req.userId!, broker },
    });
    if (broker === 'dhan') {
      flowDataWorker.reloadProvider().catch(err => logger.warn('[Brokers] Flow provider reload error', { message: err?.message }));
    }
    void emitCrmEvent({ event: 'broker.disconnected', userId: req.userId, broker });
    res.json({ success: true });
  } catch (err: any) {
    logger.error('[Brokers] Delete error', { code: err?.code, message: err?.message });
    res.status(500).json({ error: 'Failed to delete broker configuration' });
  }
});

// ─── PATCH /api/brokers/:broker/token ────────────────────────────────────────
// For non-Angel-One brokers: manual token update
router.patch('/:broker/token', authenticate, async (req: AuthRequest, res: Response): Promise<any> => {
  try {
    const broker = String(req.params.broker).trim().toLowerCase();
    const { apiKey } = req.body;
    if (!apiKey) return res.status(400).json({ error: 'New token (apiKey) is required' });

    const conn = await prisma.brokerConnection.findFirst({
      where: { userId: req.userId!, broker },
      select: { id: true },
    });
    if (!conn) return res.status(404).json({ error: 'Broker connection not found' });

    await prisma.brokerConnection.update({
      where: { id: conn.id },
      data: { apiKey: protectBrokerField(apiKey), isActive: true },
    });
    if (broker === 'dhan') {
      flowDataWorker.reloadProvider().catch(err => logger.warn('[Brokers] Flow provider reload error', { message: err?.message }));
    }
    void emitCrmEvent({ event: 'broker.disconnected', userId: req.userId, broker });
    res.json({ success: true });
  } catch (err: any) {
    logger.error('[Brokers] Token update error', { code: err?.code, message: err?.message });
    if (isMissingEncryptionKeyError(err)) {
      return res.status(503).json({ error: 'Broker credential encryption is not configured on the server.' });
    }
    res.status(500).json({ error: 'Failed to update token' });
  }
});

// ─── POST /api/brokers/sync/:broker ──────────────────────────────────────────
// :broker is always the broker providerId (e.g. 'dhan', 'angelone', 'delta_exchange').
// The route itself has ZERO knowledge of any specific broker.
// All broker-specific logic lives in server/src/lib/brokers/BrokerAdapterRegistry.ts
router.post('/sync/:broker', authenticate, brokerRateLimiter, async (req: AuthRequest, res: Response): Promise<any> => {
  const broker  = String(req.params.broker).trim().toLowerCase();
  const lockKey = `${req.userId!}:${broker}`;

  const acquired = await lockService.acquireSyncLock(lockKey);
  if (!acquired) {
    return res.json({ success: true, count: 0, alreadySyncing: true });
  }

  try {
    const forceFullSync = req.query.full === 'true';

    // ── Resolve Adapter ───────────────────────────────────────────────────
    const adapter = brokerAdapterRegistry.getAdapter(broker);
    if (!adapter) {
      return res.status(400).json({ error: `Sync not yet implemented for '${broker}'. Supported: ${brokerAdapterRegistry.getSupportedProviders().join(', ')}` });
    }

    const conn = await prisma.brokerConnection.findFirst({
      where: { userId: req.userId!, broker },
    });
    if (!conn) return res.status(404).json({ error: 'Broker connection not found' });
    if (!conn.apiKey) return res.status(400).json({ error: 'API Key missing for broker' });

    // ── Load effective trading rules (clamped by BatchRuleTemplate when in org) ─
    const { effective, personal } = await resolveEffectiveRulesForUser(req.userId!, req.orgId);
    const hasRules = Boolean(
      personal ||
      effective.maxTradesPerDay !== null ||
      effective.maxDailyLoss !== null ||
      effective.maxLossPerTrade !== null ||
      effective.windowStart ||
      effective.windowEnd ||
      effective.allowedInstruments.length > 0 ||
      effective.allowedMarkets.length > 0,
    );
    const personalRules = hasRules
      ? {
          windowStart: effective.windowStart,
          windowEnd: effective.windowEnd,
          maxTradesPerDay: effective.maxTradesPerDay,
          maxDailyLoss: effective.maxDailyLoss,
          maxLossPerTrade: effective.maxLossPerTrade,
          allowedInstruments: effective.allowedInstruments,
          allowedMarkets: effective.allowedMarkets,
        }
      : null;

    // ── Dispatch to adapter (decrypt credentials in memory only) ──────────
    const syncResult = await adapter.sync({
      conn: {
        id:           conn.id,
        broker:       conn.broker,
        clientId:     conn.clientId,
        apiKey:       decryptSecret(conn.apiKey),
        apiSecret:    decryptSecret(conn.apiSecret),
        accessToken:  decryptSecret(conn.accessToken),
        refreshToken: decryptSecret(conn.refreshToken),
        metadata:     decryptSecret(conn.metadata),
        lastSyncedAt: conn.lastSyncedAt,
      },
      userId:        req.userId!,
      forceFullSync,
      personalRules,
    });

    // If the adapter requires reauth (expired token it cannot auto-refresh), surface it.
    if (syncResult.needsReauth) {
      return res.status(401).json({ error: 'Session expired. Please update your access token in Settings.', needsReauth: true });
    }

    const { tradesToInsert, tradesToUpdate, updatedTokens } = syncResult;
    if (tradesToInsert.some((trade) => !trade.brokerOrderKey)) {
      return res.status(502).json({ error: 'The broker returned trades without stable identifiers. No trades were changed.' });
    }

    // Preserve row IDs, notes and linked records. A broker response only changes rows it identifies.
    await prisma.$transaction(async (tx) => {
      if (tradesToInsert.length > 0) {
        const batchSize = 25;
        for (let i = 0; i < tradesToInsert.length; i += batchSize) {
          const batch = tradesToInsert.slice(i, i + batchSize);
          await Promise.all(batch.map(t => {
            const { dbId, _ruleViolations, brokerOrderKey, ...rest } = t;
            const data = { ...rest, disciplineScore: rest.disciplineScore ?? null };

            // Pre-serialize JSON fields: Prisma $executeRaw passes JS arrays as
            // PostgreSQL array literals {a,b} which ::jsonb rejects (22P02).
            // JSON.stringify → plain string → ::jsonb cast works correctly.
            const reasonsJson  = data.disciplineReasons  != null ? JSON.stringify(data.disciplineReasons)  : null;
            const signalsJson  = data.disciplineSignals  != null ? JSON.stringify(data.disciplineSignals)  : null;

            return tx.$executeRaw`
              INSERT INTO trades (
                id, user_id, organization_id, broker, broker_trade_id, broker_order_key,
                date, exit_time, is_carry_forward, symbol, market, instrument_type,
                direction, entry_price, exit_price, quantity, pnl, charges, net_pnl,
                status, source, created_at, updated_at,
                discipline_score, discipline_raw_score, confidence,
                trading_style, is_manual_override, discipline_version,
                discipline_reasons, discipline_signals, computed_at, manual_score,
                tags, mistakes
              ) VALUES (
                gen_random_uuid(), ${req.userId!}::uuid, ${req.orgId ?? null}::uuid, ${broker},
                ${data.brokerTradeId ?? null}, ${brokerOrderKey},
                ${data.date}, ${data.exitTime ?? null}, ${data.isCarryForward ?? false},
                ${data.symbol}, ${data.market}, ${data.instrumentType},
                ${data.direction ?? null},
                ${data.entryPrice ?? null}::numeric, ${data.exitPrice ?? null}::numeric,
                ${data.quantity ?? null}::numeric, ${data.pnl ?? null}::numeric,
                ${data.charges ?? null}::numeric, ${data.netPnl ?? null}::numeric,
                ${data.status ?? 'OPEN'}, 'broker_sync', NOW(), NOW(),
                ${data.disciplineScore ?? null}, ${data.disciplineRawScore ?? null},
                ${data.confidence ?? null}, ${data.tradingStyle ?? null},
                ${data.isManualOverride ?? false}, ${data.disciplineVersion ?? 1},
                ${reasonsJson}::jsonb,
                ${signalsJson}::jsonb,
                ${data.computedAt ?? null}, ${data.manualScore ?? null},
                ARRAY[]::text[], ARRAY[]::text[]
              )
              ON CONFLICT (user_id, broker, broker_order_key) WHERE broker_order_key IS NOT NULL
              DO UPDATE SET
                entry_price         = EXCLUDED.entry_price,
                exit_price          = EXCLUDED.exit_price,
                exit_time           = EXCLUDED.exit_time,
                is_carry_forward    = EXCLUDED.is_carry_forward,
                quantity            = EXCLUDED.quantity,
                pnl                 = EXCLUDED.pnl,
                charges             = EXCLUDED.charges,
                net_pnl             = EXCLUDED.net_pnl,
                status              = EXCLUDED.status,
                discipline_score    = CASE WHEN trades.is_manual_override THEN trades.discipline_score ELSE EXCLUDED.discipline_score END,
                discipline_reasons  = EXCLUDED.discipline_reasons,
                discipline_signals  = EXCLUDED.discipline_signals,
                computed_at         = EXCLUDED.computed_at,
                updated_at          = NOW()
              WHERE trades.source = 'broker_sync'
                AND trades.organization_id IS NOT DISTINCT FROM EXCLUDED.organization_id
            `;
          }));
        }
      }

      for (const t of tradesToUpdate) {
        if (!t.dbId) continue;
        const { dbId, ...rest } = t;
        await tx.trade.updateMany({
          where: { id: dbId, userId: req.userId!, organizationId: req.orgId ?? null, broker, source: 'broker_sync' },
          data: {
            exitPrice: rest.exitPrice,
            quantity:  rest.quantity,
            pnl:       rest.pnl,
            charges:   rest.charges,
            netPnl:    rest.netPnl,
            status:    rest.status,
            updatedAt: new Date()
          },
        });
      }

      await tx.brokerConnection.update({
        where: { id: conn.id },
        data: {
          lastSyncedAt: new Date(),
          isActive: true,
          ...(updatedTokens?.accessToken ? { accessToken: protectBrokerField(updatedTokens.accessToken) } : {}),
          ...(updatedTokens?.refreshToken ? { refreshToken: protectBrokerField(updatedTokens.refreshToken) } : {}),
        },
      });
    }, { maxWait: 15000, timeout: 60000 });

    // ── Invalidate Caches & Update Coach Memory ────────────────────────────
    ContextService.invalidateUserCache(req.userId!).catch(() => {});
    CoachMemoryWriter.sync(req.userId!).catch(() => {});

    // Rule violation notifications
    for (const t of tradesToInsert) {
      if (t._ruleViolations?.length > 0) {
        for (const v of t._ruleViolations) {
          await safeCreateNotification({
            userId: req.userId!, title: 'Risk Limit Exceeded',
            description: `${t.symbol}: ${v}`, category: 'Risk', priority: 'Critical',
            actionLabel: 'Review Rules', actionUrl: '/app/settings',
          });
        }
      }
    }

    const total = tradesToInsert.length + tradesToUpdate.length;
    await safeCreateNotification({
      userId: req.userId!,
      title:  'Trade Sync Completed',
      description: `Synced ${total} trade${total !== 1 ? 's' : ''} from ${broker.toUpperCase()}.`,
      category: 'Trading', priority: 'Success',
      actionLabel: 'View trades', actionUrl: '/app/trades',
    });

    res.json({ success: true, count: total });
  } catch (err: any) {
    logger.error('[Sync] Unhandled error', { broker, code: err?.code, message: err?.message });
    await safeCreateNotification({
      userId: req.userId!,
      title:  'Trade Sync Failed',
      description: `Failed to sync from ${broker.toUpperCase()}: ${err.message}`,
      category: 'Trading', priority: 'Critical', actionLabel: 'Retry Sync',
    });
    void emitCrmEvent({
      event: 'broker.sync_failed',
      userId: req.userId,
      broker,
      reason: String(err?.message || 'Broker synchronization failed.'),
    });
    if (isMissingEncryptionKeyError(err)) {
      return res.status(503).json({ error: 'Broker credential encryption is not configured on the server.' });
    }
    if (isInvalidEncryptedCredentialError(err)) {
      return res.status(400).json({ error: 'Stored broker credentials could not be read. Please reconnect this broker.' });
    }
    res.status(500).json({ error: err.message || 'Failed to sync trades' });
  } finally {
    await lockService.releaseSyncLock(lockKey);
  }
});

export default router;
