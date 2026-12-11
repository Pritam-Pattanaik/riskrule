import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowRight, Database, Layers, ShieldAlert, TrendingUp, Users } from 'lucide-react';
import { DashboardHeading, DashboardRefresh, DashboardState, dashboardControl, dashboardPanel } from '../../components/dashboard/DashboardParts';
import { formatStorage } from '../../lib/formatStorage';
import { orgApi } from '../../lib/orgApi';
import { useAuthStore } from '../../stores/authStore';

const flagLabels: Record<string, string> = {
  RULE_BREACH_TODAY: 'Rule breach today',
  CRITICAL_BEHAVIOR_PATTERN: 'Critical behavior pattern',
  LOW_DISCIPLINE: 'Low discipline score',
  INACTIVE_3D: 'Inactive for 3 days or more',
};

export default function OrgOverview() {
  const sessionOrg = useAuthStore((state) => state.organization);
  const userId = useAuthStore((state) => state.user?.id);
  const role = sessionOrg?.role;
  const canManage = role === 'ORG_OWNER' || role === 'ORG_ADMIN';
  const isTeacher = role === 'TEACHER';
  const overview = useQuery({
    queryKey: ['institute-overview', sessionOrg?.id, userId, role],
    queryFn: ({ signal }) => orgApi.getOverview(signal),
  });
  const organization = overview.data?.organization;
  const kpis = overview.data?.kpis;
  const storageLimit = Number(organization?.storageLimitBytes ?? 0);
  const storageUsed = Number(organization?.storageUsedBytes ?? 0);
  const expiryError = (overview.error as { code?: string } | null)?.code === 'ORG_ACCESS_EXPIRED';
  const summary = kpis && organization && [
    {
      label: isTeacher ? 'Assigned students' : 'Active student seats',
      value: isTeacher ? String(kpis.activeStudents) : kpis.activeStudents + ' / ' + kpis.seatLimit,
      caption: isTeacher ? kpis.activeBatches + ' active assigned batches' : kpis.activeStaff + ' / ' + kpis.staffLimit + ' staff seats used',
      icon: Users,
    },
    {
      label: 'Average discipline',
      value: kpis.avgDisciplineScore == null ? '—' : kpis.avgDisciplineScore + ' / 100',
      caption: kpis.activeTradersToday + ' students traded today', icon: TrendingUp,
    },
    {
      label: 'Rule breaches today', value: String(kpis.breachesToday),
      caption: 'India trading day', icon: ShieldAlert,
    },
    ...(canManage ? [{
      label: 'Storage used', value: formatStorage(organization.storageUsedBytes),
      caption: 'Of ' + formatStorage(organization.storageLimitBytes) + ' · ' + organization.aiCreditsUsed + ' of ' + organization.aiCreditsLimit + ' AI credits',
      icon: Database,
    }] : []),
  ];

  return (
    <div className="space-y-6">
      <DashboardHeading title={(organization?.name ?? sessionOrg?.name ?? 'Institute') + ' dashboard'}
        description={<>{organization?.orgCode ?? sessionOrg?.orgCode}{isTeacher ? ' · Your assigned batches' : organization?.status === 'TRIAL' ? ' · Trial access' : ''}</>}
        actions={<>
          <Link to="/app/org/students" className={dashboardControl + ' desk-primary'}>
            <Users size={16} aria-hidden="true" />{canManage ? 'Manage students' : 'View students'}
          </Link>
          <DashboardRefresh busy={overview.isFetching} refresh={() => void overview.refetch()} />
        </>} />
      {overview.isPending && <DashboardState message="Loading institute dashboard…" pending />}
      {overview.isError && (expiryError ? (
        <div role="alert" className={dashboardPanel + ' flex flex-wrap items-center justify-between gap-3 p-4 text-sm'}>
          Institute access has expired.
          {canManage && <Link to="/app/org/billing" className={dashboardControl}>Open billing</Link>}
        </div>
      ) : <DashboardState message="Could not refresh the institute dashboard." retry={() => void overview.refetch()} />)}

      {summary && <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {summary.map(({ label, value, caption, icon: Icon }) => (
          <div key={label} className={dashboardPanel + ' space-y-2 p-4'}>
            <dt className="flex items-start justify-between gap-2 text-sm text-secondary">{label}<Icon size={16} aria-hidden="true" className="shrink-0 text-accent" /></dt>
            <dd className="break-words text-xl font-semibold tabular-nums">{value}</dd>
            <dd className="text-xs text-secondary">{caption}</dd>
            {label === 'Storage used' && storageLimit > 0 && <progress aria-label="Storage used" value={Math.min(storageUsed, storageLimit)} max={storageLimit}
              className="block h-2 w-full accent-accent" />}
          </div>
        ))}
      </dl>}

      {overview.data && <section aria-labelledby="review-heading" className={dashboardPanel + ' overflow-hidden'}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="space-y-1">
            <h2 id="review-heading" className="text-lg font-semibold">Students needing review</h2>
            <p className="text-sm text-secondary">{isTeacher ? 'Risk and inactivity signals from your assigned students.' : 'Risk and inactivity signals from active students.'}</p>
          </div>
          <Link to="/app/org/batches" className={dashboardControl}><Layers size={16} aria-hidden="true" /> Batches and rules</Link>
        </div>
        {overview.data.redFlagRadar.length === 0 ? (
          <p className="px-4 pb-4 text-sm text-secondary">{kpis?.activeStudents ? 'No students are flagged for review.' : 'No active students in this view.'}</p>
        ) : (
          <ul className="divide-y divide-border">
            {overview.data.redFlagRadar.map((student) => (
              <li key={student.studentUserId} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                <div className="min-w-0 space-y-1">
                  <p className="break-words text-sm font-semibold">{student.fullName || student.orgLoginId}</p>
                  <p className="break-words text-xs text-secondary">{[student.orgLoginId, ...student.batchNames].join(' · ')}</p>
                  <ul className="flex flex-wrap gap-2">
                    {student.flags.map((flag) => <li key={flag} className="rounded-md bg-warning/10 px-2 py-1 text-xs text-warning">{flagLabels[flag] ?? flag}</li>)}
                  </ul>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {student.avgDisciplineScore != null && <span className="text-xs text-secondary">Discipline {student.avgDisciplineScore} / 100</span>}
                  <Link to={'/app/org/students/' + student.studentUserId} aria-label={'Review ' + (student.fullName || student.orgLoginId)} className={dashboardControl}>
                    Review <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>}
    </div>
  );
}
