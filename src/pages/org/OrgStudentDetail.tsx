import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, CheckCircle2, Lock, MessageSquarePlus, ShieldCheck, XCircle } from 'lucide-react';
import { orgApi } from '../../lib/orgApi';
import { useAuthStore } from '../../stores/authStore';
import { DashboardState } from '../../components/dashboard/DashboardParts';

export default function OrgStudentDetail() {
  const { studentId = '' } = useParams<{ studentId: string }>();
  const organization = useAuthStore((state) => state.organization);
  const userId = useAuthStore((state) => state.user?.id);
  const canReview = ['ORG_OWNER', 'ORG_ADMIN', 'TEACHER'].includes(organization?.role || '');

  const detailQuery = useQuery({
    queryKey: ['institute-student-detail', organization?.id, userId, organization?.role, studentId],
    queryFn: ({ signal }) => orgApi.getStudentDetail(studentId, signal),
  });
  const detail = detailQuery.data;
  const [activeTradeId, setActiveTradeId] = useState<string | null>(null);
  const [grade, setGrade] = useState<'A' | 'B' | 'C' | 'D' | 'F'>('B');
  const [feedback, setFeedback] = useState('');
  const [mistakesInput, setMistakesInput] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleReviewSubmit(e: FormEvent) {
    e.preventDefault();
    if (!activeTradeId || submitting) return;
    try {
      setSubmitting(true);
      const { notified } = await orgApi.createMentorReview({
        tradeId: activeTradeId,
        grade,
        feedback: feedback.trim(),
        confirmedMistakes: mistakesInput
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      toast.success(notified ? 'Mentor review saved and student notified' : 'Mentor review saved');
      setActiveTradeId(null);
      setFeedback('');
      setMistakesInput('');
      await detailQuery.refetch();
    } catch (err: any) {
      toast.error(err.message || 'Failed to save review');
    } finally {
      setSubmitting(false);
    }
  }

  if (detailQuery.isPending) return <DashboardState message="Loading student profile…" pending />;
  if (!detail) return <div className="space-y-3">
    <Link to="/app/org/students" className="text-sm font-medium text-accent">Back to students</Link>
    <DashboardState message={detailQuery.error?.message ?? 'Student record unavailable.'} retry={() => void detailQuery.refetch()} />
  </div>;

  const { student, todayCompliance, effectiveRules, trades, coachMemories } = detail;

  const stepItems = [
    { label: 'Pre-Market Plan', ok: todayCompliance.steps.preMarketPlan },
    { label: 'Broker Synced', ok: todayCompliance.steps.brokerSynced },
    {
      label: `Rules (${todayCompliance.steps.rulesAdhered})`,
      ok: todayCompliance.steps.rulesAdhered === 'PASS' || todayCompliance.steps.rulesAdhered === 'WARNING',
    },
    { label: 'Screenshots / Notes', ok: todayCompliance.steps.evidenceAttached },
    { label: 'Post-Market Debrief', ok: todayCompliance.steps.postMarketDebrief },
  ];

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link to="/app/org/students" aria-label="Back to students" className="p-2 rounded-lg border border-border hover:bg-surface-1 text-secondary">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-display font-bold text-primary">{student.fullName || student.orgLoginId}</h1>
              <span className="font-mono text-xs px-2 py-0.5 rounded bg-surface-2 text-primary">{student.orgLoginId}</span>
            </div>
            <p className="text-xs text-secondary mt-0.5">
              Brokers: {student.brokers.map((b: any) => b.broker.toUpperCase()).join(', ') || 'None connected'} ·
              API secrets encrypted & hidden
            </p>
          </div>
        </div>
      </div>

      {/* 5-Step Daily Strip */}
      <div className="rounded-xl border border-border bg-surface-0 p-4">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-primary">Today&apos;s 5-Step Routine ({todayCompliance.compliancePercent}%)</h2>
          {effectiveRules?.lockedByBatch && (
            <span className="inline-flex items-center gap-1 text-xs text-accent font-medium">
              <Lock className="w-3.5 h-3.5" /> Batch Floor-Lock Rules Active
            </span>
          )}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
          {stepItems.map((st) => (
            <div
              key={st.label}
              className={`rounded-lg border p-2.5 text-xs flex items-center gap-2 ${
                st.ok ? 'border-success/30 bg-success/10 text-success' : 'border-border bg-surface-1 text-secondary'
              }`}
            >
              {st.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <XCircle className="w-4 h-4 shrink-0 text-tertiary" />}
              <span className="font-medium truncate">{st.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Behavioral Coach Memory */}
      {coachMemories?.length > 0 && (
        <div className="rounded-xl border border-border bg-surface-0 p-4 space-y-2">
          <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-accent" /> Detected Behavioral Patterns (Coach Memory)
          </h2>
          <div className="grid sm:grid-cols-2 gap-2.5">
            {coachMemories.slice(0, 6).map((m: any) => (
              <div key={m.id} className="rounded-lg border border-border bg-surface-1 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-primary">{m.title}</span>
                  <span className={m.severity === 'critical' ? 'text-danger font-semibold' : 'text-warning font-semibold'}>
                    {m.count}x
                  </span>
                </div>
                <p className="text-secondary mt-1">{m.description}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mentor Review Form */}
      {activeTradeId && canReview && (
        <form onSubmit={handleReviewSubmit} className="rounded-xl border border-accent/30 bg-surface-0 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-primary">Write Mentor Trade Review</h3>
            <button type="button" onClick={() => setActiveTradeId(null)} className="text-xs text-secondary hover:text-primary">
              Cancel
            </button>
          </div>
          <div className="grid sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-secondary mb-1">Execution Grade</label>
              <select
                value={grade}
                onChange={(e) => setGrade(e.target.value as any)}
                className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary"
              >
                {(['A', 'B', 'C', 'D', 'F'] as const).map((g) => (
                  <option key={g} value={g}>Grade {g}</option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs text-secondary mb-1">Confirmed Mistakes (comma-separated)</label>
              <input
                value={mistakesInput}
                onChange={(e) => setMistakesInput(e.target.value)}
                placeholder="FOMO Entry, Moved Stop Loss"
                className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary"
              />
            </div>
          </div>
          <textarea
            required
            rows={3}
            value={feedback}
            onChange={(e) => setFeedback(e.target.value)}
            placeholder="Write specific coaching guidance for this trade..."
            className="w-full rounded-lg border border-border bg-surface-1 p-3 text-sm text-primary"
          />
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:opacity-90"
          >
            {submitting ? 'Saving...' : 'Publish Mentor Review'}
          </button>
        </form>
      )}

      {/* Trades + Existing Mentor Reviews */}
      <div className="rounded-xl border border-border bg-surface-0 overflow-hidden">
        <div className="border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold text-primary">Recent Trades & Mentor Grades</h2>
        </div>
        {trades.length === 0 ? (
          <div className="p-6 text-sm text-secondary text-center">No synced trades yet.</div>
        ) : (
          <div className="divide-y divide-border">
            {trades.map((t: any) => (
              <div key={t.id} className="p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="font-semibold text-primary">{t.symbol}</span>
                    <span className="text-xs font-mono px-2 py-0.5 rounded bg-surface-2 text-secondary">{t.direction || t.status}</span>
                    <span className="text-xs text-tertiary">{new Date(t.date).toLocaleString()}</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-secondary">
                      Discipline: <strong className="text-primary">{t.disciplineScore ?? '—'}</strong>
                    </span>
                    <span className="text-xs font-mono font-semibold text-primary">
                      {t.netPnl !== null && t.netPnl !== undefined ? `₹${Number(t.netPnl).toFixed(2)}` : 'PnL Masked'}
                    </span>
                    {canReview && (
                      <button
                        onClick={() => setActiveTradeId(t.id)}
                        className="inline-flex items-center gap-1 rounded border border-border px-2.5 py-1 text-xs font-medium text-accent hover:bg-accent/10"
                      >
                        <MessageSquarePlus className="w-3.5 h-3.5" /> Review
                      </button>
                    )}
                  </div>
                </div>
                {t.decisionNotes && <p className="text-xs text-secondary">Student Note: {t.decisionNotes}</p>}
                {t.mentorReviews?.map((r: any) => (
                  <div key={r.id} className="rounded-lg bg-accent/10 border border-accent/20 px-3 py-2 text-xs">
                    <span className="font-semibold text-accent">
                      Mentor {r.teacher?.fullName || ''} {r.grade ? `· Grade ${r.grade}` : ''}:
                    </span>{' '}
                    <span className="text-primary">{r.feedback}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
