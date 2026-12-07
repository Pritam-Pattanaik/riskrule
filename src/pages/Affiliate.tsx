import { useEffect, useState } from 'react';
import { Crown, MousePointerClick, RefreshCw, TrendingUp, Users, Wallet } from 'lucide-react';
import { useAuthStore } from '../stores/authStore';
import { useAffiliateStore } from '../stores/affiliateStore';
import { Skeleton } from '../components/ui/Skeleton';
import ReferralShareCard from '../components/affiliate/ReferralShareCard';
import ProviderPayoutOverview from '../components/affiliate/ProviderPayoutOverview';
import PayoutHistoryTable from '../components/affiliate/PayoutHistoryTable';
import TermsModal from '../components/affiliate/TermsModal';
import ReferralQRCodeCard from '../components/affiliate/ReferralQRCodeCard';
import CommissionCalculator from '../components/affiliate/CommissionCalculator';
import PlanUpgradeSection from '../components/billing/PlanUpgradeSection';

export default function Affiliate() {
  const owner = useAuthStore((s) => s.user?.id);
  const {
    loadedFor,
    error,
    loading,
    fetchStats,
    referralLink,
    referralCode,
    updateCustomCode,
    referredUsers,
    metrics,
    payouts,
  } = useAffiliateStore();
  const [terms, setTerms] = useState(false);

  useEffect(() => {
    if (owner) void fetchStats();
  }, [owner, fetchStats]);

  const kpis = [
    {
      label: 'Total earnings',
      icon: Wallet,
      value: `₹${metrics.totalEarnings.toLocaleString('en-IN')}`,
      ink: 'text-accent',
      iconStyle: 'bg-accent/10 text-accent',
    },
    {
      label: 'Available balance',
      icon: TrendingUp,
      value: `₹${metrics.availableBalance.toLocaleString('en-IN')}`,
      ink: 'text-primary',
      iconStyle: 'bg-success/10 text-success',
    },
    {
      label: 'Signups & clicks',
      icon: MousePointerClick,
      value: `${metrics.signups} (${metrics.clicks} clicks)`,
      ink: 'text-primary',
      iconStyle: 'bg-surface-1 text-secondary',
    },
    {
      label: 'Plan upgrades',
      icon: Crown,
      value: String(metrics.conversions),
      ink: 'text-primary',
      iconStyle: 'bg-surface-1 text-secondary',
    },
  ];

  return (
    <main className="flex w-full flex-col gap-5 text-primary">
      {/* Page Header matching Dashboard.tsx */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1>Referrals &amp; Plans</h1>
          <p className="desk-description">
            Share your referral link, track trader upgrades, and manage your RiskRule subscription.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="desk-button" onClick={() => setTerms(true)}>
            Partner terms
          </button>
          <button
            type="button"
            className="desk-button inline-flex items-center gap-2"
            disabled={loading}
            onClick={fetchStats}
          >
            <RefreshCw size={15} className={loading ? 'animate-spin' : undefined} aria-hidden="true" />
            {loading ? 'Refreshing…' : 'Refresh'}
          </button>
        </div>
      </header>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-danger/30 bg-surface p-4 text-sm">
          <span>Could not refresh your referral account. Try again.</span>
          <button type="button" className="desk-link" onClick={fetchStats} disabled={loading}>
            Retry
          </button>
        </div>
      )}

      {owner && loadedFor === owner ? (
        <>
          {/* KPI Strip matching Dashboard.tsx */}
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {kpis.map(({ label, icon: Icon, value, ink, iconStyle }) => (
              <div key={label} className="min-w-0 rounded-xl border border-border bg-surface p-3 shadow-xs sm:p-4">
                <dt className="flex items-center gap-2 text-xs font-medium text-secondary sm:text-sm">
                  <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${iconStyle}`}>
                    <Icon size={16} aria-hidden="true" />
                  </span>
                  {label}
                </dt>
                <dd className={`mt-2 break-words text-2xl font-semibold tracking-tight tabular-nums ${ink}`}>
                  {value}
                </dd>
              </div>
            ))}
          </dl>

          {/* Referral Share & Payout Row */}
          <div className="grid items-stretch gap-5 xl:grid-cols-2">
            <ReferralShareCard
              referralCode={referralCode}
              referralLink={referralLink}
              onUpdateCode={updateCustomCode}
            />
            <ProviderPayoutOverview />
          </div>

          {referralLink && (
            <details className="desk-panel">
              <summary className="cursor-pointer text-sm font-semibold text-primary">Share by QR code</summary>
              <div className="max-w-xs pt-3">
                <ReferralQRCodeCard referralLink={referralLink} />
              </div>
            </details>
          )}

          {/* Plan Pricing, Partner Commission Per Upgrade & Direct Account Upgrade */}
          <PlanUpgradeSection
            title="Plan pricing & account upgrade"
            subtitle="Transparent INR plan pricing, 20% partner reward per referral upgrade, and direct Razorpay checkout."
            showPartnerRewards
            showPaymentHistory={false}
            onUpgraded={() => {
              void fetchStats();
            }}
          />

          {/* Commission Estimator & Referred Traders */}
          <div className={referredUsers && referredUsers.length > 0 ? 'grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]' : undefined}>
            <CommissionCalculator onOpenTerms={() => setTerms(true)} />

            {referredUsers && referredUsers.length > 0 && (
              <section className="desk-panel space-y-4">
                <header className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent/10 text-accent">
                      <Users size={16} aria-hidden="true" />
                    </span>
                    <div>
                      <h2 className="text-base font-semibold text-primary">Referred traders</h2>
                      <p className="text-xs text-secondary">
                        Traders who joined RiskRule using your referral link.
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full border border-border bg-surface-1 px-2.5 py-0.5 text-xs font-medium tabular-nums text-secondary">
                    {referredUsers.length} referrals
                  </span>
                </header>

                <div className="overflow-x-auto">
                  <table className="desk-table w-full text-left text-sm">
                    <thead>
                      <tr>
                        <th className="p-2">Trader</th>
                        <th className="p-2">Email</th>
                        <th className="p-2">Joined</th>
                        <th className="p-2">Plan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {referredUsers.map((trader) => {
                        const isPaid = trader.plan === 'PRO' || trader.plan === 'ELITE';
                        return (
                          <tr key={trader.id} className="border-t border-border">
                            <td className="p-2 font-medium text-primary">{trader.name}</td>
                            <td className="p-2 font-mono text-xs text-secondary">{trader.email}</td>
                            <td className="p-2 text-secondary">{trader.joinedAt}</td>
                            <td className="p-2">
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                                  isPaid
                                    ? 'border-accent/30 bg-accent/10 text-accent'
                                    : 'border-border bg-surface-1 text-secondary'
                                }`}
                              >
                                {isPaid && <Crown className="h-2.5 w-2.5" aria-hidden="true" />}
                                <span>{trader.plan}</span>
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </div>

          <PayoutHistoryTable payouts={payouts} />
          <TermsModal isOpen={terms} onClose={() => setTerms(false)} />
        </>
      ) : (
        !error && (
          <div className="space-y-5">
            <div role="status" aria-label="Loading referral account">
              <Skeleton className="h-44 w-full rounded-xl" />
            </div>
            <PlanUpgradeSection
              title="Plan pricing & account upgrade"
              subtitle="Compare RiskRule plans and upgrade via Razorpay."
              showPartnerRewards
              showPaymentHistory={false}
            />
          </div>
        )
      )}
    </main>
  );
}
