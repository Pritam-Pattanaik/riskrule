import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Building2, DollarSign, Search, Users } from 'lucide-react';
import { orgApi } from '../../lib/orgApi';
import { useAuthStore } from '../../stores/authStore';
import { useUrlState } from '../../hooks/useUrlState';

const defaultFilters = { page: 1, q: '' };

function formatMb(bytesStr: string) {
  return `${(Number(bytesStr || 0) / (1024 * 1024)).toFixed(1)} MB`;
}

export default function AdminOrganizations() {
  const userId = useAuthStore((state) => state.profile?.id);
  const isSuperAdmin = useAuthStore((state) => state.profile?.role === 'SUPER_ADMIN');
  const { params, setParams, queryString } = useUrlState(defaultFilters);
  const page = Number.isInteger(params.page) && params.page >= 1 && params.page <= 100_000 ? params.page : 1;
  const filters = { page, q: params.q.trim().slice(0, 100) };

  const organizationsQuery = useQuery({
    queryKey: ['admin-organizations', userId, filters],
    queryFn: ({ signal }) => orgApi.adminGetOrganizations(filters, signal),
    enabled: Boolean(userId),
  });
  const revenueQuery = useQuery({
    queryKey: ['admin-revenue', userId],
    queryFn: ({ signal }) => orgApi.adminGetRevenueSummary(signal),
    enabled: Boolean(userId) && isSuperAdmin,
  });
  const organizations = organizationsQuery.data?.organizations ?? [];
  const totalPages = Math.max(1, Math.ceil((organizationsQuery.data?.total ?? 0) / (organizationsQuery.data?.pageSize ?? 25)));
  const revenue = isSuperAdmin ? revenueQuery.data : undefined;

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-display font-bold text-primary flex items-center gap-2">
            <Building2 className="w-6 h-6 text-accent" /> Organizations Control Plane
          </h1>
          <p className="text-sm text-secondary">
            Monitor B2B trading academies, active seat utilization, Cloudflare R2 storage, and AI credit quotas.
          </p>
        </div>
        <form key={filters.q} className="flex w-full gap-2 sm:w-auto" onSubmit={(event) => {
          event.preventDefault();
          const q = String(new FormData(event.currentTarget).get('q') ?? '').trim();
          setParams({ q, page: 1 });
        }}>
          <input
            name="q"
            type="search"
            defaultValue={filters.q}
            aria-label="Search organizations"
            maxLength={100}
            placeholder="Search org name, code, owner..."
            className="w-full h-9 rounded-lg border border-border bg-surface-0 px-3 text-sm text-primary"
          />
          <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg border border-border px-3 text-sm text-primary">
            <Search className="h-4 w-4" /> Search
          </button>
        </form>
      </div>

      {isSuperAdmin && revenueQuery.isError && (
        <p role="alert" className="text-sm text-secondary">
          Revenue is unavailable.{' '}
          <button type="button" className="text-accent underline" onClick={() => void revenueQuery.refetch()}>Retry</button>
        </p>
      )}
      {revenue && (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-xl border border-border bg-surface-0 p-4">
            <p className="text-xs text-secondary flex items-center gap-1.5">
              <DollarSign className="w-3.5 h-3.5 text-accent" /> B2B Organization Revenue
            </p>
            <p className="mt-1 text-2xl font-bold text-primary">₹{revenue.b2b?.revenueInr?.toLocaleString() ?? 0}</p>
            <p className="text-xs text-tertiary mt-1">
              {revenue.b2b?.totalOrganizations ?? 0} orgs · {revenue.b2b?.activeOrgSeats ?? 0} active student seats
            </p>
          </div>
          <div className="rounded-xl border border-border bg-surface-0 p-4">
            <p className="text-xs text-secondary flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-info" /> B2C Individual Revenue
            </p>
            <p className="mt-1 text-2xl font-bold text-primary">₹{revenue.b2c?.revenueInr?.toLocaleString() ?? 0}</p>
            <p className="text-xs text-tertiary mt-1">{revenue.b2c?.capturedPayments ?? 0} individual upgrades</p>
          </div>
          <div className="rounded-xl border border-border bg-surface-0 p-4">
            <p className="text-xs text-secondary">Combined Platform Revenue</p>
            <p className="mt-1 text-2xl font-bold text-success">₹{revenue.totalRevenueInr?.toLocaleString() ?? 0}</p>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-border bg-surface-0 overflow-x-auto">
        {organizationsQuery.isPending ? (
          <div className="p-6 text-sm text-secondary">Loading organizations...</div>
        ) : organizationsQuery.isError ? (
          <div role="alert" className="p-6 text-sm text-secondary">
            Could not load organizations.{' '}
            <button type="button" className="text-accent underline" onClick={() => void organizationsQuery.refetch()}>Retry</button>
          </div>
        ) : organizations.length === 0 ? (
          <div className="p-8 text-center text-sm text-secondary">No organizations found.</div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-border bg-surface-1 text-xs uppercase text-tertiary">
              <tr>
                <th className="px-4 py-3">Organization</th>
                <th className="px-4 py-3">Owner</th>
                <th className="px-4 py-3">Plan &amp; Status</th>
                <th className="px-4 py-3">Seats</th>
                <th className="px-4 py-3">R2 Storage</th>
                <th className="px-4 py-3">Revenue</th>
                <th className="px-4 py-3 text-right">Controls</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {organizations.map((o) => (
                <tr key={o.id} className="hover:bg-surface-1/40">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-primary">{o.name}</p>
                    <p className="font-mono text-xs text-tertiary">{o.orgCode}</p>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <p className="text-primary">{o.owner?.fullName || '—'}</p>
                    <p className="text-tertiary">{o.owner?.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <span className="text-xs font-mono text-primary mr-2">{o.planType}</span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        o.status === 'ACTIVE'
                          ? 'bg-success/10 text-success'
                          : o.status === 'SUSPENDED'
                            ? 'bg-danger/10 text-danger'
                            : 'bg-warning/10 text-warning'
                      }`}
                    >
                      {o.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs font-mono text-primary">
                    {o.activeStudents}/{o.seatLimit} students · {o.activeStaff}/{o.staffLimit} staff
                  </td>
                  <td className="px-4 py-3 text-xs font-mono text-secondary">
                    {formatMb(o.storageUsedBytes)} / {formatMb(o.storageLimitBytes)}
                  </td>
                  <td className="px-4 py-3 text-xs font-mono font-semibold text-primary">
                    ₹{o.totalRevenueInr?.toLocaleString() ?? 0}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      to={`/app/admin/organizations/${o.id}${queryString ? `?${queryString}` : ''}`}
                      className="rounded border border-border px-3 py-1 text-xs font-semibold text-accent hover:bg-accent/10"
                    >
                      {isSuperAdmin ? 'Manage' : 'View'}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {organizationsQuery.data && (totalPages > 1 || filters.page > 1) && (
        <nav aria-label="Organizations pages" className="flex items-center justify-end gap-3 text-sm">
          <button type="button" disabled={filters.page === 1} className="text-accent disabled:opacity-50"
            onClick={() => setParams({ page: filters.page - 1 })}>Previous</button>
          <span className="text-secondary">Page {filters.page} of {totalPages}</span>
          <button type="button" disabled={filters.page >= totalPages} className="text-accent disabled:opacity-50"
            onClick={() => setParams({ page: filters.page + 1 })}>Next</button>
        </nav>
      )}
    </div>
  );
}
