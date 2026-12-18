import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, SlidersHorizontal } from 'lucide-react';
import { toast } from 'sonner';
import { DashboardHeading, DashboardRefresh, DashboardState, dashboardControl, dashboardPanel } from '../../components/dashboard/DashboardParts';
import { formatStorage } from '../../lib/formatStorage';
import { orgApi, type AdminOrganizationControls, type AdminOrganizationDetail, type AdminOrganizationStatus } from '../../lib/orgApi';
import { useAuthStore } from '../../stores/authStore';

const fields = [
  { key: 'seatLimit', label: 'Student seat limit' },
  { key: 'staffLimit', label: 'Staff seat limit' },
  { key: 'aiCreditsLimit', label: 'AI credit limit' },
] as const;
const inputClass = 'block min-h-10 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm font-normal';

function ControlsForm({ organization, save, cancel, pending, error }: {
  organization: AdminOrganizationDetail['organization'];
  save: (controls: AdminOrganizationControls) => void;
  cancel: () => void;
  pending: boolean;
  error?: string;
}) {
  const [validation, setValidation] = useState('');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setValidation('');
    const values = new FormData(event.currentTarget);
    const controls: AdminOrganizationControls = {};
    const status = values.get('status') as AdminOrganizationStatus;
    if (status !== organization.status) controls.status = status;
    for (const { key } of fields) {
      const value = Number(values.get(key));
      if (value !== organization[key]) controls[key] = value;
    }
    const storage = String(values.get('storage') ?? '').trim();
    if (storage) {
      const parts = /^(\d{1,10})(?:\.(\d{1,3}))?$/.exec(storage);
      if (!parts) {
        setValidation('Enter storage in GiB with up to three decimal places.');
        return;
      }
      const milliGib = BigInt(parts[1]) * BigInt(1000) + BigInt((parts[2] ?? '').padEnd(3, '0'));
      const bytes = (milliGib * BigInt(1073741824) + BigInt(500)) / BigInt(1000);
      if (bytes > BigInt('9223372036854775807')) {
        setValidation('The storage limit exceeds the supported range.');
        return;
      }
      if (bytes.toString() !== organization.storageLimitBytes) controls.storageLimitBytes = bytes.toString();
    }
    if (!Object.keys(controls).length) {
      setValidation('Change a status or quota before saving.');
      return;
    }
    save(controls);
  }

  return (
    <form onSubmit={submit} className={dashboardPanel + ' space-y-4 p-4 sm:p-6'}>
      <div>
        <h2 className="text-lg font-semibold">Edit access and quotas</h2>
        <p className="text-sm text-secondary">Changes apply to this organization and are recorded in the audit log.</p>
      </div>
      <fieldset disabled={pending} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <label className="space-y-1 text-sm font-medium">Organization status
          <select name="status" defaultValue={organization.status} className={inputClass}>
            <option value="TRIAL">Trial</option><option value="ACTIVE">Active</option><option value="SUSPENDED">Suspended</option>
          </select>
        </label>
        {fields.map(({ key, label }) => <label key={key} className="space-y-1 text-sm font-medium">{label}
          <input required name={key} type="number" min={0} max={2147483647} step={1} defaultValue={organization[key]} className={inputClass} />
        </label>)}
        <label className="space-y-1 text-sm font-medium">New storage limit (GiB)
          <input name="storage" inputMode="decimal" maxLength={14} className={inputClass} aria-describedby="existing-storage-limit" />
          <span id="existing-storage-limit" className="block text-xs font-normal text-secondary">
            Current limit {formatStorage(organization.storageLimitBytes)}. Leave blank to keep it.
          </span>
        </label>
      </fieldset>
      {(validation || error) && <p role="alert" className="text-sm text-danger">{validation || error}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={pending} className={dashboardControl + ' desk-primary'}>{pending ? 'Saving…' : 'Save changes'}</button>
        <button type="button" disabled={pending} className={dashboardControl} onClick={cancel}>Cancel</button>
      </div>
    </form>
  );
}

function humanize(value: string) {
  return value.replace(/^ORG_/, '').replaceAll('_', ' ').toLowerCase().replace(/^[a-z]/, (char) => char.toUpperCase());
}

