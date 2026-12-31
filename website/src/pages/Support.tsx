import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Cable, CreditCard, HelpCircle, LifeBuoy, ShieldCheck } from 'lucide-react';
import { api } from '../lib/api';
import { useAuthStore } from '../stores/authStore';
import {
  RecentSupportReceipts,
  SupportTicketForm,
} from '../components/support/SupportTicketForm';
import {
  LiveSupportTickets,
  type LiveSupportTicket,
} from '../components/support/LiveSupportTickets';
import {
  clearSupportReceipts,
  loadSupportReceipts,
  type SupportReceipt,
} from '../lib/supportReceipts';

export default function Support() {
  const user = useAuthStore((s) => s.user);
  const profile = useAuthStore((s) => s.profile);
  const [receipts, setReceipts] = useState<SupportReceipt[]>([]);
  const [liveTickets, setLiveTickets] = useState<LiveSupportTicket[]>([]);
  const [liveLoading, setLiveLoading] = useState(false);
  const [bridgeAvailable, setBridgeAvailable] = useState(true);

  const loadLiveTickets = useCallback(async () => {
    if (!user?.id) return;
    setLiveLoading(true);
    try {
      const res = await api.get<{
        ok: boolean;
        bridgeConfigured: boolean;
        tickets: LiveSupportTicket[];
      }>('/support/tickets');
      setBridgeAvailable(res.bridgeConfigured !== false);
      setLiveTickets(Array.isArray(res.tickets) ? res.tickets : []);
    } catch {
      setBridgeAvailable(false);
    } finally {
      setLiveLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    setReceipts(loadSupportReceipts(user?.id));
    void loadLiveTickets();
  }, [user?.id, loadLiveTickets]);

  const handleSuccess = (receipt: SupportReceipt) => {
    setReceipts((prev) => [receipt, ...prev].slice(0, 20));
    void loadLiveTickets();
  };

  const handleClear = () => {
    clearSupportReceipts(user?.id);
    setReceipts([]);
  };

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 font-sans text-primary">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent/10 px-3 py-1 text-[11px] font-semibold text-accent">
            <LifeBuoy size={13} aria-hidden="true" />
            RiskRule Support Desk
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-primary">Help &amp; Support</h1>
          <p className="desk-description">
            Raise a ticket directly to our support team for broker sync, billing, trade import, or Lunar AI help.
          </p>
        </div>

        <div className="rounded-xl border border-border bg-surface-1 px-3.5 py-2 text-xs text-secondary">
          Signed in as{' '}
          <strong className="text-primary">
            {profile?.fullName || profile?.email || 'Trader'}
          </strong>
          {profile?.plan && (
            <span className="ml-2 rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase text-primary">
              {profile.plan}
            </span>
          )}
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,1fr)]">
        <section className="card p-6 sm:p-7 space-y-5" aria-labelledby="raise-ticket-heading">
          <div className="border-b border-border pb-4">
            <h2 id="raise-ticket-heading" className="font-display text-lg font-bold text-primary">
              Raise a Support Ticket
            </h2>
            <p className="mt-1 text-xs text-tertiary">
              Tickets are delivered straight to RiskRule&apos;s support queue with your account context.
            </p>
          </div>
          <SupportTicketForm onSuccess={handleSuccess} />
        </section>

        <aside className="space-y-5">
          {bridgeAvailable ? (
            <LiveSupportTickets
              tickets={liveTickets}
              loading={liveLoading}
              onRefresh={() => void loadLiveTickets()}
              onTicketUpdated={() => void loadLiveTickets()}
            />
          ) : (
            <RecentSupportReceipts receipts={receipts} onClear={handleClear} />
          )}

          <div className="card p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <ShieldCheck size={16} className="text-accent" aria-hidden="true" />
              <h3 className="font-display text-sm font-bold text-primary">Quick Self-Service</h3>
            </div>
            <div className="space-y-2 text-xs">
              <Link
                to="/app/settings?tab=brokers"
                className="flex items-center justify-between rounded-xl border border-border bg-surface-1/60 px-3.5 py-2.5 font-medium text-secondary transition-colors hover:border-accent/30 hover:text-primary"
              >
                <span className="flex items-center gap-2">
                  <Cable size={14} className="text-accent" aria-hidden="true" />
                  Refresh broker tokens &amp; sync
                </span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
              <Link
                to="/app/settings?tab=billing"
                className="flex items-center justify-between rounded-xl border border-border bg-surface-1/60 px-3.5 py-2.5 font-medium text-secondary transition-colors hover:border-accent/30 hover:text-primary"
              >
                <span className="flex items-center gap-2">
                  <CreditCard size={14} className="text-accent" aria-hidden="true" />
                  Plans, billing &amp; receipts
                </span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
              <Link
                to="/faq"
                className="flex items-center justify-between rounded-xl border border-border bg-surface-1/60 px-3.5 py-2.5 font-medium text-secondary transition-colors hover:border-accent/30 hover:text-primary"
              >
                <span className="flex items-center gap-2">
                  <HelpCircle size={14} className="text-accent" aria-hidden="true" />
                  Browse platform FAQ
                </span>
                <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </main>
  );
}
