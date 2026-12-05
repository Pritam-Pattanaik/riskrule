import { lazy, Suspense, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, BookOpen, CalendarDays, ChartNoAxesCombined, Plus, Receipt, Layers, Target, Wallet, Cable } from 'lucide-react';
import { useTradeStore } from '../stores/tradeStore';
import { useAuthStore } from '../stores/authStore';
import { useTradeStrategies } from '../hooks/useTradeStrategies';
import { computeCumulativePnl, computeCurrentStreak, computeDisciplineDistribution, computeStats, computeStrategyPnl, formatCurrency, formatPercent } from '../lib/analytics';
import { periods, periodBounds, inPeriod, tradeDate } from '../lib/tradePeriod';
import { notify } from '../lib/notify';
import { Skeleton } from '../components/ui/Skeleton';
import { ErrorBoundary } from '../components/ui/ErrorBoundary';
import RecentTrades from '../components/dashboard/RecentTrades';
import CalendarHeatmap from '../components/dashboard/CalendarHeatmap';
import GoalWidget from '../components/dashboard/GoalWidget';
import StrategyBar from '../components/dashboard/StrategyBar';
import DisciplineBreakdown from '../components/dashboard/DisciplineBreakdown';
import { BrokerOnboarding } from '../components/settings/brokers/BrokerOnboarding';
import SessionRisk from '../components/dashboard/SessionRisk';

const PnLCurve = lazy(() => import('../components/dashboard/PnLCurve'));
const TradeFormModal = lazy(() => import('../components/trade/TradeFormModal'));
const panel = 'desk-panel min-w-0';
const link = 'inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline';
const heading = 'text-base font-semibold text-primary';

