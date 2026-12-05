import { Activity, Award, BarChart3, Brain, Building2, Link2, ScrollText, Settings, Shield, Target, Users } from 'lucide-react';
import { Navigate, useMatch } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import DashboardShell, { type DashboardNavItem } from './DashboardShell';

const organizations: DashboardNavItem = { name: 'Organizations', path: '/app/admin/organizations', icon: Building2 };
const superAdminGroups = [
  { label: 'Platform', items: [
    { name: 'Overview', path: '/app/admin', icon: Activity, end: true },
    organizations,
    { name: 'Users', path: '/app/admin/users', icon: Users },
    { name: 'Trades', path: '/app/admin/trades', icon: BarChart3 },
    { name: 'Strategies', path: '/app/admin/strategies', icon: Target },
    { name: 'Affiliates', path: '/app/admin/affiliates', icon: Award },
    { name: 'Rules library', path: '/app/admin/rules', icon: Shield },
    { name: 'Brokers', path: '/app/admin/brokers', icon: Link2 },
  ] },
  { label: 'System', items: [
    { name: 'AI Coach', path: '/app/admin/ai', icon: Brain },
    { name: 'Audit logs', path: '/app/admin/audit', icon: ScrollText },
    { name: 'Settings', path: '/app/admin/settings', icon: Settings },
  ] },
];

export default function AdminLayout() {
  const role = useAuthStore((state) => state.profile?.role);
  const organizationsRoute = useMatch('/app/admin/organizations/*');

  if (role !== 'SUPER_ADMIN' && role !== 'ADMIN') return <Navigate to="/app" replace />;
  if (role === 'ADMIN' && !organizationsRoute) return <Navigate to={organizations.path} replace />;

  const isSuperAdmin = role === 'SUPER_ADMIN';
  return <DashboardShell title={isSuperAdmin ? 'Super Admin' : 'Admin'} description="RiskRule"
    groups={isSuperAdmin ? superAdminGroups : [{ items: [organizations] }]} />;
}
