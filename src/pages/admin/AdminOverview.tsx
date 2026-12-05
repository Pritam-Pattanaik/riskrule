import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../stores/authStore';
import { Users, TrendingUp, IndianRupee, Link, Brain, ArrowUpRight, ArrowDownRight, Activity, Clock } from 'lucide-react';
import { LineChart, BarChart, Line, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { api } from '../../lib/api';
import { SkeletonCard, SkeletonChart } from '../../components/admin/SkeletonLoader';

interface Stats {
  totalUsers: number;
  totalTrades: number;
  totalPnl: number;
  activeBrokers: number;
  aiInsights: number;
  userGrowth: number;
  tradeGrowth: number;
}

interface ChartData {
  userSignups: { date: string; count: number }[];
  tradeVolume: { date: string; count: number; pnl: number }[];
}

interface ActivityItem {
  type: string;
  description: string;
  timestamp: string;
  userId: string;
  userName: string;
}

const kpiConfig = [
  { key: 'totalUsers', label: 'Total Users', icon: Users, prefix: '', suffix: '', decimals: 0, color: 'text-accent', bg: 'bg-accent/10', growthKey: 'userGrowth' },
  { key: 'totalTrades', label: 'Total Trades', icon: TrendingUp, prefix: '', suffix: '', decimals: 0, color: 'text-accent', bg: 'bg-accent/10', growthKey: 'tradeGrowth' },
  { key: 'totalPnl', label: 'Net P&L', icon: IndianRupee, prefix: '₹', suffix: '', decimals: 2, color: 'text-success', bg: 'bg-success/10', growthKey: null },
  { key: 'activeBrokers', label: 'Active Brokers', icon: Link, prefix: '', suffix: '', decimals: 0, color: 'text-secondary', bg: 'bg-surface-1', growthKey: null },
  { key: 'aiInsights', label: 'AI Insights', icon: Brain, prefix: '', suffix: '', decimals: 0, color: 'text-secondary', bg: 'bg-surface-1', growthKey: null },
] as const;

const periods = ['daily', 'weekly', 'monthly'] as const;

export default function AdminOverview() {
  const [period, setPeriod] = useState<typeof periods[number]>('daily');
  const userId = useAuthStore(state => state.user?.id);
  const statsQuery = useQuery({
    queryKey: ['admin-overview-stats', userId],
    queryFn: ({ signal }) => api.get<Stats>('/admin/stats', signal),
  });
  const activityQuery = useQuery({
    queryKey: ['admin-overview-activity', userId],
    queryFn: ({ signal }) => api.get<{ activities: ActivityItem[] }>('/admin/stats/activity', signal),
  });
  const chartQuery = useQuery({
    queryKey: ['admin-overview-charts', userId, period],
    queryFn: ({ signal }) => api.get<ChartData>(`/admin/stats/charts?period=${period}`, signal),
  });
  const stats = statsQuery.data;
  const activities = activityQuery.data?.activities ?? [];
  const chartData = chartQuery.data;
  const chartLoading = chartQuery.isPending;

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'signup': return <Users className="w-4 h-4 text-accent" />;
      case 'trade': return <TrendingUp className="w-4 h-4 text-success" />;
      case 'ai_insight': return <Brain className="w-4 h-4 text-accent" />;
      default: return <Activity className="w-4 h-4 text-secondary" />;
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="break-words text-2xl font-semibold tabular-nums text-primary">Admin dashboard</h1>
          <p className="text-secondary text-sm mt-1">Platform analytics and key metrics</p>
        </div>
        <div className="flex items-center gap-2 text-secondary text-sm">
          {statsQuery.dataUpdatedAt > 0 && <><Clock className="w-4 h-4" /><span>Updated {new Date(statsQuery.dataUpdatedAt).toLocaleTimeString()}</span></>}
        </div>
      </div>

      {statsQuery.isError && (
        <div className="bg-danger/10 border border-danger/50 text-danger p-4 rounded-lg">
          Could not load platform metrics. <button className="underline" onClick={() => statsQuery.refetch()}>Retry</button>
        </div>
      )}

      {/* KPI Cards */}
      {statsQuery.isPending ? (
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => <SkeletonCard key={i} />)}
        </div>
      ) : stats && (
        <div
          className="grid grid-cols-2 gap-3 xl:grid-cols-5"
        >
          {kpiConfig.map((kpi) => {
            const Icon = kpi.icon;
            const val = stats[kpi.key];
            const growth = kpi.growthKey ? stats[kpi.growthKey] : null;
            return (
              <div key={kpi.key} className="min-w-0 rounded-xl border border-border bg-surface p-3 shadow-xs sm:p-4">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <span className="text-secondary text-sm font-medium">{kpi.label}</span>
                  <div className={`${kpi.bg} ${kpi.color} shrink-0 rounded-lg p-2`}>
                    <Icon className="w-4 h-4" />
                  </div>
                </div>
                <div className="text-2xl font-bold text-primary">
                  {kpi.prefix}{val.toLocaleString('en-IN', { minimumFractionDigits: kpi.decimals, maximumFractionDigits: kpi.decimals })}
                </div>
                {growth !== null && (
                  <div className={`flex items-center gap-1 mt-2 text-xs font-medium ${growth >= 0 ? 'text-success' : 'text-danger'}`}>
                    {growth >= 0 ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                    <span>{Math.abs(growth)}% from last period</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Period Selector + Charts */}
      <div role="group" aria-label="Chart period" className="flex flex-wrap items-center gap-2">
        <span className="text-secondary text-sm mr-2">Period</span>
        {periods.map((p) => (
          <button
            key={p}
            aria-pressed={period === p}
            onClick={() => setPeriod(p)}
            className={`min-h-10 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              period === p
                ? 'bg-accent/10 text-accent'
                : 'bg-surface border border-border text-secondary hover:text-primary hover:bg-surface-1'
            }`}
          >
            {p.charAt(0).toUpperCase() + p.slice(1)}
          </button>
        ))}
      </div>

      {chartQuery.isError && <div role="alert" className="desk-panel text-sm">Could not load charts. <button onClick={() => chartQuery.refetch()} className="text-accent underline">Retry</button></div>}
      {!chartQuery.isError && <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* User Signups Chart */}
        {chartLoading ? <SkeletonChart /> : (
          <div className="min-w-0 rounded-xl border border-border bg-surface p-4 sm:p-5">
            <h3 className="text-primary font-semibold mb-4">User Signups</h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={chartData?.userSignups || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--color-border-rgb) / 0.1)" />
                <XAxis dataKey="date" tick={{ fill: 'rgb(var(--color-text-secondary))', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'rgb(var(--color-text-secondary))', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: 'rgb(var(--color-surface))', border: '1px solid rgb(var(--color-border-rgb) / 0.15)', borderRadius: 'var(--radius-lg)', color: 'rgb(var(--color-text-primary))' }}
                  itemStyle={{ color: 'rgb(var(--color-text-primary))' }}
                  labelStyle={{ color: 'rgb(var(--color-text-secondary))' }}
                />
                <Line type="monotone" dataKey="count" stroke="rgb(var(--color-accent))" strokeWidth={2} dot={{ fill: 'rgb(var(--color-accent))', r: 4 }} activeDot={{ r: 6 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Trade Volume Chart */}
        {chartLoading ? <SkeletonChart /> : (
          <div className="min-w-0 rounded-xl border border-border bg-surface p-4 sm:p-5">
            <h3 className="text-primary font-semibold mb-4">Trade Volume</h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={chartData?.tradeVolume || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--color-border-rgb) / 0.1)" />
                <XAxis dataKey="date" tick={{ fill: 'rgb(var(--color-text-secondary))', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'rgb(var(--color-text-secondary))', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ backgroundColor: 'rgb(var(--color-surface))', border: '1px solid rgb(var(--color-border-rgb) / 0.15)', borderRadius: 'var(--radius-lg)', color: 'rgb(var(--color-text-primary))' }}
                  itemStyle={{ color: 'rgb(var(--color-text-primary))' }}
                  labelStyle={{ color: 'rgb(var(--color-text-secondary))' }}
                />
                <Bar dataKey="count" fill="rgb(var(--color-accent))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>}

      {/* Recent Activity */}
      <div className="min-w-0 rounded-xl border border-border bg-surface p-4 sm:p-5">
        <h3 className="text-primary font-semibold mb-4 flex items-center gap-2">
          <Activity className="w-5 h-5 text-accent" />
          Recent Activity
        </h3>
        {activityQuery.isError ? <p role="alert">Could not load activity. <button onClick={() => activityQuery.refetch()} className="text-accent underline">Retry</button></p> : activityQuery.isPending ? (
          <div className="space-y-4 animate-pulse">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-4">
                <div className="w-8 h-8 bg-surface-1 rounded-full"></div>
                <div className="flex-1">
                  <div className="h-4 bg-surface-1 rounded w-3/4 mb-1"></div>
                  <div className="h-3 bg-surface-1 rounded w-1/3"></div>
                </div>
              </div>
            ))}
          </div>
        ) : activities.length === 0 ? (
          <p className="text-secondary text-center py-8">No recent activity</p>
        ) : (
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {activities.map((activity, i) => (
              <div key={i} className="flex items-start gap-3 p-3 rounded-lg hover:bg-surface-1 transition-colors">
                <div className="w-8 h-8 rounded-full bg-surface-1 flex items-center justify-center flex-shrink-0 mt-0.5">
                  {getActivityIcon(activity.type)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-primary text-sm">
                    <span className="font-medium">{activity.userName}</span>{' '}
                    <span className="text-secondary">{activity.description}</span>
                  </p>
                  <p className="text-secondary text-xs mt-0.5">
                    {new Date(activity.timestamp).toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
