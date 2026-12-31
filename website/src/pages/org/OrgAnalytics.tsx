import { useQuery } from '@tanstack/react-query';
import { Award, AlertCircle } from 'lucide-react';
import { orgApi } from '../../lib/orgApi';
import { useAuthStore } from '../../stores/authStore';
import { DashboardHeading, DashboardRefresh, DashboardState } from '../../components/dashboard/DashboardParts';

export default function OrgAnalytics() {
  const organization = useAuthStore((state) => state.organization);
  const userId = useAuthStore((state) => state.user?.id);
  const analytics = useQuery({
    queryKey: ['institute-analytics', organization?.id, userId, organization?.role],
    queryFn: ({ signal }) => orgApi.getAnalytics(signal),
  });
  const data = analytics.data;

  return (
    <div className="space-y-6">
      <DashboardHeading title="Institute insights" description="Review recurring mistakes and student discipline."
        actions={<DashboardRefresh busy={analytics.isFetching} refresh={() => void analytics.refetch()} />} />
      {analytics.isPending && <DashboardState message="Loading institute insights…" pending />}
      {analytics.isError && <DashboardState message="Could not refresh institute insights." retry={() => void analytics.refetch()} />}

      {data && <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-surface-0 p-5 space-y-3">
          <h2 className="text-base font-semibold text-primary flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-warning" /> Top Academy Mistakes
          </h2>
          {data?.topMistakes?.length ? (
            <div className="space-y-2">
              {data.topMistakes.map((m) => (
                <div key={m.mistake} className="flex items-center justify-between rounded-lg bg-surface-1 px-3 py-2 text-sm">
                  <span className="text-primary">{m.mistake}</span>
                  <span className="font-mono font-semibold text-warning">{m.count}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-secondary">No tagged mistakes recorded yet.</p>
          )}
        </div>

        <div className="rounded-xl border border-border bg-surface-0 p-5 space-y-3">
          <h2 className="text-base font-semibold text-primary flex items-center gap-2">
            <Award className="w-4 h-4 text-accent" /> Discipline Leaderboard
          </h2>
          {!data?.leaderboardEnabled ? (
            <p className="text-sm text-secondary">
              Leaderboard is currently disabled. Owners can enable it in Teachers &amp; Staff Governance.
            </p>
          ) : data.leaderboard.length === 0 ? (
            <p className="text-sm text-secondary">No scored trades yet.</p>
          ) : (
            <div className="space-y-2">
              {data.leaderboard.map((row, idx) => (
                <div key={row.orgLoginId} className="flex items-center justify-between rounded-lg bg-surface-1 px-3 py-2 text-sm">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs text-tertiary">#{idx + 1}</span>
                    <span className="font-medium text-primary">{row.fullName || row.orgLoginId}</span>
                    <span className="font-mono text-xs text-tertiary">{row.orgLoginId}</span>
                  </div>
                  <span className="font-mono font-semibold text-success">{row.avgDisciplineScore}/100</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>}
    </div>
  );
}
