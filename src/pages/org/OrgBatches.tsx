import { useState, type FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Layers, Lock, Plus, Shield } from 'lucide-react';
import { orgApi } from '../../lib/orgApi';
import { useAuthStore } from '../../stores/authStore';
import { useInstituteBatches } from '../../hooks/useInstituteBatches';
import { DashboardState } from '../../components/dashboard/DashboardParts';

export default function OrgBatches() {
  const { organization } = useAuthStore();
  const queryClient = useQueryClient();
  const canCreate = organization?.role === 'ORG_OWNER' || organization?.role === 'ORG_ADMIN';
  const canEditRules = ['ORG_OWNER', 'ORG_ADMIN', 'TEACHER'].includes(organization?.role || '');

  const batchesQuery = useInstituteBatches();
  const batches = batchesQuery.data?.batches ?? [];
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const [editingBatch, setEditingBatch] = useState<any | null>(null);
  const [maxTradesPerDay, setMaxTradesPerDay] = useState('3');
  const [maxDailyLoss, setMaxDailyLoss] = useState('2000');
  const [maxLossPerTrade, setMaxLossPerTrade] = useState('750');
  const [windowStart, setWindowStart] = useState('09:15');
  const [windowEnd, setWindowEnd] = useState('15:15');
  const [floorLocked, setFloorLocked] = useState(true);

  async function refreshBatches() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['institute-batches', organization?.id] }),
      queryClient.invalidateQueries({ queryKey: ['institute-overview', organization?.id] }),
    ]);
  }

  async function handleCreateBatch(e: FormEvent) {
    e.preventDefault();
    try {
      await orgApi.createBatch({ name: name.trim(), description: description.trim() || undefined });
      setName('');
      setDescription('');
      toast.success('Batch created');
      await refreshBatches();
    } catch (err: any) {
      toast.error(err.message || 'Failed to create batch');
    }
  }

  function openRuleEditor(batch: any) {
    const tpl = batch.ruleTemplate;
    setEditingBatch(batch);
    setMaxTradesPerDay(tpl ? String(tpl.maxTradesPerDay ?? '') : '3');
    setMaxDailyLoss(tpl ? String(tpl.maxDailyLoss ?? '') : '2000');
    setMaxLossPerTrade(tpl ? String(tpl.maxLossPerTrade ?? '') : '750');
    setWindowStart(tpl ? tpl.windowStart ?? '' : '09:15');
    setWindowEnd(tpl ? tpl.windowEnd ?? '' : '15:15');
    setFloorLocked(tpl?.floorLocked ?? true);
  }

  async function handleSaveRules(e: FormEvent) {
    e.preventDefault();
    if (!editingBatch) return;
    try {
      await orgApi.updateBatchRules(editingBatch.id, {
        maxTradesPerDay: maxTradesPerDay === '' ? null : Number(maxTradesPerDay),
        maxDailyLoss: maxDailyLoss === '' ? null : Number(maxDailyLoss),
        maxLossPerTrade: maxLossPerTrade === '' ? null : Number(maxLossPerTrade),
        windowStart: windowStart || null,
        windowEnd: windowEnd || null,
        floorLocked,
      });
      toast.success(`Updated risk template for ${editingBatch.name}`);
      setEditingBatch(null);
      await refreshBatches();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update rules');
    }
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-primary">Batches & Risk Rule Templates</h1>
        <p className="text-sm text-secondary">
          Organize students into cohorts and push floor-locked risk rules so trainees cannot exceed daily loss or trade caps.
        </p>
      </div>

      {canCreate && (
        <form onSubmit={handleCreateBatch} className="rounded-xl border border-border bg-surface-0 p-4 grid gap-3 sm:grid-cols-4 items-end">
          <div>
            <label className="block text-xs font-medium text-secondary mb-1">Batch Name</label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="NIFTY Intraday Cohort"
              className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-secondary mb-1">Description</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Morning index scalping cohort"
              className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary"
            />
          </div>
          <button type="submit" className="h-9 inline-flex items-center justify-center gap-1.5 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:opacity-90">
            <Plus className="w-4 h-4" /> Create Batch
          </button>
        </form>
      )}

      {editingBatch && (
        <form onSubmit={handleSaveRules} className="rounded-xl border border-accent/30 bg-surface-0 p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-primary flex items-center gap-2">
              <Shield className="w-4 h-4 text-accent" /> Batch Rule Template: {editingBatch.name}
            </h2>
            <button type="button" onClick={() => setEditingBatch(null)} className="text-xs text-secondary hover:text-primary">
              Cancel
            </button>
          </div>
          <div className="grid gap-3 sm:grid-cols-5">
            <div>
              <label className="block text-xs text-secondary mb-1">Max Trades / Day</label>
              <input type="number" min={0} value={maxTradesPerDay} onChange={(e) => setMaxTradesPerDay(e.target.value)} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary" />
            </div>
            <div>
              <label className="block text-xs text-secondary mb-1">Max Daily Loss (₹)</label>
              <input type="number" min={0} step="0.01" value={maxDailyLoss} onChange={(e) => setMaxDailyLoss(e.target.value)} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary" />
            </div>
            <div>
              <label className="block text-xs text-secondary mb-1">Max Loss / Trade (₹)</label>
              <input type="number" min={0} step="0.01" value={maxLossPerTrade} onChange={(e) => setMaxLossPerTrade(e.target.value)} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary" />
            </div>
            <div>
              <label className="block text-xs text-secondary mb-1">Window Start</label>
              <input type="time" value={windowStart} onChange={(e) => setWindowStart(e.target.value)} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary" />
            </div>
            <div>
              <label className="block text-xs text-secondary mb-1">Window End</label>
              <input type="time" value={windowEnd} onChange={(e) => setWindowEnd(e.target.value)} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary" />
            </div>
          </div>
          <label className="flex items-center gap-2 text-xs text-primary">
            <input type="checkbox" checked={floorLocked} onChange={(e) => setFloorLocked(e.target.checked)} className="rounded" />
            <Lock className="w-3.5 h-3.5 text-accent" />
            Floor Lock enabled (students may tighten limits, never loosen beyond these caps)
          </label>
          <button type="submit" className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:opacity-90">
            Save Batch Rules
          </button>
        </form>
      )}

      {batchesQuery.isError && <DashboardState message="Could not refresh batches." retry={() => void batchesQuery.refetch()} />}
      {batchesQuery.isPending ? (
        <div className="text-sm text-secondary">Loading batches...</div>
      ) : !batchesQuery.data ? null : batches.length === 0 ? (
        <div className="rounded-xl border border-border bg-surface-0 p-8 text-center text-sm text-secondary">
          No batches created yet.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {batches.map((b) => (
            <div key={b.id} className="rounded-xl border border-border bg-surface-0 p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-primary flex items-center gap-2">
                    <Layers className="w-4 h-4 text-accent" /> {b.name}
                  </h3>
                  {b.description && <p className="text-xs text-secondary mt-1">{b.description}</p>}
                </div>
                <span className="text-xs px-2 py-0.5 rounded bg-surface-2 text-secondary">
                  {b._count?.students ?? 0} students
                </span>
              </div>

              <div className="rounded-lg bg-surface-1 p-3 text-xs space-y-1">
                {b.ruleTemplate ? (
                  <>
                    <div className="flex justify-between">
                      <span className="text-secondary">Max Trades/Day</span>
                      <span className="font-mono text-primary">{b.ruleTemplate.maxTradesPerDay ?? '—'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-secondary">Max Daily Loss</span>
                      <span className="font-mono text-primary">
                        {b.ruleTemplate.maxDailyLoss ? `₹${b.ruleTemplate.maxDailyLoss}` : '—'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-secondary">Floor Lock</span>
                      <span className="font-semibold text-accent">
                        {b.ruleTemplate.floorLocked ? 'Locked' : 'Advisory'}
                      </span>
                    </div>
                  </>
                ) : (
                  <p className="text-tertiary">No batch rule template configured yet.</p>
                )}
              </div>

              {canEditRules && (
                <button
                  onClick={() => openRuleEditor(b)}
                  className="w-full rounded-lg border border-border py-1.5 text-xs font-semibold text-primary hover:bg-surface-1"
                >
                  Configure Risk Template
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
