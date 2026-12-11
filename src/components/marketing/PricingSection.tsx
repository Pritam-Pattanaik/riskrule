import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Loader2 } from 'lucide-react';
import { cn } from '../../lib/cn';
import { useAuthStore } from '../../stores/authStore';
import { useRazorpayCheckout } from '../../hooks/useRazorpayCheckout';
import { formatNumber } from '../../utils/currency';
import { toast } from 'sonner';
import { Section, btnPrimary, btnSecondary, journalSignupLabel, textLink } from './MarketingBits';
import { canUpgradeToPlan, getRetailPlan, normalizePlanId } from '../../lib/planPricing';

const proSpec = getRetailPlan('PRO');
const eliteSpec = getRetailPlan('ELITE');

const billingOptions = [
  { label: 'Monthly', cycle: 'monthly', period: 'for monthly access' },
  { label: 'Yearly', cycle: 'annual', period: 'billed yearly' },
] as const;
type BillingCycle = (typeof billingOptions)[number]['cycle'];

const plans = [
  {
    name: 'Starter',
    prices: null,
    desc: 'Build a journal and make session review a habit.',
    cta: journalSignupLabel,
    features: [
      'Broker imports and manual trade entry',
      'Net P&L and setup analytics',
      '1 Lunar AI chat message a day',
    ],
  },
  {
    name: 'PRO',
    prices: { monthly: proSpec.monthlyPrice, annualMonthlyRate: proSpec.annualMonthlyRate },
    desc: 'Run a longer debrief with Lunar AI.',
    cta: 'Choose PRO',
    features: [
      'Trade journal and session analytics',
      '3 Lunar AI chat messages a day',
    ],
  },
  {
    name: 'ELITE',
    prices: { monthly: eliteSpec.monthlyPrice, annualMonthlyRate: eliteSpec.annualMonthlyRate },
    desc: 'Ask more questions as you work through each session.',
    cta: 'Choose ELITE',
    features: [
      'Trade journal and session analytics',
      '5 Lunar AI chat messages a day',
    ],
  },
] as const;
type PlanName = (typeof plans)[number]['name'];

