import React, { useState, useCallback } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { Bell, RefreshCw, ChevronRight, Menu, Search, Crown } from 'lucide-react';
import { useUIStore } from '../../stores/uiStore';
import { useAuthStore } from '../../stores/authStore';
import { useBrokerStore } from '../../stores/brokerStore';
import { useTradeStore } from '../../stores/tradeStore';
import { cn } from '../../lib/cn';
import { Button } from '../ui/Button';
import { CMD_KEY } from '../../lib/osUtils';
import { useNotificationStore } from '../../stores/notificationStore';
import { getBrokerProvider } from '../../lib/brokers/brokerRegistry';

function relativeTime(date: Date): string {
  const diff = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diff < 10)  return 'just now';
  if (diff < 60)  return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export default function Header({ onSearch, showNotifications = false }: { onSearch?: () => void; showNotifications?: boolean }) {
  const location = useLocation();
  const { setSidebarOpen } = useUIStore();
  const { profile, organization } = useAuthStore();
  const connections = useBrokerStore(state => state.connections);
  const syncConnection = useBrokerStore(state => state.syncConnection);
  const fetchTrades = useTradeStore(s => s.fetchTrades);
  const setPanelOpen = useNotificationStore(state => state.setPanelOpen);
  const unread = useNotificationStore(state => state.notifications.some(item => !item.isRead));

  const [isSyncing, setIsSyncing] = useState(false);
  const [lastManualSync, setLastManualSync] = useState<Date | null>(null);
  const slug = location.pathname.split('/')[2] ?? '';
  const section = ['markets', 'flow', 'ai-coach'].includes(slug) ? 'Research'
    : ['trades', 'journal', 'strategies', 'vault', 'goals', 'analytics'].includes(slug) ? 'Trading journal'
    : ['affiliate', 'settings', 'support'].includes(slug) ? 'Account' : 'Overview';

  const latestSyncedAt = React.useMemo(() => {
    const times = connections
      .filter(c => c.isActive && c.lastSyncedAt)
      .map(c => new Date(c.lastSyncedAt!).getTime())
      .filter(t => !isNaN(t));
    const extra = lastManualSync ? lastManualSync.getTime() : 0;
    if (times.length === 0 && !extra) return null;
    return new Date(Math.max(...times, extra));
  }, [connections, lastManualSync]);

  const handleSync = useCallback(async () => {
    if (isSyncing) return;
    const active = connections.filter(c => c.isActive && getBrokerProvider(c.broker)?.syncStatus === 'ACTIVE');
    if (!active.length) return;
    setIsSyncing(true);
    try {
      const results = await Promise.allSettled(active.map(c => syncConnection(c.broker)));
      await fetchTrades();
      if (results.every(r => r.status === 'fulfilled' && !r.value.error && !r.value.alreadySyncing)) setLastManualSync(new Date());
    } finally {
      setIsSyncing(false);
    }
  }, [isSyncing, connections, syncConnection, fetchTrades]);

  const hasSyncableConnection = connections.some(c => c.isActive && getBrokerProvider(c.broker)?.syncStatus === 'ACTIVE');

  return (
    <>
      <header className="flex h-14 min-w-0 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface px-3 sm:px-6">

        {/* Left — Mobile menu + Breadcrumbs */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <Button variant="ghost" size="icon-sm" className="lg:hidden" onClick={() => setSidebarOpen(true)} aria-label="Open sidebar">
            <Menu className="h-4 w-4" />
          </Button>
          <nav className="flex min-w-0 items-center gap-2 text-xs text-secondary" aria-label="Breadcrumb">
            <Link to="/app" className="hidden rounded transition-colors hover:text-accent sm:inline">Workspace</Link><ChevronRight className="hidden sm:block" size={13} aria-hidden="true" />
            <span className="truncate font-medium text-primary">{section}</span>
          </nav>
        </div>

        {/* Right — search, upgrade CTA, and sync status */}
        <div className="flex items-center gap-2 shrink-0 ml-auto">
          {!organization && profile?.role !== 'SUPER_ADMIN' && profile?.plan !== 'ELITE' && (
            <Link
              to="/app/settings?tab=billing"
              className="hidden sm:inline-flex h-8 items-center gap-1.5 rounded-lg border border-accent/30 bg-accent/10 px-2.5 text-xs font-semibold text-accent transition-colors hover:bg-accent/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Crown size={13} aria-hidden="true" />
              <span>{profile?.plan === 'PRO' ? 'Upgrade to ELITE' : 'Upgrade plan'}</span>
            </Link>
          )}
          {showNotifications && <button type="button" aria-label={unread ? 'Notifications, unread alerts' : 'Notifications'} data-notification-trigger onClick={() => setPanelOpen(true)}
            className="relative flex h-10 w-9 items-center justify-center rounded-lg text-secondary hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-accent lg:hidden">
            <Bell size={18} aria-hidden="true" />
            {unread && <span aria-hidden="true" className="absolute right-2 top-2 h-2 w-2 rounded-full border border-surface bg-accent" />}
          </button>}
          {onSearch && (
            <button
              onClick={onSearch}
              aria-label="Search workspace"
              className="flex h-8 items-center gap-2 rounded-lg border border-border bg-surface-1 px-2.5 text-tertiary outline-none transition-colors hover:bg-surface-2 hover:text-secondary focus-visible:ring-2 focus-visible:ring-accent sm:w-56 lg:hidden"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden flex-1 text-left text-[13px] sm:inline">Search</span>
              <kbd className="hidden rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] sm:inline">{CMD_KEY} K</kbd>
            </button>
          )}
          {hasSyncableConnection && (
            <div className="flex items-center gap-2">
              <span className="hidden text-xs tabular-nums text-secondary sm:inline">
                {latestSyncedAt ? `Synced ${relativeTime(latestSyncedAt)}` : 'Not synced'}
              </span>
              <button
                onClick={handleSync}
                disabled={isSyncing}
                title="Force sync broker trades"
                aria-label="Force sync broker trades"
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-lg',
                  'text-tertiary hover:text-primary hover:bg-surface-2 transition-colors',
                  'focus:outline-none focus-ring disabled:opacity-40'
                )}
              >
                <RefreshCw className={cn('h-3.5 w-3.5', isSyncing && 'animate-spin text-accent')} />
              </button>
            </div>
          )}
        </div>
      </header>


    </>
  );
}
