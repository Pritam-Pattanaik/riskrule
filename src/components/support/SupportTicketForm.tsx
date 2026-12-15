import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  LifeBuoy,
  Send,
  Ticket,
  Trash2,
} from 'lucide-react';
import { api } from '../../lib/api';
import { cn } from '../../lib/cn';
import { notify } from '../../lib/notify';
import { getBrokerProvider } from '../../lib/brokers/brokerRegistry';
import { useAuthStore } from '../../stores/authStore';
import { useBrokerStore } from '../../stores/brokerStore';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import {
  saveSupportReceipt,
  SUPPORT_CATEGORIES,
  SUPPORT_PRIORITIES,
  type SupportCategory,
  type SupportPriority,
  type SupportReceipt,
} from '../../lib/supportReceipts';

interface SupportApiResponse {
  ok: boolean;
  ticketId: string | null;
  code: string | null;
  category?: SupportCategory;
  priority?: SupportPriority;
  createdAt?: string;
}

const BROKER_CATEGORIES = new Set<SupportCategory>([
  'Broker Synchronization',
  'Order & Trade Import',
]);

const PRIORITY_STYLES: Record<SupportPriority, string> = {
  Low: 'border-border text-secondary hover:border-border-hover',
  Medium: 'border-accent/30 text-accent bg-accent/10',
  High: 'border-amber-500/40 text-amber-500 bg-amber-500/10',
  Urgent: 'border-danger/40 text-danger bg-danger/10',
};

interface SupportTicketFormProps {
  onSuccess?: (receipt: SupportReceipt) => void;
  defaultCategory?: SupportCategory;
}

/**
 * Authenticated in-app customer support form wired directly to POST /api/support -> CRM_RISKRULE.
 */