export default function PricingSection({ showCompareLink = true }: { showCompareLink?: boolean }) {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('annual');
  const yearly = billingCycle === 'annual';
  const [pendingPlan, setPendingPlan] = useState<Exclude<PlanName, 'Starter'> | null>(null);
  const [confirmedPlan, setConfirmedPlan] = useState<string | null>(null);
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);

  const { openCheckout, isLoading: isCheckoutLoading } = useRazorpayCheckout({
    onSuccess: (plan) => {
      setPendingPlan(null);
      setConfirmedPlan(plan);
      void useAuthStore.getState().initialize();
    },
    onFailure: (error) => {
      setPendingPlan(null);
      if (error !== 'Payment cancelled') {
        toast.error('Payment failed', { description: error });
      }
    },
  });

  const handlePlanCTA = (planName: PlanName) => {
    if (planName === 'Starter' || !user) {
      navigate('/signup');
      return;
    }
    if (!canUpgradeToPlan(user.plan, planName)) {
      navigate('/app/settings?tab=billing');
      return;
    }
    if (isCheckoutLoading) return;
    setConfirmedPlan(null);
    setPendingPlan(planName);
    void openCheckout(planName, billingCycle);
  };

  return (
    <Section
      id="pricing"
      title="Start free. Choose how much review you need."
      lead="Start with the journal. Choose a paid plan for more Lunar AI chat messages."
      align="center"
    >
      <div className="mb-8 flex justify-center">
        <div role="group" aria-label="Billing period" className="relative grid grid-cols-2 rounded-xl border border-primary/10 bg-surface-1 p-1">
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-lg border border-primary/10 bg-surface shadow-xs motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]',
              yearly && 'translate-x-full',
            )}
          />
          {billingOptions.map(option => (
            <button
              key={option.cycle}
              type="button"
              onClick={() => setBillingCycle(option.cycle)}
              aria-pressed={billingCycle === option.cycle}
              disabled={isCheckoutLoading}
              className={cn(
                'relative min-h-11 rounded-lg px-5 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-default',
                billingCycle === option.cycle ? 'text-accent' : 'text-secondary hover:text-primary',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      {confirmedPlan && <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-success/30 bg-surface p-4">
        <p role="status" className="flex items-center gap-2 text-sm font-medium text-primary"><Check size={18} className="text-success" aria-hidden="true" />{confirmedPlan} is active</p>
        <Link to="/app" className={textLink}>Open dashboard <ArrowRight size={16} aria-hidden="true" /></Link>
      </div>}

      <div className="mx-auto grid max-w-lg gap-4 lg:max-w-none lg:grid-cols-3 lg:gap-5">
        {plans.map(plan => {
          const { prices } = plan;
          const monthlyAmount = `₹${formatNumber(prices?.monthly ?? 0)}`;
          const annualMonthlyAmount = prices ? `₹${formatNumber(prices.annualMonthlyRate)}` : null;
          const annualPeriod = prices ? `₹${formatNumber(prices.annualMonthlyRate * 12)} ${billingOptions[1].period}` : null;
          const priceAnnouncement = prices
            ? yearly
              ? `${annualMonthlyAmount} per month, ${annualPeriod}`
              : `${monthlyAmount} ${billingOptions[0].period}`
            : '₹0 a month';
          const busy = isCheckoutLoading && pendingPlan === plan.name;
          const dark = plan.name === 'PRO';
          return (
            <article
              key={plan.name}
              className={cn(
                'flex min-w-0 flex-col rounded-2xl border p-6 shadow-card lg:p-8',
                dark
                  ? 'ink border-white/10'
                  : 'border-primary/10 bg-surface'
              )}
            >
              <div className="flex-1">
                <h3 className={cn('font-display text-xl font-semibold tracking-tight', dark ? 'text-white' : 'text-primary')}>{plan.name}</h3>
                <p className={cn('mt-2 text-pretty text-base lg:min-h-12', dark ? 'text-slate-300' : 'text-secondary')}>{plan.desc}</p>

                <div className={cn('mt-6 border-b pb-5', dark ? 'ink-line' : 'border-primary/10')}>
                  <p aria-live="polite" aria-atomic="true" className="sr-only">
                    {plan.name} {priceAnnouncement}
                  </p>
                  <div aria-hidden="true" className="h-16 select-none overflow-hidden">
                    <div className={cn(prices && 'motion-safe:transition-transform motion-safe:duration-300 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]', prices && yearly && '-translate-y-1/2')}>
                      {(prices ? billingOptions : [{ cycle: 'free', period: 'a month' }] as const).map(option => (
                        <div key={option.cycle} className="h-16">
                          <span className={cn('block font-mono-stat text-4xl font-medium tracking-tight tabular-nums', dark ? 'text-white' : 'text-primary')}>
                            {option.cycle === 'annual' ? annualMonthlyAmount : monthlyAmount}
                            {option.cycle === 'annual' && (
                              <span className="ml-2 text-sm font-medium text-slate-300">/ month</span>
                            )}
                          </span>
                          <span className={cn('mt-1 block text-sm', dark ? 'text-slate-400' : 'text-tertiary')}>
                            {option.cycle === 'annual' ? annualPeriod : option.period}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <ul className="mt-6 flex flex-col gap-3">
                  {plan.features.map(feat => (
                    <li key={feat} className={cn('flex items-start gap-3 text-[15px] leading-6', dark ? 'text-slate-200' : 'text-secondary')}>
                      <Check
                        size={17}
                        strokeWidth={2.5}
                        className={cn('mt-[3px] shrink-0', dark ? 'text-[var(--brand-green)]' : 'text-accent')}
                        aria-hidden="true"
                      />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button type="button"
                onClick={() => handlePlanCTA(plan.name)}
                disabled={isCheckoutLoading && plan.name !== 'Starter'}
                aria-busy={busy}
                className={cn('mt-6 w-full disabled:opacity-60', dark ? btnPrimary : btnSecondary)}
              >
                {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
                {busy
                  ? 'Complete checkout'
                  : user && plan.name !== 'Starter' && !canUpgradeToPlan(user.plan, plan.name)
                  ? normalizePlanId(user.plan) === plan.name
                    ? 'Current plan (Manage)'
                    : 'Included in ELITE'
                  : plan.cta}
              </button>
            </article>
          );
        })}
      </div>

      {showCompareLink && <div className="mt-8 text-center">
        <Link to="/pricing" className={textLink}>
          Compare plans in detail
          <ArrowRight size={16} strokeWidth={2} />
        </Link>
      </div>}
    </Section>
  );
}
