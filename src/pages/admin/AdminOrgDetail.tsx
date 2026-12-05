import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { ArrowLeft, Save } from 'lucide-react';
import { orgApi } from '../../lib/orgApi';
import { useAuthStore } from '../../stores/authStore';
import { useQueryClient } from '@tanstack/react-query';

export default function AdminOrgDetail() {
  const { id } = useParams<{ id: string }>();
  const { search } = useLocation();
  const queryClient = useQueryClient();
  const canManage = useAuthStore((state) => state.profile?.role === 'SUPER_ADMIN');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [status, setStatus] = useState('ACTIVE');
  const [seatLimit, setSeatLimit] = useState(5);
  const [staffLimit, setStaffLimit] = useState(2);
  const [aiCreditsLimit, setAiCreditsLimit] = useState(500);
  const [storageGb, setStorageGb] = useState(5);

  async function loadDetail() {
    if (!id) return;
    try {
      setLoading(true);
      const res = await orgApi.adminGetOrganizationDetail(id);
      setData(res);
      const o = res.organization;
      setStatus(o.status);
      setSeatLimit(o.seatLimit);
      setStaffLimit(o.staffLimit);
      setAiCreditsLimit(o.aiCreditsLimit);
      setStorageGb(Math.max(1, Math.round(Number(o.storageLimitBytes) / (1024 * 1024 * 1024))));
    } catch (err: any) {
      toast.error(err.message || 'Failed to load organization');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDetail();
  }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    if (!id || !canManage) return;
    try {
      await orgApi.adminUpdateOrgControls(id, {
        status,
        seatLimit: Number(seatLimit),
        staffLimit: Number(staffLimit),
        aiCreditsLimit: Number(aiCreditsLimit),
        storageLimitBytes: String(BigInt(Math.max(1, Number(storageGb))) * BigInt(1024 * 1024 * 1024)),
      });
      toast.success('Organization controls updated');
      await queryClient.invalidateQueries({ queryKey: ['admin-organizations'] });
      await loadDetail();
    } catch (err: any) {
      toast.error(err.message || 'Failed to save controls');
    }
  }

  if (loading) return <div className="p-6 text-sm text-secondary">Loading organization detail...</div>;
  if (!data?.organization) return <div className="p-6 text-sm text-danger">Organization not found.</div>;

  const org = data.organization;

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex items-center gap-3">
        <Link to={`/app/admin/organizations${search}`} aria-label="Back to organizations" className="p-2 rounded-lg border border-border hover:bg-surface-1 text-secondary">
          <ArrowLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-2xl font-display font-bold text-primary">{org.name}</h1>
          <p className="text-xs font-mono text-secondary">
            {org.orgCode} · Owner: {org.owner?.email}
          </p>
        </div>
      </div>

      {canManage && <form onSubmit={handleSave} className="rounded-xl border border-border bg-surface-0 p-5 space-y-4">
        <h2 className="text-sm font-semibold text-primary">Super-Admin Quota &amp; Status Overrides</h2>
        <div className="grid gap-4 sm:grid-cols-5">
          <div>
            <label className="block text-xs text-secondary mb-1">Org Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary">
              <option value="TRIAL">TRIAL</option>
              <option value="ACTIVE">ACTIVE</option>
              <option value="SUSPENDED">SUSPENDED</option>
            </select>
          </div>
          <div>
            <label className="block text-xs text-secondary mb-1">Student Seat Limit</label>
            <input type="number" min={0} value={seatLimit} onChange={(e) => setSeatLimit(Number(e.target.value))} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary" />
          </div>
          <div>
            <label className="block text-xs text-secondary mb-1">Staff Seat Limit</label>
            <input type="number" min={0} value={staffLimit} onChange={(e) => setStaffLimit(Number(e.target.value))} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary" />
          </div>
          <div>
            <label className="block text-xs text-secondary mb-1">R2 Quota (GB)</label>
            <input type="number" min={1} value={storageGb} onChange={(e) => setStorageGb(Number(e.target.value))} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary" />
          </div>
          <div>
            <label className="block text-xs text-secondary mb-1">AI Credits Limit</label>
            <input type="number" min={0} value={aiCreditsLimit} onChange={(e) => setAiCreditsLimit(Number(e.target.value))} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary" />
          </div>
        </div>
        <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:opacity-90">
          <Save className="w-3.5 h-3.5" /> Apply Overrides
        </button>
      </form>}

      <div className="rounded-xl border border-border bg-surface-0 overflow-hidden">
        <div className="border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold text-primary">Members ({org.members?.length ?? 0})</h2>
        </div>
        <div className="divide-y divide-border max-h-80 overflow-y-auto">
          {org.members?.map((m: any) => (
            <div key={m.id} className="flex items-center justify-between px-4 py-2.5 text-xs">
              <div>
                <span className="font-semibold text-primary">{m.fullName || m.orgLoginId}</span>
                <span className="font-mono text-tertiary ml-2">{m.orgLoginId}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-surface-2 text-secondary">{m.role}</span>
                <span className={m.status === 'ACTIVE' ? 'text-success' : 'text-danger'}>{m.status}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