export function SupportTicketForm({
  onSuccess,
  defaultCategory = 'General Support',
}: SupportTicketFormProps) {
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const connections = useBrokerStore((s) => s.connections);
  const fetchConnections = useBrokerStore((s) => s.fetchConnections);

  const [category, setCategory] = useState<SupportCategory>(defaultCategory);
  const [priority, setPriority] = useState<SupportPriority>('Medium');
  const [broker, setBroker] = useState('');
  const [customBroker, setCustomBroker] = useState('');
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastReceipt, setLastReceipt] = useState<SupportReceipt | null>(null);

  const showBrokerField = BROKER_CATEGORIES.has(category);

  useEffect(() => {
    if (showBrokerField && connections.length === 0) {
      void fetchConnections();
    }
  }, [showBrokerField, connections.length, fetchConnections]);

  const resolvedBroker = showBrokerField
    ? (broker === '__other__' ? customBroker.trim() : broker.trim())
    : '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const trimmedSubject = subject.trim();
    const trimmedDescription = description.trim();

    if (trimmedSubject.length < 3) {
      setError('Please enter a subject of at least 3 characters.');
      return;
    }
    if (trimmedDescription.length < 10) {
      setError('Please describe your issue in at least 10 characters so our team can investigate.');
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        subject: trimmedSubject,
        category,
        priority,
        ...(resolvedBroker ? { broker: resolvedBroker } : {}),
        description: trimmedDescription,
      };

      const res = await api.post<SupportApiResponse>('/support', payload);
      const receipt: SupportReceipt = {
        id: res.ticketId || `${Date.now()}`,
        ticketId: res.ticketId ?? null,
        code: res.code ?? null,
        subject: trimmedSubject,
        category: res.category || category,
        priority: res.priority || priority,
        ...(resolvedBroker ? { broker: resolvedBroker } : {}),
        createdAt: res.createdAt || new Date().toISOString(),
      };

      saveSupportReceipt(user?.id, receipt);
      setLastReceipt(receipt);
      setSubject('');
      setDescription('');
      setBroker('');
      setCustomBroker('');
      notify.success(
        receipt.code
          ? `Support ticket ${receipt.code} submitted to RiskRule Support Desk.`
          : 'Support ticket submitted to RiskRule Support Desk.',
      );
      onSuccess?.(receipt);
    } catch (err: any) {
      const message = err?.message || 'Unable to submit your support ticket right now. Please try again.';
      setError(message);
      notify.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  if (lastReceipt) {
    return (
      <div className="rounded-2xl border border-success/30 bg-success/5 p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-success/15 text-success flex items-center justify-center shrink-0">
            <CheckCircle2 size={20} aria-hidden="true" />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display font-bold text-base text-primary">
                Ticket Sent to Support Desk
              </h3>
              {lastReceipt.code && (
                <span className="px-2.5 py-0.5 rounded-md bg-success/15 border border-success/30 font-mono text-xs font-bold text-success">
                  {lastReceipt.code}
                </span>
              )}
            </div>
            <p className="text-xs text-secondary leading-relaxed">
              We logged <strong className="text-primary">{lastReceipt.subject}</strong> under{' '}
              <strong className="text-primary">{lastReceipt.category}</strong> ({lastReceipt.priority} priority).
              {profile?.email && !profile.email.endsWith('.riskrule.local') && (
                <> Updates will be sent to <span className="font-mono text-primary">{profile.email}</span>.</>
              )}
            </p>
            {lastReceipt.ticketId && (
              <p className="text-[11px] font-mono text-tertiary">
                Reference ID: {lastReceipt.ticketId}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-success/20">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setLastReceipt(null)}
          >
            Raise another ticket
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-danger/35 bg-danger/10 px-4 py-3 text-xs text-danger"
        >
          <AlertCircle size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
          <span className="leading-relaxed">{error}</span>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="support-category" className="text-[13px] font-semibold leading-none text-primary">
            Category
          </label>
          <select
            id="support-category"
            value={category}
            onChange={(e) => setCategory(e.target.value as SupportCategory)}
            className="h-11 w-full rounded-xl border border-primary/15 bg-surface px-3.5 text-[13.5px] font-medium text-primary outline-none transition-[border-color,box-shadow] duration-150 hover:border-primary/30 focus:border-accent focus:shadow-[0_0_0_3px_rgb(var(--color-accent)/0.18)] cursor-pointer"
          >
            {SUPPORT_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="text-[13px] font-semibold leading-none text-primary">Priority</span>
          <div role="group" aria-label="Ticket priority" className="grid grid-cols-4 gap-1.5">
            {SUPPORT_PRIORITIES.map((p) => {
              const active = priority === p;
              return (
                <button
                  key={p}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setPriority(p)}
                  className={cn(
                    'h-11 rounded-xl border text-xs font-semibold transition-all cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-accent',
                    active
                      ? PRIORITY_STYLES[p]
                      : 'border-primary/15 bg-surface text-secondary hover:bg-surface-1 hover:text-primary',
                  )}
                >
                  {p}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {showBrokerField && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-border bg-surface-1/60 p-3.5">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="support-broker" className="text-[12.5px] font-semibold leading-none text-primary">
              Affected Broker <span className="text-tertiary font-normal">(optional)</span>
            </label>
            <select
              id="support-broker"
              value={broker}
              onChange={(e) => setBroker(e.target.value)}
              className="h-10 w-full rounded-xl border border-primary/15 bg-surface px-3 text-[13px] font-medium text-primary outline-none focus:border-accent cursor-pointer"
            >
              <option value="">Select broker...</option>
              {connections.map((conn) => {
                const providerName = getBrokerProvider(conn.broker)?.name || conn.broker.toUpperCase();
                return (
                  <option key={conn.id || conn.broker} value={conn.broker}>
                    {providerName}
                  </option>
                );
              })}
              {connections.length === 0 && (
                <>
                  <option value="dhan">Dhan</option>
                  <option value="angelone">Angel One</option>
                  <option value="delta_exchange">Delta Exchange</option>
                </>
              )}
              <option value="__other__">Other / Manual import</option>
            </select>
          </div>

          {broker === '__other__' && (
            <Input
              label="Broker Name"
              value={customBroker}
              onChange={(e) => setCustomBroker(e.target.value)}
              maxLength={80}
              placeholder="e.g. Zerodha, Upstox, Fyers"
            />
          )}
        </div>
      )}

      <Input
        label="Subject"
        required
        value={subject}
        onChange={(e) => setSubject(e.target.value)}
        maxLength={160}
        placeholder="Brief summary of the issue (e.g., Dhan trade sync failed today)"
        hint={`${subject.trim().length}/160 characters`}
      />

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <label htmlFor="support-description" className="text-[13px] font-semibold leading-none text-primary">
            Description <span className="text-danger">*</span>
          </label>
          <span className="text-[11px] font-mono text-tertiary">
            {description.trim().length}/3000
          </span>
        </div>
        <textarea
          id="support-description"
          required
          rows={5}
          maxLength={3000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Include what happened, expected behavior, and any error message or trade symbol/time."
          className="w-full min-h-[128px] rounded-xl border border-primary/15 bg-surface p-3.5 text-[13.5px] leading-relaxed text-primary placeholder:text-muted outline-none transition-[border-color,box-shadow] duration-150 hover:border-primary/30 focus:border-accent focus:shadow-[0_0_0_3px_rgb(var(--color-accent)/0.18)] resize-y"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-[11px] text-tertiary">
          Account ID and registered contact details are attached automatically for faster resolution.
        </p>
        <Button type="submit" isLoading={submitting} className="px-6">
          {!submitting && (
            <>
              <Send size={15} aria-hidden="true" />
              Submit Ticket
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

interface RecentSupportReceiptsProps {
  receipts: SupportReceipt[];
  onClear: () => void;
}

/**
 * Displays per-browser submission receipts returned by CRM_RISKRULE without storing CRM data in Neon DB.
 */
export function RecentSupportReceipts({ receipts, onClear }: RecentSupportReceiptsProps) {
  return (
    <div className="card p-5 space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-border pb-3">
        <div className="flex items-center gap-2">
          <Ticket size={16} className="text-accent" aria-hidden="true" />
          <h3 className="font-display font-bold text-sm text-primary">Recent Tickets (This Browser)</h3>
        </div>
        {receipts.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-tertiary hover:text-danger transition-colors cursor-pointer"
          >
            <Trash2 size={12} aria-hidden="true" />
            Clear
          </button>
        )}
      </div>

      {receipts.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-surface-1/40 p-5 text-center space-y-1.5">
          <LifeBuoy size={20} className="mx-auto text-tertiary opacity-60" aria-hidden="true" />
          <p className="text-xs font-medium text-secondary">No tickets submitted from this browser yet.</p>
          <p className="text-[11px] text-tertiary">
            Submitted tickets receive a CRM reference code and are routed straight to our support desk.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5 max-h-[360px] overflow-y-auto pr-1">
          {receipts.map((item) => (
            <li
              key={item.id}
              className="rounded-xl border border-border bg-surface-1/70 p-3 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-semibold text-primary" title={item.subject}>
                  {item.subject}
                </span>
                {item.code && (
                  <span className="shrink-0 rounded bg-accent/10 border border-accent/25 px-1.5 py-0.5 font-mono text-[10px] font-bold text-accent">
                    {item.code}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-tertiary">
                <span>{item.category}</span>
                <span>·</span>
                <span>{item.priority}</span>
                {item.broker && (
                  <>
                    <span>·</span>
                    <span className="uppercase">{item.broker}</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-1 text-[10px] text-tertiary">
                <Clock size={11} aria-hidden="true" />
                <span>{new Date(item.createdAt).toLocaleString('en-IN')}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
