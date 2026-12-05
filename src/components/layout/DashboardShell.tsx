import { Suspense, useEffect, type ReactNode } from 'react';
import { Activity, Building2, ChevronLeft, ChevronRight, Menu, X, type LucideIcon } from 'lucide-react';
import { NavLink, Outlet, matchPath, useLocation } from 'react-router-dom';
import * as Dialog from '@radix-ui/react-dialog';
import { useUIStore } from '../../stores/uiStore';
import { cn } from '../../lib/cn';
import { ErrorBoundary } from '../ui/ErrorBoundary';
import { PageLoadingFallback } from '../ui/PageLoadingFallback';
import UserProfileDropdown from './UserProfileDropdown';
import PageWrapper from './PageWrapper';

export interface DashboardNavItem {
  name: string;
  path: string;
  icon: LucideIcon;
  end?: boolean;
}

interface DashboardGroup {
  label?: string;
  items: DashboardNavItem[];
}

function Navigation({ groups, expanded, close }: {
  groups: DashboardGroup[]; expanded: boolean; close?: () => void;
}) {
  return (
    <nav aria-label="Dashboard navigation" className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
      {groups.map(({ label, items }) => (
        <div key={label ?? items[0]?.path} className="space-y-1">
          {expanded && label && <p className="px-2 pb-1 text-xs font-medium text-secondary">{label}</p>}
          {items.map(({ name, path, icon: Icon, end }) => (
            <NavLink key={path} to={path} end={end} onClick={close} aria-label={!expanded ? name : undefined}
              title={!expanded ? name : undefined}
              className={({ isActive }) => cn(
                'flex min-h-10 items-center gap-3 rounded-lg text-sm font-medium',
                expanded ? 'px-2' : 'justify-center',
                isActive ? 'bg-accent/10 text-accent' : 'text-secondary hover:bg-surface-2 hover:text-primary',
              )}
            >
              <Icon size={18} aria-hidden="true" className="shrink-0" />
              {expanded && <span className="truncate">{name}</span>}
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  );
}

export default function DashboardShell({ title, description, groups, institute = false }: {
  title: string; description?: ReactNode; groups: DashboardGroup[]; institute?: boolean;
}) {
  const { pathname } = useLocation();
  const expanded = useUIStore((state) => state.desktopSidebarExpanded);
  const toggleExpanded = useUIStore((state) => state.toggleDesktopSidebar);
  const open = useUIStore((state) => state.sidebarOpen);
  const setOpen = useUIStore((state) => state.setSidebarOpen);
  const active = groups.flatMap((group) => group.items).find(({ path, end }) => matchPath({ path, end: end ?? false }, pathname));
  const WorkspaceIcon = institute ? Building2 : Activity;

  useEffect(() => {
    setOpen(false);
  }, [pathname, setOpen]);

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)');
    const closeOnDesktop = (event: MediaQueryListEvent) => { if (event.matches) setOpen(false); };
    desktop.addEventListener('change', closeOnDesktop);
    return () => desktop.removeEventListener('change', closeOnDesktop);
  }, [setOpen]);

  const identity = (
    <div className="min-w-0">
      <p className="truncate text-sm font-semibold text-primary" title={title}>{title}</p>
      {description && <p className="truncate text-xs text-secondary">{description}</p>}
    </div>
  );

  return (
    <div className="trading-desk flex h-dvh w-full overflow-hidden bg-canvas text-primary">
      <aside className={cn('hidden shrink-0 flex-col border-r border-border bg-surface lg:flex', expanded ? 'w-60' : 'w-16')}>
        <div className={cn('flex min-h-16 items-center gap-2 p-3', expanded ? 'justify-between' : 'justify-center')}>
          {expanded && <div className="flex min-w-0 items-center gap-2"><WorkspaceIcon size={18} aria-hidden="true" className="shrink-0 text-accent" />{identity}</div>}
          <button type="button" aria-label={expanded ? 'Collapse navigation' : 'Expand navigation'} aria-expanded={expanded}
            onClick={toggleExpanded} className="grid size-10 shrink-0 place-items-center rounded-lg text-secondary hover:bg-surface-2">
            {expanded ? <ChevronLeft size={18} aria-hidden="true" /> : <ChevronRight size={18} aria-hidden="true" />}
          </button>
        </div>
        <Navigation groups={groups} expanded={expanded} />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex min-h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <Dialog.Root open={open} onOpenChange={setOpen}>
              <Dialog.Trigger asChild>
                <button type="button" aria-label="Open navigation" className="grid size-10 shrink-0 place-items-center rounded-lg hover:bg-surface-2 lg:hidden">
                  <Menu size={20} aria-hidden="true" />
                </button>
              </Dialog.Trigger>
              <Dialog.Portal>
                <Dialog.Overlay className="fixed inset-0 z-40 bg-black/50 lg:hidden" />
                <Dialog.Content aria-describedby={undefined} className="trading-desk fixed inset-y-0 left-0 z-50 flex w-64 max-w-full flex-col bg-surface text-primary lg:hidden">
                  <div className="flex min-h-16 items-center justify-between gap-2 px-4">
                    <Dialog.Title className="truncate text-sm font-semibold">{title}</Dialog.Title>
                    <Dialog.Close className="grid size-10 shrink-0 place-items-center rounded-lg hover:bg-surface-2" aria-label="Close navigation">
                      <X size={20} aria-hidden="true" />
                    </Dialog.Close>
                  </div>
                  <Navigation groups={groups} expanded close={() => setOpen(false)} />
                </Dialog.Content>
              </Dialog.Portal>
            </Dialog.Root>
            <span className="truncate text-sm font-medium text-secondary">{active?.name ?? title}</span>
          </div>
          <UserProfileDropdown institute={institute} />
        </header>
        <PageWrapper>
          <main>
            <ErrorBoundary>
              <Suspense fallback={<PageLoadingFallback />}><Outlet /></Suspense>
            </ErrorBoundary>
          </main>
        </PageWrapper>
      </div>
    </div>
  );
}