export default function Dashboard() {
  const userId = useAuthStore(state => state.user?.id);
  const { trades, error, loading, loadedFor, fetchTrades, addTrade } = useTradeStore();
  const isTrader = useAuthStore(state => state.user?.role === 'USER');
  const [params, setParams] = useSearchParams();
  const [formOpen, setFormOpen] = useState(false);
  const selected = params.get('period') ?? 'week';
  const period = Object.hasOwn(periods, selected) ? selected as keyof typeof periods : 'week';
  const setPeriod = (value: string) => {
    const next = new URLSearchParams(params);
    next.set('period', value);
    setParams(next, { replace: true });
  };
  const now = new Date();
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const accountReady = !!userId && loadedFor === userId;
  const { bounds, filtered, closed, allClosed, stats, charges, scored, streak, curve, distribution,
    averageDiscipline, hasWinAndLoss, todayOpened, todayNet, needsNames } = useMemo(() => {
    const accountTrades = accountReady ? trades : [];
    const day = new Date(dayStart);
    const bounds = periodBounds(period, day);
    const today = periodBounds('today', day);
    const filtered = accountTrades.filter(t => inPeriod(tradeDate(t), bounds));
    const closed = filtered.filter(t => t.status !== 'OPEN');
    const allClosed = accountTrades.filter(t => t.status !== 'OPEN');
    const scored = filtered.filter(t => t.disciplineScore != null);
    return {
      bounds, filtered, closed, allClosed, scored, stats: computeStats(closed),
      charges: closed.reduce((sum, trade) => sum + trade.charges, 0),
      averageDiscipline: scored.length ? scored.reduce((sum, t) => sum + (t.disciplineScore ?? 0), 0) / scored.length : 0,
      curve: computeCumulativePnl(closed), distribution: computeDisciplineDistribution(scored),
      streak: computeCurrentStreak(closed.map(t => ({ ...t, date: tradeDate(t) }))),
      hasWinAndLoss: closed.some(t => t.status === 'WIN') && closed.some(t => t.status === 'LOSS'),
      todayOpened: accountTrades.filter(t => inPeriod(t.date, today)).length,
      todayNet: allClosed.reduce((sum, t) => inPeriod(tradeDate(t), today) ? sum + t.netPnl : sum, 0),
      needsNames: closed.some(t => !!t.strategyId && !t.strategyName),
    };
  }, [accountReady, trades, period, dayStart]);
  const catalog = useTradeStrategies(needsNames);
  const strategies = useMemo(() => {
    const strategyNames = new Map(catalog.data?.map(s => [s.id, s.name]));
    return computeStrategyPnl(closed.map(t => ({
      ...t, strategyName: t.strategyName || (t.strategyId ? strategyNames.get(t.strategyId) ?? 'Assigned strategy' : undefined),
    })));
  }, [closed, catalog.data]);
  const hasTrades = accountReady && trades.length > 0;
  const waiting = !accountReady || (loading && !hasTrades);
  const dateLabel = now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const ledger = '/app/trades?date=' + period;

  return (
    <main className="dashboard-overview flex w-full flex-col gap-5 text-primary">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Trading dashboard</h1>
          <p className="mt-2 flex items-center gap-2 text-sm text-secondary"><CalendarDays size={15} aria-hidden="true" />{dateLabel}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isTrader && userId ? <BrokerOnboarding key={userId} userId={userId} /> : <Link to="/app/settings?tab=brokers" className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-primary/15 bg-surface px-3 text-sm font-medium hover:bg-surface-1"><Cable size={16} />Brokers</Link>}
          <button onClick={() => setFormOpen(true)} disabled={waiting} className="desk-primary inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:opacity-50"><Plus size={17} />Log trade</button>
        </div>
      </header>

      {accountReady && error && <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-danger/30 bg-surface p-4 text-sm">
        <span>{hasTrades ? 'Could not refresh trades. Showing the last loaded figures.' : 'Could not load your trades.'}</span>
        <button className={link} onClick={fetchTrades} disabled={loading}>Retry</button>
      </div>}
      {waiting ? <div role="status" aria-label="Loading dashboard"><Skeleton className="h-72 w-full rounded-xl" /></div> : (!error || hasTrades) && <>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <h2 className="text-lg font-semibold">Performance review</h2>
          <div role="group" aria-label="Performance period" className="flex max-w-full flex-wrap gap-1 rounded-lg border border-primary/10 bg-surface p-1">
            {Object.entries(periods).map(([key, label]) => <button key={key} aria-pressed={period === key} onClick={() => setPeriod(key)}
              className={'min-h-10 rounded-md px-2.5 text-xs font-medium sm:px-3 ' + (period === key ? 'bg-accent/10 text-accent' : 'text-secondary hover:bg-surface-1')}>{label}</button>)}
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: 'Net P&L', icon: Wallet, value: closed.length ? `${stats.totalPnl > 0 ? '+' : ''}${formatCurrency(stats.totalPnl)}` : '—', ink: stats.totalPnl < 0 ? 'text-danger' : 'text-accent', iconStyle: 'bg-accent/10 text-accent' },
            { label: 'Closed trades', icon: Layers, value: closed.length, ink: 'text-primary', iconStyle: 'bg-surface-1 text-secondary' },
            { label: 'Win rate', icon: Target, value: closed.length ? formatPercent(stats.winRate) : '—', ink: 'text-primary', iconStyle: 'bg-success/10 text-success' },
            { label: 'Charges', icon: Receipt, value: closed.length ? formatCurrency(charges) : '—', ink: 'text-primary', iconStyle: 'bg-surface-1 text-secondary' },
          ].map(({ label, icon: Icon, value, ink, iconStyle }) => <div key={label} className="min-w-0 rounded-xl border border-border bg-surface p-3 shadow-xs sm:p-4">
            <dt className="flex items-center gap-2 text-xs font-medium text-secondary sm:text-sm">
              <span className={'grid size-8 shrink-0 place-items-center rounded-lg ' + iconStyle}><Icon size={16} aria-hidden="true" /></span>{label}
            </dt>
            <dd className={'mt-2 break-words text-2xl font-semibold tracking-tight tabular-nums ' + ink}>{value}</dd>
          </div>)}
        </dl>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(240px,1fr)]">
          <section className={panel} aria-labelledby="pnl-title">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <h2 id="pnl-title" className="text-base font-semibold">Cumulative net P&amp;L</h2>
              <Link to="/app/analytics" className={link}>Analytics <ArrowUpRight size={15} /></Link>
            </div>
            {closed.length ? <div className="mt-4 h-48 sm:h-56"><ErrorBoundary><Suspense fallback={<Skeleton className="h-full w-full" />}><PnLCurve data={curve} /></Suspense></ErrorBoundary></div>
              : <div className="my-4 flex min-h-40 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-primary/15 bg-surface-1 px-4 text-center">
                <ChartNoAxesCombined size={22} className="text-accent" />
                <p className="text-sm font-semibold">{hasTrades ? 'No closed trades in this period' : 'See your cumulative returns'}</p>
                {!hasTrades ? <p className="max-w-xs text-xs leading-5 text-secondary">Your chart appears after you log a completed trade or import fills from a broker.</p>
                  : period !== 'all' && <button className={link} onClick={() => setPeriod('all')}>View all time <ArrowRight size={14} /></button>}
              </div>}
            <p className="mt-4 border-t border-border pt-3 text-sm text-secondary">Average win / loss <span className="ml-2 font-medium tabular-nums text-primary">{hasWinAndLoss ? stats.avgRR.toFixed(2) + '×' : '—'}</span></p>
          </section>
          <SessionRisk userId={userId!} opened={todayOpened} net={todayNet} />
          <section className={panel}><div className="mb-2 flex items-baseline justify-between gap-2"><h2 className={heading}>Recent trades</h2><Link className={link} to={ledger}>View trades <ArrowRight size={15} /></Link></div>
            <RecentTrades trades={filtered} period={period} /></section>
          <section className={panel}><div className="mb-4 flex items-baseline justify-between gap-2"><h2 className={heading}>Discipline</h2><span className="text-sm text-secondary">{scored.length ? averageDiscipline.toFixed(1) + ' / 5 average' : 'Unrated'}</span></div>
            <DisciplineBreakdown data={distribution} />
            {streak.count > 0 && <p className="mt-4 border-t border-primary/10 pt-3 text-xs text-secondary">Latest streak in period · {streak.count} {streak.type === 'WIN' ? 'profitable' : 'losing'} trading {streak.count === 1 ? 'day' : 'days'}</p>}
          </section>
          <section className={panel}><div className="mb-4 flex items-baseline justify-between gap-2"><h2 className={heading}>Strategy performance</h2><Link className={link} to="/app/strategies">Strategies <ArrowUpRight size={15} /></Link></div>
            {catalog.isError && needsNames ? <button className={link} onClick={() => catalog.refetch()}>Retry loading strategy names</button> : <StrategyBar data={strategies} />}</section>
          <GoalWidget />
          <section className={panel}><CalendarHeatmap trades={allClosed} /></section>
          <section className={panel}><div className="mb-2 flex items-center gap-2"><BookOpen className="text-accent" size={18} /><h2 className={heading}>Trading journal</h2></div>
            <p className="mb-4 text-sm text-secondary">Record your market bias, watchlist and session reflection.</p><Link to="/app/journal" className={link}>Open journal <ArrowRight size={15} /></Link></section>
        </div>
      </>}
      {formOpen && <Suspense fallback={<p role="status">Opening trade form…</p>}><TradeFormModal isOpen onClose={() => setFormOpen(false)} onSave={async trade => {
        await addTrade(trade);
        if (!inPeriod(tradeDate(trade), bounds)) setPeriod('all');
        notify.success('Trade logged');
      }} /></Suspense>}
    </main>
  );
}
