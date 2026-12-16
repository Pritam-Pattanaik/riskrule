import { Activity, Award, CreditCard, FolderLock, Layers, UserCog, Users } from 'lucide-react';
import { Navigate, matchPath, useLocation } from 'react-router-dom';
import { useAuthStore, type OrgRole } from '../../stores/authStore';
import DashboardShell, { type DashboardNavItem } from './DashboardShell';

const organizationManagers: OrgRole[] = ['ORG_OWNER', 'ORG_ADMIN'];
const instituteNavigation: Array<DashboardNavItem & { roles?: OrgRole[] }> = [
  { name: 'Overview', path: '/app/org', icon: Activity, end: true },
  { name: 'Students', path: '/app/org/students', icon: Users },
  { name: 'Batches and rules', path: '/app/org/batches', icon: Layers },
  { name: 'Teachers and staff', path: '/app/org/staff', icon: UserCog, roles: organizationManagers },
  { name: 'Study vault', path: '/app/org/vault', icon: FolderLock },
  { name: 'Insights', path: '/app/org/analytics', icon: Award, roles: [...organizationManagers, 'TEACHER'] },
  { name: 'Billing and audit', path: '/app/org/billing', icon: CreditCard, roles: organizationManagers },
];

const roleLabels: Record<OrgRole, string> = {
  ORG_OWNER: 'Owner', ORG_ADMIN: 'Institute admin', TEACHER: 'Teacher', STAFF: 'Staff', STUDENT: 'Student',
};

export default function OrgLayout() {
  const organization = useAuthStore((state) => state.organization);
  const { pathname } = useLocation();
  if (!organization || organization.role === 'STUDENT') return <Navigate to="/app" replace />;

  const current = instituteNavigation.find(({ path, end }) => matchPath({ path, end: end ?? false }, pathname));
  if (current?.roles && !current.roles.includes(organization.role)) return <Navigate to="/app/org" replace />;

  const items = instituteNavigation.filter(({ path, roles }) =>
    (!roles || roles.includes(organization.role)) && (organization.status !== 'EXPIRED' || path === '/app/org/billing'));
  return <DashboardShell title={organization.name} description={roleLabels[organization.role]} groups={[{ items }]} institute />;
}
