import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../stores/authStore';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Brain, Database, Layers, ShieldAlert, TrendingUp, Users } from 'lucide-react';
import { orgApi } from '../../lib/orgApi';

function formatBytes(bytesStr: string) {
  const bytes = Number(bytesStr || 0);
  if (bytes >= 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function OrgOverview() {
  const organizationId = useAuthStore(state => state.organization?.id);
  const userId = useAuthStore(state => state.user?.id);
  const { data, isPending, refetch } = useQuery({
    queryKey: ['institute-overview', organizationId, userId],
    queryFn: ({ signal }) => orgApi.getOverview(signal),
  });
  if (isPending) return <p role="status" className="p-4 text-sm text-secondary">Loading institute dashboard…</p>;
  if (!data) return <div role="alert" className="desk-panel text-sm">Could not load the institute dashboard. <button className="font-medium text-accent underline" onClick={() => refetch()}>Retry</button></div>;

  const { organization: org, kpis, redFlagRadar } = data;
  const usedBytes = Number(org?.storageUsedBytes || 0);
  const limitBytes = Math.max(1, Number(org?.storageLimitBytes || 1));
  const storagePct = Math.min(100, Math.round((usedBytes / limitBytes) * 100));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-primary">
            {org?.name || 'Institute'} dashboard
          </h1>
          <p className="text-sm text-secondary mt-1">
            Institute code <span className="font-mono font-semibold text-primary">{org?.orgCode}</span> · Plan{' '}
            <span className="font-semibold text-accent">{org?.planType}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/app/org/students"
            className="inline-flex items-center gap-2 desk-primary min-h-11 rounded-lg px-4 py-2 text-sm font-semibold hover:opacity-90"
          >
            <Users className="w-4 h-4" />
            Manage students
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="min-w-0 rounded-xl border border-border bg-surface p-3 shadow-xs sm:p-4">
          <div className="flex items-center justify-between text-xs text-secondary">
            <span>Student seats</span>
            <Users className="w-4 h-4 text-accent" />
          </div>
          <p className="mt-2 text-2xl font-bold text-primary">
            {kpis.activeStudents} <span className="text-sm font-normal text-tertiary">/ {kpis.seatLimit}</span>
          </p>
          <p className="mt-1 text-xs text-tertiary">{kpis.activeStaff} / {kpis.staffLimit} staff active</p>
        </div>

        <div className="min-w-0 rounded-xl border border-border bg-surface p-3 shadow-xs sm:p-4">
          <div className="flex items-center justify-between text-xs text-secondary">
            <span>Average discipline</span>
            <TrendingUp className="w-4 h-4 text-success" />
          </div>
          <p className="mt-2 text-2xl font-bold text-primary">
            {kpis.avgDisciplineScore !== null ? `${kpis.avgDisciplineScore}/100` : '—'}
          </p>
          <p className="mt-1 text-xs text-tertiary">{kpis.activeTradersToday} active traders today</p>
        </div>

        <div className="min-w-0 rounded-xl border border-border bg-surface p-3 shadow-xs sm:p-4">
          <div className="flex items-center justify-between text-xs text-secondary">
            <span>Rule breaches today</span>
            <ShieldAlert className="w-4 h-4 text-danger" />
          </div>
          <p className="mt-2 text-2xl font-bold text-primary">{kpis.breachesToday}</p>
          <p className="mt-1 text-xs text-tertiary">Across {kpis.activeBatches} active batches</p>
        </div>

        <div className="min-w-0 rounded-xl border border-border bg-surface p-3 shadow-xs sm:p-4">
          <div className="flex items-center justify-between text-xs text-secondary">
            <span>Storage and AI</span>
            <Database className="w-4 h-4 text-info" />
          </div>
          <p className="mt-2 text-lg font-bold text-primary">
            {formatBytes(org?.storageUsedBytes || '0')} / {formatBytes(org?.storageLimitBytes || '0')}
          </p>
          <div className="mt-2 h-1.5 w-full rounded-full bg-surface-2 overflow-hidden">
            <div className="h-full bg-accent rounded-full" style={{ width: `${storagePct}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-tertiary flex items-center gap-1">
            <Brain className="w-3 h-3" /> AI Credits: {org?.aiCreditsUsed ?? 0} / {org?.aiCreditsLimit ?? 0}
          </p>
        </div>
      </div>

      {/* Red Flag Radar */}
      <div className="rounded-xl border border-border bg-surface-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-warning" />
            <div>
              <h2 className="text-base font-semibold text-primary">Students needing review</h2>
              <p className="text-xs text-secondary">
                Students ranked by today&apos;s risk breaches, critical behavioral tilt patterns, and inactivity.
              </p>
            </div>
          </div>
          <Link to="/app/org/batches" className="text-xs font-semibold text-accent hover:underline flex items-center gap-1">
            <Layers className="w-3.5 h-3.5" /> Batches & Rules
          </Link>
        </div>

        {redFlagRadar.length === 0 ? (
          <div className="p-8 text-center text-sm text-secondary">
            No students flagged for review today.
          </div>
        ) : (
          <div className="divide-y divide-border">
            {redFlagRadar.map((s) => (
              <div key={s.studentUserId} className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 hover:bg-surface-1/50">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-surface-2 text-primary">
                      {s.orgLoginId}
                    </span>
                    <span className="font-medium text-primary truncate">{s.fullName || s.orgLoginId}</span>
                    {s.batchNames.map((b) => (
                      <span key={b} className="text-[11px] px-2 py-0.5 rounded-full bg-accent/10 text-accent">
                        {b}
                      </span>
                    ))}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {s.flags.map((flag) => (
                      <span
                        key={flag}
                        className="text-[11px] font-medium px-2 py-0.5 rounded bg-danger/10 text-danger"
                      >
                        {flag.replaceAll('_', ' ')}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right text-xs">
                    <p className="text-secondary">
                      Avg Score:{' '}
                      <strong className="text-primary">
                        {s.avgDisciplineScore !== null ? `${s.avgDisciplineScore}/100` : '—'}
                      </strong>
                    </p>
                    <p className="text-tertiary">Breaches today: {s.ruleBreachesToday}</p>
                  </div>
                  <Link
                    to={`/app/org/students/${s.studentUserId}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-primary hover:bg-surface-2"
                  >
                    Coach <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
