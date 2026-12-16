import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import {
  CheckCircle2,
  Copy,
  KeyRound,
  Plus,
  Upload,
  UserCheck,
  UserMinus,
  XCircle,
} from 'lucide-react';
import { orgApi, type OrgStudentSummary, type ProvisionedCredential } from '../../lib/orgApi';
import { useAuthStore } from '../../stores/authStore';
import { DashboardState } from '../../components/dashboard/DashboardParts';
import { useInstituteBatches } from '../../hooks/useInstituteBatches';
import BatchAssignmentControl from './BatchAssignmentControl';

export default function OrgStudents() {
  const organization = useAuthStore((state) => state.organization);
  const userId = useAuthStore((state) => state.user?.id);
  const queryClient = useQueryClient();
  const canManage = organization?.role === 'ORG_OWNER' || organization?.role === 'ORG_ADMIN';

  const [selectedBatchId, setSelectedBatchId] = useState<string>('');
  const batchesQuery = useInstituteBatches();
  const studentsQuery = useQuery({
    queryKey: ['institute-students', organization?.id, userId, organization?.role, selectedBatchId],
    queryFn: ({ signal }) => orgApi.getStudents(selectedBatchId || undefined, signal),
  });
  const students = studentsQuery.data?.students ?? [];
  const batches = batchesQuery.data?.batches ?? [];

  const [showCreate, setShowCreate] = useState(false);
  const [showBulk, setShowBulk] = useState(false);
  const [fullName, setFullName] = useState('');
  const [orgLoginId, setOrgLoginId] = useState('');
  const [email, setEmail] = useState('');
  const [batchId, setBatchId] = useState('');
  const [bulkText, setBulkText] = useState('');
  const [issuedCredentials, setIssuedCredentials] = useState<ProvisionedCredential[] | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function refreshStudents() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['institute-students', organization?.id] }),
      queryClient.invalidateQueries({ queryKey: ['institute-batches', organization?.id] }),
      queryClient.invalidateQueries({ queryKey: ['institute-overview', organization?.id] }),
      queryClient.invalidateQueries({ queryKey: ['institute-analytics', organization?.id] }),
      queryClient.invalidateQueries({ queryKey: ['institute-billing-status', organization?.id] }),
    ]);
  }

  async function handleCreateStudent(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    try {
      setSubmitting(true);
      const res = await orgApi.createStudent({
        fullName: fullName.trim(),
        orgLoginId: orgLoginId.trim().toUpperCase(),
        email: email.trim() || null,
        batchIds: batchId ? [batchId] : undefined,
      });
      setIssuedCredentials([res.credential]);
      setShowCreate(false);
      setFullName('');
      setOrgLoginId('');
      setEmail('');
      toast.success(`Student ${res.credential.orgLoginId} created`);
      await refreshStudents();
    } catch (err: any) {
      toast.error(err.message || 'Failed to create student');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleBulkCreate(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    const rows = bulkText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [idPart, namePart, emailPart] = line.split(',').map((p) => p.trim());
        return {
          orgLoginId: idPart || '',
          fullName: namePart || idPart || '',
          email: emailPart || null,
        };
      });

    if (rows.length === 0) {
      toast.error('Paste at least one line: LOGIN_ID, Full Name, optional@email.com');
      return;
    }

    try {
      setSubmitting(true);
      const res = await orgApi.bulkCreateStudents({
        batchId: batchId || null,
        students: rows,
      });
      setIssuedCredentials(res.credentials);
      setShowBulk(false);
      setBulkText('');
      toast.success(`Created ${res.count} student accounts`);
      await refreshStudents();
    } catch (err: any) {
      toast.error(err.message || 'Bulk provisioning failed');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleToggleStatus(s: OrgStudentSummary, nextStatus: 'ACTIVE' | 'SUSPENDED' | 'ALUMNI') {
    try {
      await orgApi.updateMemberStatus(s.memberId, nextStatus);
      toast.success(`${s.orgLoginId} marked ${nextStatus}`);
      await refreshStudents();
    } catch (err: any) {
      toast.error(err.message || 'Failed to update status');
    }
  }

  async function handleResetPassword(s: OrgStudentSummary) {
    try {
      const res = await orgApi.resetMemberPassword(s.memberId);
      setIssuedCredentials([
        {
          userId: s.userId,
          memberId: s.memberId,
          orgLoginId: res.orgLoginId,
          fullName: s.fullName || res.orgLoginId,
          role: 'STUDENT',
          email: s.email,
          tempPassword: res.tempPassword,
        },
      ]);
      toast.success(`Temporary password issued for ${s.orgLoginId}`);
      await refreshStudents();
    } catch (err: any) {
      toast.error(err.message || 'Failed to reset password');
    }
  }

  function downloadCredentialsCsv(creds: ProvisionedCredential[]) {
    const header = 'OrgCode,LoginID,FullName,TempPassword,Email\n';
    const body = creds
      .map((c) => `${organization?.orgCode || ''},${c.orgLoginId},"${c.fullName}",${c.tempPassword},${c.email || ''}`)
      .join('\n');
    const blob = new Blob([header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${organization?.orgCode || 'org'}-student-credentials.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-primary">Students & Daily Compliance</h1>
          <p className="text-sm text-secondary">
            Track 5-step daily routine, broker sync health, and provision student credentials.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter students by batch"
            value={selectedBatchId}
            onChange={(e) => setSelectedBatchId(e.target.value)}
            className="h-9 rounded-lg border border-border bg-surface-0 px-3 text-sm text-primary"
          >
            <option value="">All Batches</option>
            {batches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>

          {canManage && (
            <>
              <button
                onClick={() => {
                  setShowBulk((v) => !v);
                  setShowCreate(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-0 px-3 py-2 text-xs font-semibold text-primary hover:bg-surface-1"
              >
                <Upload className="w-3.5 h-3.5" /> Bulk CSV
              </button>
              <button
                onClick={() => {
                  setShowCreate((v) => !v);
                  setShowBulk(false);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-semibold text-white hover:opacity-90"
              >
                <Plus className="w-3.5 h-3.5" /> Add Student
              </button>
            </>
          )}
        </div>
      </div>

      {/* One-Time Issued Credentials Banner */}
      {issuedCredentials && (
        <div className="rounded-xl border border-success/30 bg-success/10 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-primary">One-Time Student Credentials Issued</h3>
              <p className="text-xs text-secondary">
                Share these with your students now. Students sign in at <span className="font-mono">/org/login</span> with
                Org Code <span className="font-mono font-semibold">{organization?.orgCode}</span> and rotate their password on first login.
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => downloadCredentialsCsv(issuedCredentials)}
                className="rounded-lg bg-surface-0 border border-border px-3 py-1.5 text-xs font-semibold text-primary hover:bg-surface-1"
              >
                Download CSV
              </button>
              <button
                onClick={() => setIssuedCredentials(null)}
                className="text-xs text-secondary hover:text-primary px-2"
              >
                Dismiss
              </button>
            </div>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {issuedCredentials.map((c) => (
              <div key={c.orgLoginId} className="rounded-lg bg-surface-0 border border-border p-3 text-xs flex items-center justify-between">
                <div>
                  <p className="font-semibold text-primary">{c.fullName}</p>
                  <p className="font-mono text-secondary">ID: {c.orgLoginId}</p>
                  <p className="font-mono text-accent">Pass: {c.tempPassword}</p>
                </div>
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(`Org: ${organization?.orgCode}\nID: ${c.orgLoginId}\nPassword: ${c.tempPassword}`);
                    toast.success('Copied credentials');
                  }}
                  className="p-1.5 rounded hover:bg-surface-1 text-secondary"
                  aria-label="Copy credentials"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Single Create Student Form */}
      {showCreate && canManage && (
        <form onSubmit={handleCreateStudent} className="rounded-xl border border-border bg-surface-0 p-4 grid gap-3 sm:grid-cols-5 items-end">
          <div>
            <label htmlFor="provision-student-name" className="block text-xs font-medium text-secondary mb-1">Student Name</label>
            <input
              id="provision-student-name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Aarav Sharma"
              className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary"
            />
          </div>
          <div>
            <label htmlFor="provision-student-login" className="block text-xs font-medium text-secondary mb-1">Login ID</label>
            <input
              id="provision-student-login"
              required
              value={orgLoginId}
              onChange={(e) => setOrgLoginId(e.target.value.toUpperCase())}
              placeholder="ST-101"
              className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm font-mono text-primary"
            />
          </div>
          <div>
            <label htmlFor="provision-student-email" className="block text-xs font-medium text-secondary mb-1">Email (optional)</label>
            <input
              id="provision-student-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@email.com"
              className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary"
            />
          </div>
          <div>
            <label htmlFor="provision-student-batch" className="block text-xs font-medium text-secondary mb-1">Batch</label>
            <select
              id="provision-student-batch"
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
              className="w-full h-9 rounded-lg border border-border bg-surface-1 px-3 text-sm text-primary"
            >
              <option value="">No Batch</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="h-9 rounded-lg bg-accent px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? 'Creating...' : 'Provision ID'}
          </button>
        </form>
      )}

      {/* Bulk CSV Form */}
      {showBulk && canManage && (
        <form onSubmit={handleBulkCreate} className="rounded-xl border border-border bg-surface-0 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-secondary">
              One student per line: <span className="font-mono text-primary">LOGIN_ID, Full Name, optional@email.com</span>
            </p>
            <select
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
              className="h-8 rounded-lg border border-border bg-surface-1 px-2.5 text-xs text-primary"
            >
              <option value="">No Batch</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          </div>
          <textarea
            rows={4}
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            placeholder={'ST-201, Priya Nair, priya@example.com\nST-202, Rohan Patel'}
            className="w-full rounded-lg border border-border bg-surface-1 p-3 text-xs font-mono text-primary"
          />
          <button
            type="submit"
            disabled={submitting}
            className="rounded-lg bg-accent px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? 'Provisioning...' : 'Generate Student Accounts'}
          </button>
        </form>
      )}

      {/* Student Roster Table */}
      <div className="rounded-xl border border-border bg-surface-0 overflow-x-auto">
        {studentsQuery.isError && <DashboardState message="Could not refresh students." retry={() => void studentsQuery.refetch()} />}
        {batchesQuery.isError && <DashboardState message="Could not refresh batch options." retry={() => void batchesQuery.refetch()} />}
        {studentsQuery.isPending ? (
          <div role="status" className="p-6 text-sm text-secondary">Loading students…</div>
        ) : !studentsQuery.data ? null : students.length === 0 ? (
          <div className="p-8 text-center text-sm text-secondary">{selectedBatchId ? 'No students match this batch.' : 'No students in this view.'}</div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-1 text-xs uppercase text-tertiary">
              <tr>
                <th className="px-4 py-3">Student</th>
                <th className="px-4 py-3">Batches</th>
                <th className="px-4 py-3">Broker Sync</th>
                <th className="px-4 py-3">Today 5-Step</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {students.map((s) => (
                <tr key={s.memberId} className="hover:bg-surface-1/40">
                  <td className="px-4 py-3">
                    <Link to={`/app/org/students/${s.userId}`} className="font-semibold text-primary hover:text-accent">
                      {s.fullName || s.orgLoginId}
                    </Link>
                    <p className="text-xs font-mono text-tertiary">{s.orgLoginId}</p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {s.batches.length === 0 ? (
                        <span className="text-xs text-tertiary">Unassigned</span>
                      ) : (
                        s.batches.map((b) => (
                          <span key={b.id} className="text-[11px] px-2 py-0.5 rounded bg-surface-2 text-secondary">
                            {b.name}
                          </span>
                        ))
                      )}
                    </div>
                    {canManage && s.status === 'ACTIVE' && (
                      <BatchAssignmentControl memberId={s.memberId} memberName={s.fullName || s.orgLoginId}
                        selected={s.batches} options={batches} onSaved={refreshStudents} />
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {s.brokers.length === 0 ? (
                      <span className="text-tertiary">Not connected</span>
                    ) : (
                      s.brokers.map((b) => (
                        <span
                          key={b.id}
                          className="inline-flex items-center gap-1 rounded bg-success/10 text-success px-2 py-0.5 mr-1 uppercase font-mono text-[11px]"
                        >
                          <CheckCircle2 className="w-3 h-3" /> {b.broker}
                        </span>
                      ))
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-primary">
                        {s.todayCompliance.completedCount}/5
                      </span>
                      <span
                        className={`text-[11px] px-1.5 py-0.5 rounded ${
                          s.todayCompliance.steps.rulesAdhered === 'BREACH'
                            ? 'bg-danger/10 text-danger'
                            : s.todayCompliance.steps.rulesAdhered === 'PASS'
                              ? 'bg-success/10 text-success'
                              : 'bg-surface-2 text-tertiary'
                        }`}
                      >
                        {s.todayCompliance.steps.rulesAdhered}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                        s.status === 'ACTIVE'
                          ? 'bg-success/10 text-success'
                          : s.status === 'SUSPENDED'
                            ? 'bg-danger/10 text-danger'
                            : 'bg-surface-2 text-tertiary'
                      }`}
                    >
                      {s.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <Link
                        to={`/app/org/students/${s.userId}`}
                        className="rounded border border-border px-2.5 py-1 text-xs font-medium text-primary hover:bg-surface-1"
                      >
                        Review
                      </Link>
                      {canManage && (
                        <>
                          <button
                            onClick={() => handleResetPassword(s)}
                            title="Reset Temp Password"
                            className="p-1.5 rounded border border-border text-secondary hover:text-primary"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                          </button>
                          {s.status === 'ACTIVE' ? (
                            <button
                              onClick={() => handleToggleStatus(s, 'SUSPENDED')}
                              title="Suspend Student"
                              className="p-1.5 rounded border border-border text-danger hover:bg-danger/10"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <button
                              onClick={() => handleToggleStatus(s, 'ACTIVE')}
                              title="Reactivate Student"
                              className="p-1.5 rounded border border-border text-success hover:bg-success/10"
                            >
                              <UserCheck className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {s.status !== 'ALUMNI' && (
                            <button
                              onClick={() => handleToggleStatus(s, 'ALUMNI')}
                              title="Mark Alumni (Frees Seat)"
                              className="p-1.5 rounded border border-border text-secondary hover:text-primary"
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
