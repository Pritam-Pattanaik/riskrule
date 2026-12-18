import { useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CreditCard, PlusCircle, ScrollText } from 'lucide-react';
import { orgApi } from '../../lib/orgApi';
import { useAuthStore } from '../../stores/authStore';
import { loadRazorpayScript } from '../../hooks/useRazorpayCheckout';
import { DashboardHeading, DashboardRefresh, DashboardState, dashboardPanel } from '../../components/dashboard/DashboardParts';

export default function OrgBilling() {
  const organization = useAuthStore((state) => state.organization);
  const userId = useAuthStore((state) => state.user?.id);
  const isOwner = organization?.role === 'ORG_OWNER';
  const queryClient = useQueryClient();
  const scope = [organization?.id, userId, organization?.role];
  const billing = useQuery({
    queryKey: ['institute-billing-status', ...scope],
    queryFn: ({ signal }) => orgApi.getOrgBillingStatus(signal),
  });
  const catalog = useQuery({
    queryKey: ['institute-plan-catalog'],
    queryFn: ({ signal }) => orgApi.getOrgPlans(signal),
    enabled: isOwner,
  });
  const statusData = billing.data;
  const isExpired = (statusData?.organization?.status ?? organization?.status) === 'EXPIRED';
  const audit = useQuery({
    queryKey: ['institute-audit', ...scope],
    queryFn: ({ signal }) => orgApi.getAuditLogs(signal),
    enabled: Boolean(statusData?.organization) && !isExpired,
  });
  const plans = catalog.data?.plans ?? {};
  const auditLogs = audit.data?.logs ?? [];
  const [selectedPlan, setSelectedPlan] = useState('ORG_STARTER');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
  const [seatCount, setSeatCount] = useState(15);
  const [topUpSeats, setTopUpSeats] = useState(5);
  const [checkoutPending, setCheckoutPending] = useState(false);
  const checkoutInProgress = useRef(false);

  function releaseCheckout() {
    checkoutInProgress.current = false;
    setCheckoutPending(false);
  }

  async function startCheckout(createOrder: () => Promise<any>) {
    if (!isOwner || checkoutInProgress.current) return;
    checkoutInProgress.current = true;
    setCheckoutPending(true);
    try {
      if (!await loadRazorpayScript() || !window.Razorpay) throw new Error('Could not load Razorpay checkout.');
      const orderRes = await createOrder();
      const rzp = new window.Razorpay({
        key: orderRes.keyId,
        amount: orderRes.amount,
        currency: orderRes.currency,
        name: 'RiskRule Organization',
        order_id: orderRes.orderId,
        prefill: orderRes.prefill,
        modal: { ondismiss: releaseCheckout },
        handler: async (resp: Parameters<typeof orgApi.verifyOrgPayment>[0]) => {
          try {
            const result = await orgApi.verifyOrgPayment(resp);
            if (result.requiresReview) toast.info('Payment received. Seat changes are pending review.');
            else toast.success(result.activated ? 'Payment confirmed and billing updated' : 'Payment already confirmed');
            await useAuthStore.getState().initialize();
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: ['institute-billing-status', organization?.id] }),
              queryClient.invalidateQueries({ queryKey: ['institute-audit', organization?.id] }),
              queryClient.invalidateQueries({ queryKey: ['institute-overview', organization?.id] }),
            ]);
          } catch (err: any) {
            toast.error(err.message || 'Verification failed');
          } finally {
            releaseCheckout();
          }
        },
      });
      rzp.open();
    } catch (err: any) {
      releaseCheckout();
      toast.error(err.message || 'Could not start checkout');
    }
  }

  const org = statusData?.organization;
  const seats = statusData?.seats;
  const hasPaymentUnderReview = statusData?.payments.some((payment) => payment.reviewReason);
  const tier = plans[selectedPlan];
  const minSeats = Math.max(tier?.minSeats ?? 0, seats?.activeStudents ?? 0);
  const validSeatCount = tier && Number.isInteger(seatCount) && seatCount >= minSeats && seatCount <= tier.maxSeats;
  const topUpPlan = statusData?.subscription?.planType === org?.planType && org?.planType ? plans[org.planType] : undefined;
  const maxTopUp = topUpPlan && seats ? topUpPlan.maxSeats - seats.studentSeatLimit : 0;

  return (
    <div className="space-y-6">
      <DashboardHeading title="Billing and audit" description="Review your subscription, purchased seats, and account activity."
        actions={<DashboardRefresh busy={billing.isFetching || catalog.isFetching || audit.isFetching} refresh={() => {
          void billing.refetch();
          if (isOwner) void catalog.refetch();
          if (statusData?.organization && !isExpired) void audit.refetch();
        }} />} />
      {billing.isPending && <DashboardState message="Loading billing status…" pending />}
      {billing.isError && <DashboardState message="Could not refresh billing status." retry={() => void billing.refetch()} />}
      {isOwner && catalog.isError && <DashboardState message="Could not load available plans." retry={() => void catalog.refetch()} />}

      {org && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-surface-0 p-4">
            <p className="text-xs text-secondary">Current Plan</p>
            <p className="mt-1 text-xl font-bold text-primary">{org.planType}</p>
            <p className="text-xs text-accent mt-1">Status: {org.status}</p>
          </div>
          <div className="rounded-xl border border-border bg-surface-0 p-4">
            <p className="text-xs text-secondary">Active Student Seats</p>
            <p className="mt-1 text-xl font-bold text-primary">
              {seats?.activeStudents ?? 0} / {seats?.studentSeatLimit ?? 0}
            </p>
            <p className="text-xs text-tertiary mt-1">Staff seats: {seats?.activeStaff ?? 0} / {seats?.staffSeatLimit ?? 0}</p>
          </div>
          <div className="rounded-xl border border-border bg-surface-0 p-4">
            <p className="text-xs text-secondary">AI Credit Pool</p>
            <p className="mt-1 text-xl font-bold text-primary">
              {org.aiCreditsUsed} / {org.aiCreditsLimit}
            </p>
          </div>
        </div>
      )}

      {isOwner && statusData?.organization && catalog.data && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-surface-0 p-5 space-y-4">
            <h2 className="text-base font-semibold text-primary flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-accent" /> Purchase / Upgrade Seat Plan
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="billing-tier" className="block text-xs text-secondary mb-1">Tier</label>
                <select id="billing-tier" value={selectedPlan} onChange={(e) => {
                  setSelectedPlan(e.target.value);
                  const nextTier = plans[e.target.value];
                  if (nextTier) setSeatCount(Math.min(nextTier.maxSeats, Math.max(nextTier.minSeats, seats?.activeStudents ?? 0, seatCount)));
                }} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-2.5 text-sm text-primary">
                  {Object.keys(plans).map((k) => (
                    <option key={k} value={k}>{k.replace('ORG_', '')}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="billing-cycle" className="block text-xs text-secondary mb-1">Cycle</label>
                <select id="billing-cycle" value={billingCycle} onChange={(e) => setBillingCycle(e.target.value === 'annual' ? 'annual' : 'monthly')} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-2.5 text-sm text-primary">
                  <option value="monthly">Monthly</option>
                  <option value="annual">Annual</option>
                </select>
              </div>
              <div>
                <label htmlFor="billing-seats" className="block text-xs text-secondary mb-1">Student seats</label>
                <input id="billing-seats" type="number" min={minSeats} max={tier?.maxSeats} value={seatCount} onChange={(e) => setSeatCount(Number(e.target.value))} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary" />
              </div>
            </div>
            {tier && <p className="text-sm text-secondary">{validSeatCount ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: catalog.data.currency }).format(
              seatCount * (billingCycle === 'annual' ? tier.annualPricePerSeatPaise * 12 : tier.monthlyPricePerSeatPaise) / 100,
            ) + ' billed ' + (billingCycle === 'annual' ? 'annually' : 'monthly') : 'Choose between ' + minSeats + ' and ' + tier.maxSeats + ' seats for this plan.'}</p>}
            <button type="button" disabled={checkoutPending || !validSeatCount} onClick={() => void startCheckout(() => orgApi.createOrgOrder({ planType: selectedPlan, billingCycle, seatCount }))} className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50">
              Checkout with Razorpay
            </button>
          </div>

          {!isExpired && maxTopUp > 0 && <div className="rounded-xl border border-border bg-surface-0 p-5 space-y-4">
            <h2 className="text-base font-semibold text-primary flex items-center gap-2">
              <PlusCircle className="w-4 h-4 text-success" /> Prorated Mid-Cycle Seat Top-Up
            </h2>
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <label htmlFor="top-up-seats" className="block text-xs text-secondary mb-1">Additional student seats</label>
                <input id="top-up-seats" type="number" min={1} max={maxTopUp} value={topUpSeats} onChange={(e) => setTopUpSeats(Number(e.target.value))} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary" />
              </div>
              <button type="button" disabled={checkoutPending || !Number.isInteger(topUpSeats) || topUpSeats < 1 || topUpSeats > maxTopUp} onClick={() => void startCheckout(() => orgApi.addOrgSeats(topUpSeats))} className="h-9 rounded-lg border border-border px-4 text-xs font-semibold text-primary hover:bg-surface-1 disabled:opacity-50">
                Add Seats Now
              </button>
            </div>
          </div>}
        </div>
      )}

      {hasPaymentUnderReview && (
        <p role="status" className="rounded-lg border border-warning/30 bg-warning/10 px-4 py-3 text-sm text-primary">
          A payment was received and its seat change is pending review. Contact support with the payment receipt.
        </p>
      )}

      {statusData?.organization && <section aria-labelledby="institute-payments-heading" className={dashboardPanel + ' p-4'}>
        <h2 id="institute-payments-heading" className="mb-3 text-lg font-semibold">Recent payments</h2>
        {statusData.payments.length === 0 ? <p className="text-sm text-secondary">No payments recorded.</p> : (
          <ul className="max-h-96 divide-y divide-border overflow-y-auto">
            {statusData.payments.map((payment) => (
              <li key={payment.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <time dateTime={payment.createdAt} className="text-secondary">{new Date(payment.createdAt).toLocaleDateString('en-IN')}</time>
                <span className="font-medium tabular-nums">{payment.currency} {payment.amount.toLocaleString('en-IN')}</span>
                <span className="capitalize text-secondary">{payment.reviewReason ? 'Pending review' : payment.status.replaceAll('_', ' ')}</span>
              </li>
            ))}
          </ul>
        )}
      </section>}

      {/* Org Audit Trail */}
      {statusData?.organization && !isExpired && <div className="rounded-xl border border-border bg-surface-0 overflow-hidden">
        <div className="border-b border-border px-4 py-3 flex items-center gap-2">
          <ScrollText className="w-4 h-4 text-accent" />
          <h2 className="text-sm font-semibold text-primary">Organization Audit Log</h2>
        </div>
        <div className="divide-y divide-border max-h-80 overflow-y-auto">
          {audit.isPending && <DashboardState message="Loading audit history…" pending />}
          {audit.isError && <DashboardState message="Could not refresh audit history." retry={() => void audit.refetch()} />}
          {audit.data && (auditLogs.length === 0 ? (
            <div className="p-6 text-sm text-secondary text-center">No audit events recorded yet.</div>
          ) : (
            auditLogs.map((log) => (
              <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
                <div>
                  <span className="font-mono font-semibold text-primary">{log.action}</span>
                </div>
                <span className="text-tertiary">{new Date(log.timestamp).toLocaleString()}</span>
              </div>
            ))
          ))}
        </div>
      </div>}
    </div>
  );
}
