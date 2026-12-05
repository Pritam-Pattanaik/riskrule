import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Activity,
  Award,
  Building2,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  FolderLock,
  Layers,
  ShieldAlert,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useAuthStore, type OrgRole } from '../../stores/authStore';
import { useUIStore } from '../../stores/uiStore';
import { cn } from '../../lib/cn';
import UserProfileDropdown from './UserProfileDropdown';

interface OrgNavItem {
  name: string;
  path: string;
  icon: React.ElementType;
  roles: OrgRole[];
}

const ORG_NAV_ITEMS: OrgNavItem[] = [
  { name: 'Command Center', path: '/app/org', icon: Activity, roles: ['ORG_OWNER', 'ORG_ADMIN', 'TEACHER', 'STAFF'] },
  { name: 'Students', path: '/app/org/students', icon: Users, roles: ['ORG_OWNER', 'ORG_ADMIN', 'TEACHER', 'STAFF'] },
  { name: 'Batches & Rules', path: '/app/org/batches', icon: Layers, roles: ['ORG_OWNER', 'ORG_ADMIN', 'TEACHER', 'STAFF'] },
  { name: 'Teachers & Staff', path: '/app/org/staff', icon: UserCog, roles: ['ORG_OWNER', 'ORG_ADMIN'] },
  { name: 'R2 Study Vault', path: '/app/org/vault', icon: FolderLock, roles: ['ORG_OWNER', 'ORG_ADMIN', 'TEACHER', 'STAFF'] },
  { name: 'Academy Insights', path: '/app/org/analytics', icon: Award, roles: ['ORG_OWNER', 'ORG_ADMIN', 'TEACHER'] },
  { name: 'Billing & Audit', path: '/app/org/billing', icon: CreditCard, roles: ['ORG_OWNER', 'ORG_ADMIN'] },
];

export default function OrgSidebar() {
  const location = useLocation();
  const { organization } = useAuthStore();
  const { sidebarOpen, setSidebarOpen, desktopSidebarExpanded, toggleDesktopSidebar } = useUIStore();

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname, setSidebarOpen]);

  const role = organization?.role;
  const visibleItems = ORG_NAV_ITEMS.filter((item) => role && item.roles.includes(role) &&
    (organization?.status !== 'EXPIRED' || item.path === '/app/org/billing'));

  const renderContent = (mobile = false) => {
    const expanded = mobile || desktopSidebarExpanded;
    return (
      <div className="flex flex-col h-full overflow-hidden bg-surface-0 border-r border-border">
        <div
          className={cn(
            'flex items-center p-4 shrink-0 h-[68px]',
            expanded ? 'justify-between' : 'justify-center',
          )}
        >
          {expanded && (
            <div className="min-w-0 flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-accent/15 flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4 text-accent" />
              </div>
              <div className="min-w-0">
                <p className="font-display font-bold text-primary text-sm truncate">{organization?.name || 'Institute'}</p>
                <p className="text-[11px] font-mono text-tertiary truncate">
                  {organization?.orgCode} · {organization?.role}
                </p>
              </div>
            </div>
          )}

          {!mobile ? (
            <button
              onClick={toggleDesktopSidebar}
              className="hidden lg:flex items-center justify-center w-6 h-6 rounded-md hover:bg-surface-2 text-tertiary hover:text-secondary transition-colors shrink-0"
              aria-label="Toggle sidebar"
            >
              {desktopSidebarExpanded ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
            </button>
          ) : (
            <button
              onClick={() => setSidebarOpen(false)}
              className="flex items-center justify-center w-8 h-8 rounded-md hover:bg-surface-2 text-tertiary hover:text-secondary"
              aria-label="Close navigation"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto px-3 space-y-1 pb-4">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.path === '/app/org'
                ? location.pathname === '/app/org'
                : location.pathname.startsWith(item.path);

            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  'flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
                  active
                    ? 'bg-accent/15 text-accent border border-accent/20'
                    : 'text-secondary hover:bg-surface-1 hover:text-primary',
                )}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {expanded && <span className="truncate">{item.name}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-border space-y-2">
          {expanded && organization?.status === 'TRIAL' && (
            <div className="rounded-lg bg-warning/10 border border-warning/20 px-3 py-2 text-xs text-warning flex items-center gap-2">
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              <span>Trial Workspace ({organization.seatLimit} seats)</span>
            </div>
          )}
          <UserProfileDropdown collapsed={!expanded} />
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={cn(
          'hidden lg:block fixed inset-y-0 left-0 z-30 transition-all duration-200',
          desktopSidebarExpanded ? 'w-[240px]' : 'w-[68px]',
        )}
      >
        {renderContent(false)}
      </aside>

      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-10 w-[260px] h-full">{renderContent(true)}</div>
        </div>
      )}
    </>
  );
}
