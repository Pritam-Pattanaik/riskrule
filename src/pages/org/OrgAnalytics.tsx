import { useEffect, useState } from 'react';
import { Award, AlertCircle } from 'lucide-react';
import { orgApi } from '../../lib/orgApi';

export default function OrgAnalytics() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    orgApi
      .getAnalytics()
      .then(setData)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-6 text-sm text-secondary">Loading academy insights...</div>;

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-primary">Academy Behavioral Insights</h1>
        <p className="text-sm text-secondary">
          Identify recurring mistakes across batches and recognize top disciplined traders.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-border bg-surface-0 p-5 space-y-3">
          <h2 className="text-base font-semibold text-primary flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-warning" /> Top Academy Mistakes
          </h2>
          {data?.topMistakes?.length ? (
            <div className="space-y-2">
              {data.topMistakes.map((m: any) => (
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
              {data.leaderboard.map((row: any, idx: number) => (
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
      </div>
    </div>
  );
}
