import { lazy, Suspense, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, ArrowUpRight, Brain, Building2, IndianRupee, Link2, TrendingUp, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ChartData } from './AdminOverviewTrends';
import { useAuthStore } from '../../stores/authStore';
import { api } from '../../lib/api';
import { DashboardHeading, DashboardRefresh, DashboardState, dashboardControl, dashboardPanel } from '../../components/dashboard/DashboardParts';

interface Stats {
  totalUsers: number;
  totalTrades: number;
  totalPnl: number;
  activeBrokers: number;
  aiInsights: number;
  userGrowth: number | null;
  tradeGrowth: number | null;
}

interface ActivityItem {
  id: string;
  type: string;
  description: string;
  timestamp: string;
  userId: string;
  userName: string | null;
}

const AdminOverviewTrends = lazy(() => import('./AdminOverviewTrends'));
const periods = ['daily', 'weekly', 'monthly'] as const;
const periodLabels = { daily: 'Daily', weekly: 'Weekly', monthly: 'Monthly' };
const periodWindows = { daily: '30 days', weekly: '12 weeks', monthly: '12 months' };
const number = new Intl.NumberFormat('en-IN');
const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const activityDate = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' });

export default function AdminOverview() {
  const [period, setPeriod] = useState<typeof periods[number]>('daily');
  const userId = useAuthStore((state) => state.user?.id);
  const stats = useQuery({
    queryKey: ['admin-overview-stats', userId],
    queryFn: ({ signal }) => api.get<Stats>('/admin/stats', signal),
  });
  const activity = useQuery({
    queryKey: ['admin-overview-activity', userId],
    queryFn: ({ signal }) => api.get<{ activity: ActivityItem[] }>('/admin/stats/activity', signal),
  });
  const charts = useQuery({
    queryKey: ['admin-overview-charts', userId, period],
    queryFn: ({ signal }) => api.get<ChartData>('/admin/stats/charts?period=' + period, signal),
  });
  const refreshing = stats.isFetching || charts.isFetching || activity.isFetching;
  const metrics = stats.data && [
    { name: 'Accounts', value: number.format(stats.data.totalUsers), change: stats.data.userGrowth, icon: Users },
    { name: 'Trades', value: number.format(stats.data.totalTrades), change: stats.data.tradeGrowth, icon: TrendingUp },
    { name: 'Net trading P&L', value: rupees.format(stats.data.totalPnl), icon: IndianRupee },
    { name: 'Active broker connections', value: number.format(stats.data.activeBrokers), icon: Link2 },
    { name: 'AI insights', value: number.format(stats.data.aiInsights), icon: Brain },
  ];

  return (
    <div className="space-y-6">
      <DashboardHeading title="Platform overview" description="Monitor account growth, trading activity, and platform usage."
        actions={<>
          <Link to="/app/admin/organizations" className={dashboardControl}><Building2 size={16} aria-hidden="true" /> Organizations</Link>
          <DashboardRefresh busy={refreshing} refresh={() => void Promise.all([stats.refetch(), charts.refetch(), activity.refetch()])} />
        </>} />

      {stats.isPending && <DashboardState message="Loading platform metrics…" pending />}
      {stats.isError && <DashboardState message="Could not refresh platform metrics." retry={() => void stats.refetch()} />}
      {metrics && <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {metrics.map(({ name, value, change, icon: Icon }) => (
          <div key={name} className={dashboardPanel + ' space-y-2 p-4'}>
            <dt className="flex items-start justify-between gap-2 text-sm text-secondary">{name}<Icon size={16} aria-hidden="true" className="shrink-0 text-accent" /></dt>
            <dd className="break-words text-xl font-semibold tabular-nums">{value}</dd>
            {change != null && <dd className={'text-xs ' + (change < 0 ? 'text-danger' : 'text-success')}>
              {change > 0 ? '+' : ''}{change}% vs. preceding 30 days
            </dd>}
          </div>
        ))}
      </dl>}

      <section aria-labelledby="trends-heading" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="trends-heading" className="text-lg font-semibold">Platform trends</h2>
            <p className="text-xs text-secondary">{periodWindows[period]} · UTC</p>
          </div>
          <div role="group" aria-label="Chart period" className="flex flex-wrap gap-2">
            {periods.map((value) => <button type="button" key={value} aria-pressed={period === value} onClick={() => setPeriod(value)}
              className={dashboardControl + (period === value ? ' border-accent/40 text-accent' : '')}>{periodLabels[value]}</button>)}
          </div>
        </div>
        {charts.isPending && <DashboardState message="Loading trends…" pending />}
        {charts.isError && <DashboardState message="Could not refresh trends." retry={() => void charts.refetch()} />}
        {charts.data && <Suspense fallback={<DashboardState message="Rendering trends…" pending />}>
          <AdminOverviewTrends data={charts.data} monthly={period === 'monthly'} />
        </Suspense>}
      </section>

      <section aria-labelledby="activity-heading" className={dashboardPanel + ' space-y-3 p-4'}>
        <h2 id="activity-heading" className="flex items-center gap-2 text-lg font-semibold"><Activity size={18} aria-hidden="true" /> Recent activity</h2>
        {activity.isPending && <DashboardState message="Loading activity…" pending />}
        {activity.isError && <DashboardState message="Could not refresh activity." retry={() => void activity.refetch()} />}
        {activity.data?.activity.length === 0 && <p className="text-sm text-secondary">No recent activity.</p>}
        <ul className="divide-y divide-border">
          {activity.data?.activity.map((item) => (
            <li key={item.type + ':' + item.id}>
              <Link to={'/app/admin/users/' + item.userId} className="flex items-center justify-between gap-3 rounded-lg px-2 py-3 hover:bg-surface-2">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{item.userName ?? 'Unnamed account'}</span>
                  <span className="text-xs text-secondary">{item.description} · {activityDate.format(new Date(item.timestamp))}</span>
                </span>
                <ArrowUpRight size={16} aria-hidden="true" className="shrink-0 text-secondary" />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
