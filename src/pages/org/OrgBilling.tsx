import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { CreditCard, PlusCircle, ScrollText } from 'lucide-react';
import { orgApi } from '../../lib/orgApi';
import { useAuthStore } from '../../stores/authStore';
import { loadRazorpayScript } from '../../hooks/useRazorpayCheckout';

export default function OrgBilling() {
  const { organization } = useAuthStore();
  const isOwner = organization?.role === 'ORG_OWNER';
  const [statusData, setStatusData] = useState<any>(null);
  const isExpired = (statusData?.organization?.status ?? organization?.status) === 'EXPIRED';
  const [plans, setPlans] = useState<Record<string, any>>({});
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [selectedPlan, setSelectedPlan] = useState('ORG_STARTER');
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
  const [seatCount, setSeatCount] = useState(15);
  const [topUpSeats, setTopUpSeats] = useState(5);
  const [checkoutPending, setCheckoutPending] = useState(false);
  const checkoutInProgress = useRef(false);

  const loadBilling = useCallback(async () => {
    try {
      const [sRes, pRes] = await Promise.all([
        orgApi.getOrgBillingStatus(),
        orgApi.getOrgPlans(),
      ]);
      setStatusData(sRes);
      setPlans(pRes.plans || {});
      if (sRes.organization?.status !== 'EXPIRED') {
        const audit = await orgApi.getAuditLogs().catch(() => null);
        setAuditLogs(audit?.logs ?? []);
      } else {
        setAuditLogs([]);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to load billing details');
    }
  }, []);

  useEffect(() => {
    loadBilling();
  }, [loadBilling]);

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
            await loadBilling();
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
  const hasPaymentUnderReview = statusData?.payments?.some((payment: { reviewReason?: string | null }) => payment.reviewReason);

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-primary">Seat Billing & Audit Trail</h1>
        <p className="text-sm text-secondary">
          Pay strictly per active student seat. Teachers and staff seats scale automatically with your tier.
        </p>
      </div>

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

      {isOwner && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-border bg-surface-0 p-5 space-y-4">
            <h2 className="text-base font-semibold text-primary flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-accent" /> Purchase / Upgrade Seat Plan
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-xs text-secondary mb-1">Tier</label>
                <select value={selectedPlan} onChange={(e) => setSelectedPlan(e.target.value)} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-2.5 text-sm text-primary">
                  {Object.keys(plans).map((k) => (
                    <option key={k} value={k}>{k}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-secondary mb-1">Cycle</label>
                <select value={billingCycle} onChange={(e) => setBillingCycle(e.target.value as any)} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-2.5 text-sm text-primary">
                  <option value="monthly">Monthly</option>
                  <option value="annual">Annual (20% off)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-secondary mb-1">Student Seats</label>
                <input type="number" min={5} value={seatCount} onChange={(e) => setSeatCount(Number(e.target.value))} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary" />
              </div>
            </div>
            <button type="button" disabled={checkoutPending || !plans[selectedPlan]} onClick={() => void startCheckout(() => orgApi.createOrgOrder({ planType: selectedPlan, billingCycle, seatCount }))} className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50">
              Checkout with Razorpay
            </button>
          </div>

          {!isExpired && statusData?.subscription && <div className="rounded-xl border border-border bg-surface-0 p-5 space-y-4">
            <h2 className="text-base font-semibold text-primary flex items-center gap-2">
              <PlusCircle className="w-4 h-4 text-success" /> Prorated Mid-Cycle Seat Top-Up
            </h2>
            <div className="flex items-end gap-3">
              <div className="flex-1">
                <label className="block text-xs text-secondary mb-1">Additional Student Seats</label>
                <input type="number" min={1} value={topUpSeats} onChange={(e) => setTopUpSeats(Number(e.target.value))} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary" />
              </div>
              <button type="button" disabled={checkoutPending} onClick={() => void startCheckout(() => orgApi.addOrgSeats(topUpSeats))} className="h-9 rounded-lg border border-border px-4 text-xs font-semibold text-primary hover:bg-surface-1 disabled:opacity-50">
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

      {/* Org Audit Trail */}
      {!isExpired && <div className="rounded-xl border border-border bg-surface-0 overflow-hidden">
        <div className="border-b border-border px-4 py-3 flex items-center gap-2">
          <ScrollText className="w-4 h-4 text-accent" />
          <h2 className="text-sm font-semibold text-primary">Organization Audit Log</h2>
        </div>
        <div className="divide-y divide-border max-h-80 overflow-y-auto">
          {auditLogs.length === 0 ? (
            <div className="p-6 text-sm text-secondary text-center">No audit events recorded yet.</div>
          ) : (
            auditLogs.map((log) => (
              <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
                <div>
                  <span className="font-mono font-semibold text-primary">{log.action}</span>
                  <span className="text-tertiary ml-2">{log.details}</span>
                </div>
                <span className="text-tertiary">{new Date(log.timestamp).toLocaleString()}</span>
              </div>
            ))
          )}
        </div>
      </div>}
    </div>
  );
}