export default function AdminOrgDetail() {
  const { id = '' } = useParams<{ id: string }>();
  const { search } = useLocation();
  const userId = useAuthStore((state) => state.user?.id);
  const canManage = useAuthStore((state) => state.profile?.role === 'SUPER_ADMIN');
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState(false);
  const detailKey = ['admin-organization', userId, canManage, id];
  const detail = useQuery({
    queryKey: detailKey,
    queryFn: ({ signal }) => orgApi.adminGetOrganizationDetail(id, signal),
  });
  const mutation = useMutation({
    mutationFn: (controls: AdminOrganizationControls) => orgApi.adminUpdateOrgControls(id, controls),
    onSuccess: ({ organization }) => {
      queryClient.setQueryData<AdminOrganizationDetail>(detailKey, (current) => current && {
        ...current, organization: { ...current.organization, ...organization },
      });
      void queryClient.invalidateQueries({ queryKey: ['admin-organizations'] });
      void queryClient.invalidateQueries({ queryKey: ['institute-overview', id] });
      setEditing(false);
      toast.success('Organization controls updated.');
    },
  });
  const organization = detail.data?.organization;
  const notFound = (detail.error as { status?: number } | null)?.status === 404;

  return (
    <div className="space-y-6">
      <Link to={'/app/admin/organizations' + search} className="inline-flex items-center gap-2 rounded-lg text-sm font-medium text-accent">
        <ArrowLeft size={16} aria-hidden="true" /> Organizations
      </Link>
      <DashboardHeading title={organization?.name ?? 'Organization details'}
        description={organization && [organization.orgCode, organization.owner?.email].filter(Boolean).join(' · ')}
        actions={<>
          {canManage && organization && !editing && <button type="button" className={dashboardControl} onClick={() => {
            mutation.reset();
            setEditing(true);
          }}><SlidersHorizontal size={16} aria-hidden="true" /> Edit controls</button>}
          <DashboardRefresh busy={detail.isFetching || mutation.isPending} refresh={() => void detail.refetch()} />
        </>} />
      {detail.isPending && <DashboardState message="Loading organization details…" pending />}
      {detail.isError && <DashboardState message={notFound ? 'This organization could not be found.' : 'Could not refresh organization details.'}
        retry={notFound ? undefined : () => void detail.refetch()} />}
      {organization && detail.data && <>
        <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            { label: 'Access', value: humanize(organization.status), detail: humanize(organization.planType) },
            { label: 'Seat limits', value: organization.seatLimit + ' students', detail: organization.staffLimit + ' staff' },
            { label: 'Storage used', value: formatStorage(organization.storageUsedBytes), detail: 'Limit ' + formatStorage(organization.storageLimitBytes) },
            { label: 'AI credits used', value: organization.aiCreditsUsed, detail: 'Limit ' + organization.aiCreditsLimit },
          ].map(({ label, value, detail: caption }) => <div key={label} className={dashboardPanel + ' space-y-1 p-4'}>
            <dt className="text-sm text-secondary">{label}</dt><dd className="break-words text-xl font-semibold tabular-nums">{value}</dd>
            <dd className="text-xs text-secondary">{caption}</dd>
          </div>)}
        </dl>

        {canManage && editing && <ControlsForm organization={organization} pending={mutation.isPending}
          save={mutation.mutate} cancel={() => setEditing(false)} error={mutation.error?.message} />}

        <div className="grid items-start gap-3 lg:grid-cols-2">
          <section aria-label="Organization members" className={dashboardPanel + ' p-4'}>
            <h2 className="mb-3 text-lg font-semibold">Members ({organization.members.length})</h2>
            {!organization.members.length && <p className="text-sm text-secondary">No members in this organization.</p>}
            <ul className="max-h-96 divide-y divide-border overflow-y-auto">
              {organization.members.map((member) => <li key={member.id} className="flex items-start justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block break-words text-sm font-medium">{member.fullName || member.orgLoginId}</span>
                  <span className="break-all text-xs text-secondary">{member.orgLoginId} · {humanize(member.role)}</span>
                </span>
                <span className="text-xs text-secondary">{humanize(member.status)}</span>
              </li>)}
            </ul>
          </section>
          <section aria-label="Organization batches" className={dashboardPanel + ' p-4'}>
            <h2 className="mb-3 text-lg font-semibold">Batches ({detail.data.batches.length})</h2>
            {!detail.data.batches.length && <p className="text-sm text-secondary">No batches in this organization.</p>}
            <ul className="max-h-96 divide-y divide-border overflow-y-auto">
              {detail.data.batches.map((batch) => <li key={batch.id} className="flex items-start justify-between gap-3 py-3">
                <span className="text-sm font-medium">{batch.name}</span>
                <span className="text-right text-xs text-secondary">{batch._count.students} students · {batch._count.teachers} teachers{!batch.isActive && ' · Inactive'}</span>
              </li>)}
            </ul>
          </section>
        </div>

        <section aria-label="Payment history" className={dashboardPanel + ' p-4'}>
          <h2 className="mb-3 text-lg font-semibold">Recent payments</h2>
          {!detail.data.payments.length && <p className="text-sm text-secondary">No payments recorded.</p>}
          <ul className="max-h-96 divide-y divide-border overflow-y-auto">
            {detail.data.payments.map((payment) => <li key={payment.id} className="flex items-start justify-between gap-3 py-3">
              <span>
                <span className="block text-sm font-medium">{humanize(payment.paymentKind)}</span>
                <time dateTime={payment.createdAt} className="text-xs text-secondary">{new Date(payment.createdAt).toLocaleDateString('en-IN')}</time>
              </span>
              <span className="text-right">
                <span className="block text-sm font-medium tabular-nums">{payment.currency} {payment.amount.toLocaleString('en-IN')}</span>
                <span className="text-xs text-secondary">{humanize(payment.status)}</span>
              </span>
            </li>)}
          </ul>
        </section>
      </>}
    </div>
  );
}
