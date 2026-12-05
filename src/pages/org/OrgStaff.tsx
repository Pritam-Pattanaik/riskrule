import { useEffect, useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { EyeOff, Plus, Trophy, UserCog } from 'lucide-react';
import { orgApi } from '../../lib/orgApi';
import { useAuthStore } from '../../stores/authStore';
import BatchAssignmentControl from './BatchAssignmentControl';

export default function OrgStaff() {
  const { organization } = useAuthStore();
  const isOwner = organization?.role === 'ORG_OWNER';

  const [staff, setStaff] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [staffHidePnl, setStaffHidePnl] = useState(true);
  const [leaderboardEnabled, setLeaderboardEnabled] = useState(false);

  const [role, setRole] = useState<'TEACHER' | 'STAFF' | 'ORG_ADMIN'>('TEACHER');
  const [fullName, setFullName] = useState('');
  const [orgLoginId, setOrgLoginId] = useState('');
  const [email, setEmail] = useState('');
  const [batchId, setBatchId] = useState('');
  const [issuedPassword, setIssuedPassword] = useState<string | null>(null);

  async function loadAll() {
    try {
      const [sRes, bRes, oRes] = await Promise.all([
        orgApi.getStaff(),
        orgApi.getBatches(),
        orgApi.getOverview(),
      ]);
      setStaff(sRes.staff);
      setBatches(bRes.batches);
      if (oRes.organization) {
        setStaffHidePnl(oRes.organization.staffHidePnl);
        setLeaderboardEnabled(oRes.organization.leaderboardEnabled);
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to load staff directory');
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleCreateStaff(e: FormEvent) {
    e.preventDefault();
    try {
      const res = await orgApi.createStaff({
        role,
        fullName: fullName.trim(),
        orgLoginId: orgLoginId.trim().toUpperCase(),
        email: email.trim(),
        batchIds: role === 'TEACHER' && batchId ? [batchId] : undefined,
      });
      setIssuedPassword(`${res.credential.orgLoginId} -> ${res.credential.tempPassword}`);
      setFullName('');
      setOrgLoginId('');
      setEmail('');
      toast.success(`${role} provisioned`);
      await loadAll();
    } catch (err: any) {
      toast.error(err.message || 'Failed to provision staff');
    }
  }

  async function togglePrivacy(nextVal: boolean) {
    try {
      await orgApi.updateSettings({ staffHidePnl: nextVal });
      setStaffHidePnl(nextVal);
      toast.success(`Staff PnL privacy ${nextVal ? 'enabled' : 'disabled'}`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to update setting');
    }
  }

  async function toggleLeaderboard(nextVal: boolean) {
    try {
      await orgApi.updateSettings({ leaderboardEnabled: nextVal });
      setLeaderboardEnabled(nextVal);
      toast.success(`Discipline leaderboard ${nextVal ? 'enabled' : 'disabled'}`);
    } catch (err: any) {
      toast.error(err.message || 'Failed to update setting');
    }
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-display font-bold text-primary">Teachers, Staff & Governance</h1>
        <p className="text-sm text-secondary">
          Assign mentors to batches and control privacy settings across your institute.
        </p>
      </div>

      {isOwner && (
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="rounded-xl border border-border bg-surface-0 p-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <EyeOff className="w-5 h-5 text-accent mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-primary">Staff PnL Privacy Mode</p>
                <p className="text-xs text-secondary">Hide rupee PnL from non-teaching STAFF while keeping discipline & sync visible.</p>
              </div>
            </div>
            <input type="checkbox" checked={staffHidePnl} onChange={(e) => togglePrivacy(e.target.checked)} className="h-4 w-4" />
          </div>

          <div className="rounded-xl border border-border bg-surface-0 p-4 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <Trophy className="w-5 h-5 text-warning mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-primary">Discipline-First Leaderboard</p>
                <p className="text-xs text-secondary">Rank students strictly by Discipline Score instead of capital PnL.</p>
              </div>
            </div>
            <input type="checkbox" checked={leaderboardEnabled} onChange={(e) => toggleLeaderboard(e.target.checked)} className="h-4 w-4" />
          </div>
        </div>
      )}

      {issuedPassword && (
        <div className="rounded-xl border border-success/30 bg-success/10 p-3 text-xs font-mono text-primary">
          One-time Staff Credential: <strong>{issuedPassword}</strong>
        </div>
      )}

      <form onSubmit={handleCreateStaff} className="rounded-xl border border-border bg-surface-0 p-4 grid gap-3 sm:grid-cols-6 items-end">
        <div>
          <label className="block text-xs text-secondary mb-1">Role</label>
          <select value={role} onChange={(e) => setRole(e.target.value as any)} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-2.5 text-sm text-primary">
            <option value="TEACHER">Teacher / Mentor</option>
            <option value="STAFF">Operations Staff</option>
            <option value="ORG_ADMIN">Org Admin</option>
          </select>
        </div>
        <div>
          <label className="block text-xs text-secondary mb-1">Full Name</label>
          <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Vikram Joshi" className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary" />
        </div>
        <div>
          <label className="block text-xs text-secondary mb-1">Staff ID</label>
          <input required value={orgLoginId} onChange={(e) => setOrgLoginId(e.target.value.toUpperCase())} placeholder="TCH-01" className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm font-mono text-primary" />
        </div>
        <div>
          <label className="block text-xs text-secondary mb-1">Email</label>
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="mentor@academy.in" className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary" />
        </div>
        <div>
          <label className="block text-xs text-secondary mb-1">Assigned Batch</label>
          <select value={batchId} onChange={(e) => setBatchId(e.target.value)} disabled={role !== 'TEACHER'} className="w-full h-9 rounded-lg border border-border bg-surface-1 px-2.5 text-sm text-primary disabled:opacity-50">
            <option value="">All / None</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>
        <button type="submit" className="h-9 inline-flex items-center justify-center gap-1 rounded-lg bg-accent px-3 text-sm font-semibold text-white hover:opacity-90">
          <Plus className="w-4 h-4" /> Add Staff
        </button>
      </form>

      <div className="rounded-xl border border-border bg-surface-0 overflow-hidden">
        <div className="divide-y divide-border">
          {staff.map((m) => (
            <div key={m.memberId} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
              <div className="flex items-center gap-3">
                <UserCog className="w-4 h-4 text-accent" />
                <div>
                  <p className="font-semibold text-primary">{m.fullName || m.orgLoginId}</p>
                  <p className="text-xs text-secondary">
                    <span className="font-mono">{m.orgLoginId}</span> · {m.email}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {m.assignedBatches?.map((b: any) => (
                  <span key={b.id} className="text-[11px] px-2 py-0.5 rounded bg-surface-2 text-secondary">
                    {b.name}
                  </span>
                ))}
                {m.role === 'TEACHER' && m.status === 'ACTIVE' && (
                  <BatchAssignmentControl memberId={m.memberId} memberName={m.fullName || m.orgLoginId}
                    selected={m.assignedBatches} options={batches} onSaved={loadAll} />
                )}
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-accent/10 text-accent">{m.role}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
