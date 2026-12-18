import { useEffect, useState } from 'react';
import { Check, CreditCard, Crown, Loader2, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '../../lib/cn';
import {
  AFFILIATE_COMMISSION_PERCENT,
  BillingCycle,
  PaidPlanId,
  RETAIL_PLANS,
  canUpgradeToPlan,
  computeAffiliateReward,
  formatInrWhole,
  getPlanDisplayPrice,
  normalizePlanId,
} from '../../lib/planPricing';
import { useAuthStore } from '../../stores/authStore';
import { usePaymentStore } from '../../stores/paymentStore';
import { useRazorpayCheckout } from '../../hooks/useRazorpayCheckout';

interface PlanUpgradeSectionProps {
  title?: string;
  subtitle?: string;
  showPartnerRewards?: boolean;
  showPaymentHistory?: boolean;
  onUpgraded?: (plan: string) => void;
}

export default function PlanUpgradeSection({
  title = 'Plans & Subscription Upgrade',
  subtitle = 'Compare RiskRule plans and upgrade directly via Razorpay.',
  showPartnerRewards = false,
  showPaymentHistory = true,
  onUpgraded,
}: PlanUpgradeSectionProps) {
  const profilePlan = useAuthStore((s) => s.profile?.plan);
  const { currentPlan, subscription, payments, loading, error, fetchStatus, cancelSubscription } = usePaymentStore();

  const [billingCycle, setBillingCycle] = useState<BillingCycle>('annual');
  const [pendingPlan, setPendingPlan] = useState<PaidPlanId | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  const effectivePlan = normalizePlanId(loading && profilePlan ? profilePlan : currentPlan || profilePlan);

  const { openCheckout, isLoading: isCheckoutLoading } = useRazorpayCheckout({
    onSuccess: async (plan) => {
      setPendingPlan(null);
      toast.success(`Upgraded to ${plan}`, {
        description: 'Your RiskRule subscription is now active.',
      });
      await Promise.all([useAuthStore.getState().initialize(), fetchStatus()]);
      onUpgraded?.(plan);
    },
    onFailure: (errMsg) => {
      setPendingPlan(null);
      if (errMsg !== 'Payment cancelled') {
        toast.error('Payment failed', { description: errMsg });
      }
    },
  });

  const handleUpgrade = (planId: PaidPlanId) => {
    if (isCheckoutLoading || !canUpgradeToPlan(effectivePlan, planId)) return;
    setPendingPlan(planId);
    void openCheckout(planId, billingCycle);
  };

  const handleCancel = async () => {
    if (
      !window.confirm(
        'Cancel your paid subscription? Your account will move back to the Starter (Free) plan.',
      )
    ) {
      return;
    }

    setIsCancelling(true);
    const result = await cancelSubscription();
    setIsCancelling(false);

    if (result.success) {
      toast.success('Subscription cancelled', {
        description: 'You have been moved back to the Starter (Free) plan.',
      });
      await Promise.all([useAuthStore.getState().initialize(), fetchStatus()]);
    } else {
      toast.error('Could not cancel subscription', {
        description: result.error || 'Please try again.',
      });
    }
  };

  const planBadgeClass =
    effectivePlan === 'ELITE' || effectivePlan === 'PRO'
      ? 'border-accent/30 bg-accent/10 text-accent'
      : 'border-border bg-surface-1 text-secondary';

  return (
    <section className="desk-panel space-y-5" aria-labelledby="plans-upgrade-heading">
      {/* Header */}
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">
          <CreditCard size={18} aria-hidden="true" />
        </span>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="plans-upgrade-heading" className="text-base font-semibold text-primary">
              {title}
            </h2>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide',
                planBadgeClass,
              )}
            >
              {effectivePlan !== 'FREE' && <Crown size={11} aria-hidden="true" />}
              {effectivePlan === 'FREE' ? 'Starter (Free)' : effectivePlan}
            </span>
          </div>
          <p className="mt-0.5 text-sm text-secondary">{subtitle}</p>
        </div>
      </div>

      {/* Active Subscription Summary */}
      {effectivePlan !== 'FREE' && (
        <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface-1 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="grid grid-cols-2 gap-4 text-xs sm:flex sm:items-center sm:gap-8">
            <div>
              <span className="block text-[11px] font-medium text-secondary">Current plan</span>
              <span className="mt-0.5 block font-semibold text-primary">{effectivePlan}</span>
            </div>
            <div>
              <span className="block text-[11px] font-medium text-secondary">Billing cycle</span>
              <span className="mt-0.5 block font-semibold capitalize text-primary">
                {subscription?.billingCycle || 'Active'}
              </span>
            </div>
            <div>
              <span className="block text-[11px] font-medium text-secondary">Renews / ends</span>
              <span className="mt-0.5 block font-semibold tabular-nums text-primary">
                {subscription?.currentPeriodEnd
                  ? new Date(subscription.currentPeriodEnd).toLocaleDateString('en-IN', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })
                  : '—'}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCancel}
            disabled={isCancelling || isCheckoutLoading}
            className="desk-button shrink-0 text-xs disabled:opacity-50"
          >
            {isCancelling ? 'Cancelling…' : 'Cancel subscription'}
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-lg border border-danger/30 bg-surface-1 px-4 py-2.5 text-sm text-danger">
          {error}
        </p>
      )}

      {/* Billing Cycle Selector directly above plan cards */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-surface/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-primary">Choose billing cycle</p>
          <p className="mt-0.5 text-[11px] text-secondary">
            Compare Monthly and Yearly pricing below — save 20% with annual billing.
          </p>
        </div>

        <div
          role="group"
          aria-label="Billing cycle"
          className="inline-grid grid-cols-2 gap-1 self-start rounded-lg border border-border bg-surface-1 p-1 sm:self-auto"
        >
          <button
            type="button"
            aria-pressed={billingCycle === 'monthly'}
            onClick={() => setBillingCycle('monthly')}
            disabled={isCheckoutLoading}
            className={cn(
              'min-h-9 rounded-md px-4 text-xs font-medium transition-colors',
              billingCycle === 'monthly'
                ? 'bg-surface text-primary shadow-xs'
                : 'text-secondary hover:text-primary',
            )}
          >
            Monthly
          </button>
          <button
            type="button"
            aria-pressed={billingCycle === 'annual'}
            onClick={() => setBillingCycle('annual')}
            disabled={isCheckoutLoading}
            className={cn(
              'inline-flex min-h-9 items-center justify-center gap-1.5 rounded-md px-4 text-xs font-medium transition-colors',
              billingCycle === 'annual'
                ? 'bg-surface text-accent shadow-xs'
                : 'text-secondary hover:text-primary',
            )}
          >
            <span>Yearly</span>
            <span className="rounded bg-accent/15 px-1.5 py-0.5 text-[10px] font-semibold text-accent">
              Save 20%
            </span>
          </button>
        </div>
      </div>

      {/* 3 Plan Cards */}
      <div className="grid gap-4 lg:grid-cols-3">
        {RETAIL_PLANS.map((plan) => {
          const isCurrent = effectivePlan === plan.id;
          const isUpgradeable = plan.id !== 'FREE' && canUpgradeToPlan(effectivePlan, plan.id);
          const isLowerTierIncluded =
            plan.id !== 'ELITE' &&
            !isCurrent &&
            (effectivePlan === 'ELITE' || (effectivePlan === 'PRO' && plan.id === 'FREE'));
          const { perMonth, billedAmount, annualSavings } = getPlanDisplayPrice(plan.id, billingCycle);
          const monthlySpec = getPlanDisplayPrice(plan.id, 'monthly');
          const annualSpec = getPlanDisplayPrice(plan.id, 'annual');
          const partnerReward = computeAffiliateReward(billedAmount, AFFILIATE_COMMISSION_PERCENT);
          const isBusy = isCheckoutLoading && pendingPlan === plan.id;

          return (
            <article
              key={plan.id}
              className={cn(
                'flex flex-col rounded-xl border p-5 transition-colors',
                isCurrent
                  ? 'border-accent/45 bg-accent/[0.04]'
                  : plan.id === 'PRO'
                  ? 'border-accent/25 bg-surface-1/60'
                  : 'border-border bg-surface-1/35',
              )}
            >
              <div className="flex-1 space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-primary">{plan.name}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-secondary">{plan.tagline}</p>
                  </div>
                  {isCurrent ? (
                    <span className="shrink-0 rounded-full border border-accent/30 bg-accent/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-accent">
                      Active
                    </span>
                  ) : plan.badge ? (
                    <span className="shrink-0 rounded-full border border-border bg-surface px-2.5 py-0.5 text-[10px] font-medium text-secondary">
                      {plan.badge}
                    </span>
                  ) : null}
                </div>

                {/* Price */}
                <div className="border-b border-border pb-4">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-3xl font-semibold tracking-tight text-primary tabular-nums">
                      {formatInrWhole(perMonth)}
                    </span>
                    <span className="text-xs text-secondary">/ month</span>
                  </div>
                  <p className="mt-1 text-xs text-secondary">
                    {plan.id === 'FREE'
                      ? 'Free forever · no card required'
                      : billingCycle === 'annual'
                      ? `${formatInrWhole(billedAmount)} billed yearly · save ${formatInrWhole(annualSavings)}/yr`
                      : `Billed monthly (${formatInrWhole(billedAmount)}/mo)`}
                  </p>

                  {plan.id !== 'FREE' && (
                    <div
                      role="group"
                      aria-label={`${plan.name} billing options`}
                      className="mt-3 grid grid-cols-2 gap-1.5 rounded-lg border border-border bg-surface p-1"
                    >
                      <button
                        type="button"
                        aria-pressed={billingCycle === 'monthly'}
                        onClick={() => setBillingCycle('monthly')}
                        disabled={isCheckoutLoading}
                        className={cn(
                          'rounded-md border px-2.5 py-1.5 text-left transition-colors',
                          billingCycle === 'monthly'
                            ? 'border-accent/40 bg-accent/10 text-primary'
                            : 'border-transparent text-secondary hover:bg-surface-1 hover:text-primary',
                        )}
                      >
                        <span className="block text-[10px] font-medium uppercase tracking-wide text-secondary">
                          Monthly
                        </span>
                        <span className="mt-0.5 block text-xs font-semibold tabular-nums text-primary">
                          {formatInrWhole(monthlySpec.perMonth)}/mo
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-pressed={billingCycle === 'annual'}
                        onClick={() => setBillingCycle('annual')}
                        disabled={isCheckoutLoading}
                        className={cn(
                          'rounded-md border px-2.5 py-1.5 text-left transition-colors',
                          billingCycle === 'annual'
                            ? 'border-accent/40 bg-accent/10 text-primary'
                            : 'border-transparent text-secondary hover:bg-surface-1 hover:text-primary',
                        )}
                      >
                        <span className="flex items-center justify-between gap-1 text-[10px] font-medium uppercase tracking-wide text-secondary">
                          <span>Yearly</span>
                          <span className="font-semibold text-accent">-20%</span>
                        </span>
                        <span className="mt-0.5 block text-xs font-semibold tabular-nums text-primary">
                          {formatInrWhole(annualSpec.perMonth)}/mo
                        </span>
                      </button>
                    </div>
                  )}

                  {showPartnerRewards && plan.id !== 'FREE' && (
                    <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-md border border-accent/25 bg-accent/10 px-2.5 py-1 text-[11px] font-medium text-accent">
                      <Sparkles size={12} aria-hidden="true" />
                      <span>
                        Earn {formatInrWhole(partnerReward)} ({AFFILIATE_COMMISSION_PERCENT}%) per referral
                      </span>
                    </div>
                  )}
                </div>

                {/* Features */}
                <ul className="space-y-2">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2 text-xs leading-5 text-secondary">
                      <Check size={14} strokeWidth={2.5} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Action CTA */}
              <div className="pt-5">
                {isUpgradeable ? (
                  <button
                    type="button"
                    onClick={() => handleUpgrade(plan.id as PaidPlanId)}
                    disabled={isCheckoutLoading}
                    aria-busy={isBusy}
                    className={cn(
                      'inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg px-4 text-xs font-semibold transition-colors disabled:opacity-60',
                      plan.id === 'PRO' || effectivePlan === 'PRO'
                        ? 'desk-primary'
                        : 'desk-button bg-surface hover:bg-surface-1',
                    )}
                  >
                    {isBusy ? (
                      <>
                        <Loader2 size={14} className="animate-spin" aria-hidden="true" />
                        Opening Razorpay…
                      </>
                    ) : (
                      <>
                        <Zap size={14} aria-hidden="true" />
                        Upgrade to {plan.name} · {formatInrWhole(billedAmount)}/{billingCycle === 'annual' ? 'yr' : 'mo'}
                      </>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled
                    className="desk-button inline-flex min-h-10 w-full items-center justify-center gap-1.5 text-xs text-tertiary opacity-75"
                  >
                    <ShieldCheck size={14} aria-hidden="true" />
                    {isCurrent
                      ? 'Current plan'
                      : isLowerTierIncluded
                      ? `Included in ${effectivePlan}`
                      : 'Active plan'}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {/* Checkout Note */}
      <p className="text-xs text-secondary">
        Prices are in Indian Rupees (INR). Razorpay Checkout confirms the exact amount before payment.
      </p>

      {/* Recent Payments History */}
      {showPaymentHistory && payments.length > 0 && (
        <div className="space-y-3 border-t border-border pt-4">
          <h3 className="text-sm font-semibold text-primary">Recent billing activity</h3>
          <div className="overflow-x-auto">
            <table className="desk-table w-full text-left text-sm">
              <thead>
                <tr>
                  <th className="p-2">Date</th>
                  <th className="p-2">Plan</th>
                  <th className="p-2">Cycle</th>
                  <th className="p-2">Amount</th>
                  <th className="p-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((payment) => (
                  <tr key={payment.id} className="border-t border-border">
                    <td className="p-2 text-secondary">
                      {new Date(payment.createdAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="p-2 font-medium text-primary">{payment.planType}</td>
                    <td className="p-2 capitalize text-secondary">{payment.billingCycle}</td>
                    <td className="p-2 font-medium text-primary">{formatInrWhole(payment.amount)}</td>
                    <td className="p-2">
                      <span
                        className={cn(
                          'inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize',
                          payment.status === 'captured'
                            ? 'border-accent/30 bg-accent/10 text-accent'
                            : 'border-border bg-surface-1 text-secondary',
                        )}
                      >
                        {payment.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
