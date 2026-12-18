import { useState } from 'react';
import { Gift, ArrowRight, Calculator } from 'lucide-react';
import { cn } from '../../lib/cn';
import {
  AFFILIATE_COMMISSION_PERCENT,
  PaidPlanId,
  computeAffiliateReward,
  formatInrWhole,
  getRetailPlan,
} from '../../lib/planPricing';

interface CommissionCalculatorProps {
  onOpenTerms?: () => void;
}

export default function CommissionCalculator({ onOpenTerms }: CommissionCalculatorProps) {
  const [traders, setTraders] = useState<number>(12);
  const [selectedPlan, setSelectedPlan] = useState<PaidPlanId>('PRO');

  const planSpec = getRetailPlan(selectedPlan);
  const baseMonthlyPrice = planSpec.monthlyPrice;
  const baseRewardPerTrader = computeAffiliateReward(baseMonthlyPrice, AFFILIATE_COMMISSION_PERCENT);

  // Partner projection tiers: 1-19: 20%, 20-49: 25%, 50+: 30%
  const tierRate = traders >= 50 ? 30 : traders >= 20 ? 25 : AFFILIATE_COMMISSION_PERCENT;
  const tierName = traders >= 50 ? 'Master Elite' : traders >= 20 ? 'Pro Partner' : 'Starter Partner';
  const rewardPerTrader = computeAffiliateReward(baseMonthlyPrice, tierRate);
  const monthlyEarnings = traders * rewardPerTrader;

  const tiers = [
    { name: 'Starter', range: '1–19 Traders', rate: '20%', reward: `${formatInrWhole(computeAffiliateReward(baseMonthlyPrice, 20))}/mo`, active: tierRate === 20 },
    { name: 'Pro Partner', range: '20–49 Traders', rate: '25%', reward: `${formatInrWhole(computeAffiliateReward(baseMonthlyPrice, 25))}/mo`, active: tierRate === 25 },
    { name: 'Master Elite', range: '50+ Traders', rate: '30%', reward: `${formatInrWhole(computeAffiliateReward(baseMonthlyPrice, 30))}/mo`, active: tierRate === 30 },
  ];

  return (
    <section className="desk-panel flex h-full flex-col justify-between space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">
            <Gift size={16} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-primary">Commission estimator</h2>
            <p className="mt-0.5 text-xs text-secondary">
              {AFFILIATE_COMMISSION_PERCENT}% commission on verified PRO &amp; ELITE upgrades
            </p>
          </div>
        </div>

        <div role="group" aria-label="Referred plan tier" className="inline-grid grid-cols-2 gap-1 rounded-lg border border-border bg-surface-1 p-1 text-xs">
          {(['PRO', 'ELITE'] as const).map((planId) => {
            const spec = getRetailPlan(planId);
            return (
              <button
                key={planId}
                type="button"
                aria-pressed={selectedPlan === planId}
                onClick={() => setSelectedPlan(planId)}
                className={cn(
                  'rounded-md px-2.5 py-1 font-medium transition-colors',
                  selectedPlan === planId ? 'bg-surface text-primary shadow-xs' : 'text-secondary hover:text-primary',
                )}
              >
                {spec.name} ({formatInrWhole(spec.monthlyPrice)})
              </button>
            );
          })}
        </div>
      </div>

      {/* Baseline Reward Callout */}
      <div className="space-y-1.5 rounded-lg border border-border bg-surface-1 p-3.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-primary">
            {planSpec.name} · {AFFILIATE_COMMISSION_PERCENT}% commission
          </span>
          <span className="font-semibold tabular-nums text-accent">
            {formatInrWhole(baseRewardPerTrader)} / trader (monthly)
          </span>
        </div>
        <p className="text-xs leading-5 text-secondary">
          Receive {formatInrWhole(baseRewardPerTrader)} on {planSpec.name} monthly ({formatInrWhole(baseMonthlyPrice)}/mo)
          or {formatInrWhole(computeAffiliateReward(planSpec.annualTotal, AFFILIATE_COMMISSION_PERCENT))} on{' '}
          {planSpec.name} yearly ({formatInrWhole(planSpec.annualTotal)}/yr).
        </p>
      </div>

      {/* Tier Progression Ladder */}
      <div className="grid grid-cols-3 gap-2.5">
        {tiers.map((t) => (
          <div
            key={t.name}
            className={cn(
              'rounded-lg border p-3 text-center transition-colors',
              t.active ? 'border-accent/45 bg-accent/[0.06]' : 'border-border bg-surface-1/50',
            )}
          >
            <div className="truncate text-[11px] font-medium text-secondary">{t.name}</div>
            <div className={cn('my-1 text-base font-semibold tabular-nums', t.active ? 'text-accent' : 'text-primary')}>
              {t.rate}
            </div>
            <div className="text-xs font-medium tabular-nums text-primary">{t.reward}</div>
            <div className="mt-0.5 text-[11px] text-tertiary">{t.range}</div>
          </div>
        ))}
      </div>

      {/* Slider */}
      <div className="space-y-2.5 rounded-lg border border-border bg-surface-1 p-3.5">
        <div className="flex items-center justify-between text-xs">
          <div className="flex items-center gap-1.5">
            <Calculator className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span className="font-medium text-secondary">Active {planSpec.name} traders:</span>
            <span className="rounded border border-border bg-surface px-2 py-0.5 font-semibold tabular-nums text-primary">
              {traders}
            </span>
          </div>

          <div className="text-right">
            <span className="block text-[11px] text-secondary">Estimated monthly</span>
            <span className="text-sm font-semibold tabular-nums text-accent">
              {formatInrWhole(monthlyEarnings)}/mo
            </span>
          </div>
        </div>

        <input
          type="range"
          min="1"
          max="60"
          aria-label="Number of referred paid traders"
          value={traders}
          onChange={(e) => setTraders(Number(e.target.value))}
          className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-surface-2 accent-[rgb(var(--color-accent))]"
        />

        <div className="flex items-center justify-between text-[11px] text-secondary">
          <span>
            Rate: <strong className="font-semibold text-primary">{tierRate}% ({tierName})</strong>
          </span>
          <span>Verified via Razorpay settlements</span>
        </div>
      </div>

      {/* Footer Link */}
      <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
        <button
          type="button"
          onClick={onOpenTerms}
          className="desk-link inline-flex items-center gap-1 text-xs"
        >
          <span>View partner terms</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
        <span className="text-tertiary">Monthly payout cycle</span>
      </div>
    </section>
  );
}
