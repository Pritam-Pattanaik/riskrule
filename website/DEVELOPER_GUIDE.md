# Developer Guide — `RiskRule_company` & `CRM_RISKRULE` Connection

Welcome to `RiskRule_company` (the trader-facing SaaS on `riskrule.in`). This document explains how this repository connects to the separate internal company CRM repository (`CRM_RISKRULE`) so every developer understands the boundaries and integration points.

---

## 1. Architecture Overview (Isolated Apps & Databases)

`RiskRule_company` serves traders and organizations (`http://localhost:3000`).  
`CRM_RISKRULE` serves internal RiskRule employees, HR, Managers, and the Owner (`http://127.0.0.1:4317`).

```text
RiskRule_company (:3000)                               CRM_RISKRULE (:4317)
Neon DB: public schema (37 Prisma tables)              Neon DB: riskrule_crm schema (57 tables)
─────────────────────────────────────────              ───────────────────────────────────────
auth.ts / brokers.ts / billing.ts / payment.ts
routes/support.ts (POST /api/support)
  └─ services/crmWebhook.ts
       POST $CRM_BASE_URL/webhooks/riskrule ──HMAC──▶  riskrule-webhook.mjs (leads/events)
       POST $CRM_BASE_URL/webhooks/support  ──HMAC──▶  tickets.mjs (support tickets)

/api/admin/*                                ◀──REST──  riskrule-bridge.mjs (plans & replies)

public.* (SELECT only via role crm_core_ro) ◀──SQL───  company-sync.mjs (snapshots/billing sync)
```

### Mandatory Rules for Developers
1. **Keep Databases Strictly Separate:** All Prisma models in `RiskRule_company` live in the `public` schema of this project's Neon database. **Never** create `riskrule_crm` tables or store internal CRM staff/HR/ticket data in this database.
2. **Preserve `crm_core_ro` Read-Only Access:** CRM reads 9 `public` tables (`users`, `payments`, `org_payments`, `organizations`, `organization_members`, `broker_connections`, `notifications`, `affiliate_payouts`, `trades`) using PostgreSQL role `crm_core_ro` (`SELECT` only). If you rename or remove columns on those tables in a Prisma migration, notify CRM maintainers (`company-sync.mjs`).
3. **Keep Secrets & AI Keys Separate:** Never reuse `CRM_RISKRULE`'s `DATABASE_URL`, session secrets, `GROQ_API_KEY`, or `GEMINI_API_KEY` here. Only `CRM_BASE_URL` and `RISKRULE_WEBHOOK_SECRET` connect the two apps.
4. **SSL Mode:** Keep `sslmode=verify-full` on Neon `DATABASE_URL` in `.env` and `server/.env`.

---

## 2. CRM Integration Files in This Repo

- **[server/src/services/crmWebhook.ts](server/src/services/crmWebhook.ts)**
  - `emitCrmEvent(payload, eventId?)` → sends `POST ${CRM_BASE_URL}/webhooks/riskrule`
  - `emitCrmSupportTicket(payload, eventId?)` → sends `POST ${CRM_BASE_URL}/webhooks/support`
  - Signs JSON bodies with `X-RiskRule-Signature: sha256=<hmac>` and `X-RiskRule-Event-Id` using `RISKRULE_WEBHOOK_SECRET` (4s timeout; fails open with warning log for background events so user flows never crash if CRM is offline).
- **[server/src/routes/support.ts](server/src/routes/support.ts)**
  - Mounted at `/api/support` in [server/src/index.ts](server/src/index.ts).
  - Rate-limited authenticated endpoint (`POST /api/support`) validating subject, category, priority, broker, and description with Zod, then forwarding the ticket directly to CRM via `emitCrmSupportTicket`.
- **Webhook Emitters Wired Into App Flows:**
  - [server/src/routes/auth.ts](server/src/routes/auth.ts) — emits signup/registration events (with user `role`; CRM ignores non-`USER` admin accounts for sales pipelines).
  - [server/src/routes/brokers.ts](server/src/routes/brokers.ts) — emits `broker.connected`, `broker.disconnected`, and `broker.sync_failed`.
  - [server/src/services/billing.ts](server/src/services/billing.ts) & [server/src/routes/payment.ts](server/src/routes/payment.ts) — emit payment, subscription, and org billing lifecycle events.
- **[server/tests/security/crm-webhook.test.ts](server/tests/security/crm-webhook.test.ts)** — automated tests for webhook signature and routing behavior.

---

## 3. Environment Variables for CRM Connection

Add these in `server/.env` (and deployment env):

```env
CRM_BASE_URL=http://127.0.0.1:4317
RISKRULE_WEBHOOK_SECRET=<must match RISKRULE_WEBHOOK_SECRET in CRM_RISKRULE/.env>
```

> Local note: HTTP for `CRM_BASE_URL` is only allowed for `localhost` / `127.0.0.1` / `::1`. Production deployments must use `https://`.

---

## 4. Verification Commands

```bash
cd server
npx tsc --noEmit
npm test
```
