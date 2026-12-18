import type { ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';
import { cn } from '../../lib/cn';

export const dashboardPanel = 'min-w-0 rounded-xl border border-border bg-surface';
export const dashboardControl = 'inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-primary hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-60';

export function DashboardHeading({ title, description, actions }: {
  title: string; description?: ReactNode; actions?: ReactNode;
}) {
  return (
    <header className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
      <div className="min-w-0 space-y-1">
        <h1 className="break-words text-balance text-2xl font-semibold text-primary sm:text-3xl">{title}</h1>
        {description && <p className="text-pretty text-sm text-secondary">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function DashboardRefresh({ busy, refresh }: { busy: boolean; refresh: () => void }) {
  return (
    <button type="button" disabled={busy} onClick={refresh} className={dashboardControl}>
      <RefreshCw size={16} aria-hidden="true" className={cn(busy && 'motion-safe:animate-spin')} />
      Refresh
    </button>
  );
}

export function DashboardState({ message, retry, pending = false }: {
  message: string; retry?: () => void; pending?: boolean;
}) {
  return (
    <div role={retry && !pending ? 'alert' : 'status'} className={cn(dashboardPanel, 'flex flex-wrap items-center justify-between gap-3 p-4 text-sm text-secondary')}>
      <p>{message}</p>
      {retry && <button type="button" disabled={pending} className={dashboardControl} onClick={retry}>Retry</button>}
    </div>
  );
}
