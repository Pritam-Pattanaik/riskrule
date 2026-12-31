import { useQuery } from '@tanstack/react-query';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Building2, Download, FileText, Lock, ShieldCheck } from 'lucide-react';
import { orgApi, type MentorReview } from '../../lib/orgApi';
import { useAuthStore } from '../../stores/authStore';

export default function StudentOrgHub() {
  const { organization, user } = useAuthStore();
  const [searchParams] = useSearchParams();
  const tradeId = searchParams.get('trade');
  const isStudent = Boolean(user?.id && organization?.role === 'STUDENT');
  const scope = [organization?.id, user?.id];
  const detailQuery = useQuery({
    queryKey: ['institute-student', ...scope],
    queryFn: ({ signal }) => orgApi.getStudentDetail(user!.id, signal),
    enabled: isStudent,
    staleTime: 0,
  });
  const assetsQuery = useQuery({
    queryKey: ['institute-assets', ...scope],
    queryFn: ({ signal }) => orgApi.listVaultAssets(undefined, undefined, signal),
    enabled: isStudent,
  });
  const reviewsQuery = useQuery({
    queryKey: ['institute-trade-reviews', ...scope, tradeId],
    queryFn: ({ signal }) => orgApi.getTradeMentorReviews(tradeId!, signal),
    enabled: isStudent && Boolean(tradeId),
    staleTime: 0,
  });
  const detail = detailQuery.data;
  const assets = assetsQuery.data?.assets ?? [];
  const recentTrades: { id: string; symbol: string; date: string; mentorReviews: MentorReview[] }[] = detail?.trades ?? [];
  const reviewedTrades = recentTrades.filter((trade) => trade.mentorReviews.length > 0);

  async function openAsset(assetId: string) {
    try {
      const { downloadUrl } = await orgApi.getVaultAssetUrl(assetId);
      window.open(downloadUrl, '_blank', 'noopener,noreferrer');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Could not open resource');
    }
  }

  if (!isStudent) return <Navigate to="/app" replace />;

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-primary flex items-center gap-2">
            <Building2 className="w-6 h-6 text-accent" /> {organization?.name} — Student Hub
          </h1>
          <p className="text-sm text-secondary">
            ID <span className="font-mono font-semibold text-primary">{organization?.orgLoginId}</span> · Batch Risk Rules &amp; Study Vault
          </p>
        </div>
        <div className="rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-xs text-success flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          Broker API keys are encrypted &amp; private; mentors see synced analytics only.
        </div>
      </div>

      <section className="rounded-xl border border-border bg-surface-0 p-4 space-y-3" aria-labelledby="mentor-feedback">
        <h2 id="mentor-feedback" className="text-sm font-semibold text-primary">Mentor feedback</h2>
        {tradeId ? (
          <>
            <Link to="/app/institute" className="text-xs text-accent underline">All recent feedback</Link>
            {reviewsQuery.isPending && <p role="status" className="text-sm text-secondary">Loading feedback…</p>}
            {reviewsQuery.isError && <p role="alert" className="text-sm text-secondary">
              Could not load feedback for this trade.{' '}
              <button type="button" onClick={() => void reviewsQuery.refetch()} className="text-accent underline">Retry</button>
            </p>}
            {reviewsQuery.data && (
              <>
                <h3 className="text-sm font-semibold text-primary">{reviewsQuery.data.trade.symbol}</h3>
                {reviewsQuery.data.reviews.length === 0 && <p className="text-sm text-secondary">No feedback on this trade yet.</p>}
                {reviewsQuery.data.reviews.map((review) => (
                  <article key={review.id} className="rounded-lg border border-border p-3 text-sm">
                    <p className="font-semibold text-primary">{review.teacher.fullName || 'Mentor'}{review.grade && ` · Grade ${review.grade}`}</p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-secondary">{review.feedback}</p>
                    {review.confirmedMistakes.length > 0 && (
                      <p className="mt-2 text-xs text-secondary">Mistakes flagged · {review.confirmedMistakes.join(', ')}</p>
                    )}
                  </article>
                ))}
              </>
            )}
          </>
        ) : detailQuery.isPending ? (
          <p role="status" className="text-sm text-secondary">Loading feedback…</p>
        ) : detailQuery.isError ? (
          <p role="alert" className="text-sm text-secondary">
            Could not load feedback or batch rules.{' '}
            <button type="button" onClick={() => void detailQuery.refetch()} className="text-accent underline">Retry</button>
          </p>
        ) : reviewedTrades.length === 0 ? (
          <p className="text-sm text-secondary">No feedback on your recent trades yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {reviewedTrades.map((trade) => (
              <li key={trade.id} className="py-2">
                <Link to={`/app/institute?trade=${encodeURIComponent(trade.id)}`} className="text-sm text-accent underline">
                  {trade.symbol} · {new Date(trade.date).toLocaleDateString()}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {detail?.effectiveRules && (
        <div className="rounded-xl border border-border bg-surface-0 p-4 space-y-2">
          <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
            <Lock className="w-4 h-4 text-accent" /> Active Batch Risk Limits
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-lg bg-surface-1 p-3">
              <p className="text-secondary">Max Trades / Day</p>
              <p className="font-mono text-base font-bold text-primary">{detail.effectiveRules.maxTradesPerDay ?? '—'}</p>
            </div>
            <div className="rounded-lg bg-surface-1 p-3">
              <p className="text-secondary">Max Daily Loss</p>
              <p className="font-mono text-base font-bold text-primary">
                {detail.effectiveRules.maxDailyLoss ? `₹${detail.effectiveRules.maxDailyLoss}` : '—'}
              </p>
            </div>
            <div className="rounded-lg bg-surface-1 p-3">
              <p className="text-secondary">Max Loss / Trade</p>
              <p className="font-mono text-base font-bold text-primary">
                {detail.effectiveRules.maxLossPerTrade ? `₹${detail.effectiveRules.maxLossPerTrade}` : '—'}
              </p>
            </div>
            <div className="rounded-lg bg-surface-1 p-3">
              <p className="text-secondary">Session Window</p>
              <p className="font-mono text-base font-bold text-primary">
                {detail.effectiveRules.windowStart || '—'} - {detail.effectiveRules.windowEnd || '—'}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-border bg-surface-0 overflow-hidden">
        <div className="border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold text-primary">Batch Study Materials (Cloudflare R2)</h2>
        </div>
        {assetsQuery.isPending ? (
          <p role="status" className="p-6 text-sm text-secondary">Loading study materials…</p>
        ) : assetsQuery.isError ? (
          <p role="alert" className="p-6 text-sm text-secondary">
            Could not load study materials.{' '}
            <button type="button" onClick={() => void assetsQuery.refetch()} className="text-accent underline">Retry</button>
          </p>
        ) : assets.length === 0 ? (
          <div className="p-6 text-sm text-secondary text-center">No playbooks or study resources shared yet.</div>
        ) : (
          <div className="divide-y divide-border">
            {assets.map((a) => (
              <div key={a.id} className="flex items-center justify-between px-4 py-3 text-sm">
                <div className="flex items-center gap-2.5">
                  <FileText className="w-4 h-4 text-accent" />
                  <div>
                    <p className="font-medium text-primary">{a.title}</p>
                    <p className="text-xs text-tertiary">{a.category}</p>
                  </div>
                </div>
                <button
                  onClick={() => openAsset(a.id)}
                  className="inline-flex items-center gap-1 rounded border border-border px-3 py-1 text-xs font-semibold text-primary hover:bg-surface-1"
                >
                  <Download className="w-3.5 h-3.5" /> Download
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
