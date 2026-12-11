import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DashboardHeading, DashboardRefresh, DashboardState, dashboardControl, dashboardPanel } from '../../components/dashboard/DashboardParts';
import { formatStorage } from '../../lib/formatStorage';
import { useUrlState } from '../../hooks/useUrlState';
import { orgApi, type AdminOrganizationStatus } from '../../lib/orgApi';
import { useAuthStore } from '../../stores/authStore';

const defaultFilters = { page: 1, q: '', status: '' };
const statuses = { ACTIVE: 'Active', TRIAL: 'Trial', SUSPENDED: 'Suspended' };
const tones = { ACTIVE: 'text-success', TRIAL: 'text-warning', SUSPENDED: 'text-danger' };
const count = new Intl.NumberFormat('en-IN');
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });

export default function AdminOrganizations() {
  const userId = useAuthStore((state) => state.user?.id);
  const isSuperAdmin = useAuthStore((state) => state.profile?.role === 'SUPER_ADMIN');
  const { params, setParams, queryString, resetParams } = useUrlState(defaultFilters);
  const page = Number.isInteger(params.page) && params.page >= 1 && params.page <= 100_000 ? params.page : 1;
  const status = Object.hasOwn(statuses, params.status) ? params.status as AdminOrganizationStatus : undefined;
  const filters = { page, status, q: params.q.trim().slice(0, 100) };

  const list = useQuery({
    queryKey: ['admin-organizations', userId, isSuperAdmin, filters],
    queryFn: ({ signal }) => orgApi.adminGetOrganizations(filters, signal),
  });
  const revenue = useQuery({
    queryKey: ['admin-revenue', userId],
    queryFn: ({ signal }) => orgApi.adminGetRevenueSummary(signal),
    enabled: isSuperAdmin,
  });
  const totalPages = list.data ? Math.max(1, Math.ceil(list.data.total / list.data.pageSize)) : 1;

  return (
    <div className="space-y-6">
      <DashboardHeading title="Organizations" description="Find training institutes and review their access, usage, and payment history."
        actions={<DashboardRefresh busy={list.isFetching || revenue.isFetching} refresh={() => {
          void list.refetch();
          if (isSuperAdmin) void revenue.refetch();
        }} />} />

      {isSuperAdmin && revenue.isError && (
        <DashboardState message="Could not refresh revenue totals." retry={() => void revenue.refetch()} />
      )}
      {revenue.data && <dl className="grid gap-3 sm:grid-cols-3">
        {[
          { title: 'Institute revenue', amount: revenue.data.b2b.revenueInr, detail: count.format(revenue.data.b2b.totalOrganizations) + ' organizations · ' + count.format(revenue.data.b2b.activeOrgSeats) + ' active students' },
          { title: 'Individual revenue', amount: revenue.data.b2c.revenueInr, detail: count.format(revenue.data.b2c.capturedPayments) + ' captured payments' },
          { title: 'Total captured revenue', amount: revenue.data.totalRevenueInr },
        ].map(({ title, amount, detail }) => <div key={title} className={dashboardPanel + ' space-y-1 p-4'}>
          <dt className="text-sm text-secondary">{title}</dt>
          <dd className="break-words text-xl font-semibold tabular-nums">{money.format(amount)}</dd>
          {detail && <dd className="text-xs text-secondary">{detail}</dd>}
        </div>)}
      </dl>}

      <section aria-label="Organization directory" className="space-y-3">
        <form key={filters.q + ':' + status} className="flex flex-col gap-3 sm:flex-row sm:items-end" onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          setParams({ q: String(form.get('q') ?? '').trim(), status: String(form.get('status') ?? ''), page: 1 });
        }}>
          <label className="min-w-0 flex-1 space-y-1 text-sm font-medium">
            <span>Search organizations</span>
            <input name="q" type="search" defaultValue={filters.q} maxLength={100} placeholder="Name, institute code, or owner email"
              className="block min-h-10 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm font-normal" />
          </label>
          <label className="space-y-1 text-sm font-medium">
            <span>Status</span>
            <select name="status" defaultValue={status ?? ''} className="block min-h-10 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm font-normal">
              <option value="">All statuses</option>
              {Object.entries(statuses).map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </label>
          <div className="flex gap-2">
            <button type="submit" className={dashboardControl}><Search size={16} aria-hidden="true" /> Search</button>
            {(filters.q || status) && <button type="button" className={dashboardControl} onClick={resetParams}>Clear filters</button>}
          </div>
        </form>

        {list.isPending && <DashboardState message="Loading organizations…" pending />}
        {list.isError && <DashboardState message="Could not refresh organizations." retry={() => void list.refetch()} />}
        {list.data && <>
          <p role="status" className="text-sm text-secondary">{count.format(list.data.total)} {list.data.total === 1 ? 'organization' : 'organizations'}</p>
          {list.data.organizations.length === 0 ? (
            <div className={dashboardPanel + ' p-6 text-sm text-secondary'}>
              {page > totalPages ? <>This page is empty. <button type="button" className="font-medium text-accent underline" onClick={() => setParams({ page: 1 })}>Go to page 1</button></>
                : filters.q || status ? 'No organizations match these filters.' : 'No organizations have registered yet.'}
            </div>
          ) : (
            <div className={dashboardPanel + ' overflow-hidden'}>
              <div aria-hidden="true" className="hidden grid-cols-[2fr_1fr_1fr_1fr_auto] gap-4 bg-surface-1 px-4 py-3 text-xs font-medium text-secondary lg:grid">
                <span>Organization and owner</span><span>Status</span><span>Seat usage</span><span>Storage and revenue</span><span>Details</span>
              </div>
              <ul className="divide-y divide-border">
                {list.data.organizations.map((org) => (
                  <li key={org.id} className="grid grid-cols-2 items-center gap-3 px-4 py-4 lg:grid-cols-[2fr_1fr_1fr_1fr_auto] lg:gap-4">
                    <div className="col-span-2 min-w-0 lg:col-span-1">
                      <p className="break-words text-sm font-semibold">{org.name}</p>
                      <p className="break-all text-xs text-secondary">{org.orgCode}{org.owner?.email ? ' · ' + org.owner.email : ''}</p>
                    </div>
                    <div className="text-sm">
                      <span className="block text-xs text-secondary lg:sr-only">Status</span>
                      <span className={tones[org.status] ?? 'text-secondary'}>{statuses[org.status] ?? org.status}</span>
                    </div>
                    <div className="text-sm tabular-nums">
                      <span className="block text-xs text-secondary lg:sr-only">Active students</span>
                      {count.format(org.activeStudents)} / {count.format(org.seatLimit)}
                      <span className="block text-xs text-secondary">{count.format(org.activeStaff)} / {count.format(org.staffLimit)} staff</span>
                    </div>
                    <div className="text-sm tabular-nums">
                      <span className="block text-xs text-secondary lg:sr-only">Storage used</span>
                      {formatStorage(org.storageUsedBytes)} <span className="text-secondary">/ {formatStorage(org.storageLimitBytes)}</span>
                      <span className="block text-xs text-secondary">{money.format(org.totalRevenueInr)} captured</span>
                    </div>
                    <Link to={'/app/admin/organizations/' + org.id + (queryString ? '?' + queryString : '')}
                      aria-label={(isSuperAdmin ? 'Manage ' : 'View ') + org.name} className={dashboardControl + ' justify-self-end'}>
                      {isSuperAdmin ? 'Manage' : 'View'} <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {(totalPages > 1 || page > 1) && <nav aria-label="Organization pages" className="flex flex-wrap items-center justify-end gap-3">
            <button type="button" className={dashboardControl} disabled={page === 1} onClick={() => setParams({ page: page - 1 })}>Previous</button>
            <span className="text-sm text-secondary">Page {page} of {totalPages}</span>
            <button type="button" className={dashboardControl} disabled={page >= totalPages} onClick={() => setParams({ page: page + 1 })}>Next</button>
          </nav>}
        </>}
      </section>
    </div>
  );
}
