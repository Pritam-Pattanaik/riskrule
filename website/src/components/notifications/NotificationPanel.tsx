import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { AlertTriangle, ArrowUpRight, Bell, Check, Volume2, VolumeX, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/cn';
import { useNotificationSound } from '../../hooks/useNotificationSound';
import { notificationActionPath, useNotificationStore, type NotificationFilter } from '../../stores/notificationStore';
import { NotificationCard } from './NotificationCard';

const categories: NotificationFilter[] = ['Trading', 'Risk', 'Market', 'AI', 'Reports'];
const minimalButton = 'inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium text-secondary hover:bg-surface-2 hover:text-primary focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-45';

export function NotificationPanel() {
  const items = useNotificationStore(state => state.notifications);
  const filter = useNotificationStore(state => state.filter);
  const setFilter = useNotificationStore(state => state.setFilter);
  const open = useNotificationStore(state => state.isPanelOpen);
  const setOpen = useNotificationStore(state => state.setPanelOpen);
  const connected = useNotificationStore(state => state.isConnected);
  const loading = useNotificationStore(state => state.isLoading);
  const error = useNotificationStore(state => state.error);
  const actionError = useNotificationStore(state => state.actionError);
  const soundEnabled = useNotificationStore(state => state.soundEnabled);
  const setSoundEnabled = useNotificationStore(state => state.setSoundEnabled);
  const fetchNotifications = useNotificationStore(state => state.fetchNotifications);
  const markAll = useNotificationStore(state => state.markAllAsRead);
  const clearAll = useNotificationStore(state => state.clearAll);
  const unread = items.filter(item => !item.isRead).length;
  const shown = items.filter(item => filter === 'All' || (filter === 'Unread' ? !item.isRead : item.category === filter));
  const trigger = useRef<HTMLElement | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  function changeOpen(next: boolean) {
    if (!next) setConfirmClear(false);
    setOpen(next);
  }

  return (
    <Dialog.Root open={open} onOpenChange={changeOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[85] bg-black/40" />
        <Dialog.Content className="fixed inset-y-0 right-0 z-[86] flex w-full max-w-md flex-col border-l border-border bg-surface text-primary shadow-floating outline-none"
          onOpenAutoFocus={() => { trigger.current = document.activeElement instanceof HTMLElement ? document.activeElement : null; }}
          onCloseAutoFocus={event => {
            event.preventDefault();
            if (trigger.current?.isConnected && trigger.current.getClientRects().length) trigger.current.focus();
            else document.querySelector<HTMLElement>('[data-notification-trigger]')?.focus();
            setConfirmClear(false);
          }}>
          <header className="shrink-0 border-b border-border px-4 py-4 sm:px-5">
            <div className="flex items-start justify-between gap-2">
              <div><Dialog.Title className="text-lg font-semibold">Notifications</Dialog.Title>
                <Dialog.Description className="mt-1 text-sm text-secondary">{unread} unread · {connected ? 'Live updates' : 'Connecting to live updates'}</Dialog.Description></div>
              <div className="flex items-center gap-1">
                <button type="button" aria-label="Notification sound" aria-pressed={soundEnabled} onClick={() => setSoundEnabled(!soundEnabled)} className={cn(minimalButton, 'w-10 px-0')}>
                  {soundEnabled ? <Volume2 size={17} aria-hidden="true" /> : <VolumeX size={17} aria-hidden="true" />}
                </button>
                <Dialog.Close aria-label="Close notifications" className={cn(minimalButton, 'w-10 px-0')}><X size={18} aria-hidden="true" /></Dialog.Close>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <div role="group" aria-label="Notification filters" className="flex rounded-lg border border-border bg-surface-1 p-0.5">
                {(['All', 'Unread'] as const).map(option => <button key={option} type="button" onClick={() => setFilter(option)} aria-pressed={filter === option}
                  className={cn('min-h-9 rounded-md px-3 text-xs font-medium focus-visible:ring-2 focus-visible:ring-accent', filter === option ? 'bg-surface text-primary shadow-xs' : 'text-secondary hover:text-primary')}>{option}</button>)}
              </div>
              <select aria-label="Notification category" value={categories.includes(filter) ? filter : ''} onChange={event => setFilter((event.target.value || 'All') as NotificationFilter)}
                className="min-h-10 rounded-lg border border-border bg-surface px-2 text-sm text-secondary focus-visible:ring-2 focus-visible:ring-accent">
                <option value="">All categories</option>{categories.map(category => <option key={category}>{category}</option>)}
              </select>
              <button type="button" disabled={!unread} onClick={() => void markAll()} className={cn(minimalButton, 'ml-auto px-2 text-xs')}>Mark all read</button>
            </div>
          </header>

          {actionError && <p role="alert" className="border-b border-border px-4 py-3 text-sm text-danger">{actionError}</p>}
          {error && <div role="alert" className="flex items-center justify-between gap-2 border-b border-border px-4 py-2 text-sm text-danger">{error}<button type="button" className={minimalButton} onClick={() => void fetchNotifications()}>Retry</button></div>}
          <div className="min-h-0 flex-1 overflow-y-auto">
            {shown.length > 0 ? shown.map(item => <NotificationCard key={item.id} item={item} />) : (
              <div className="flex min-h-48 flex-col items-center justify-center gap-2 px-5 text-center text-secondary">
                <Bell size={20} aria-hidden="true" />
                <p className="text-sm" role="status">{loading ? 'Loading notifications…' : error ? 'Notification history is unavailable.' : filter === 'Unread' ? 'You’re caught up.' : 'No notifications in this view.'}</p>
              </div>
            )}
          </div>

          <footer className="shrink-0 border-t border-border px-4 py-3 sm:px-5">
            {confirmClear && <div className="mb-2 flex flex-wrap items-center gap-2 text-sm"><span>Delete your notification history?</span>
              <button type="button" className={cn(minimalButton, 'text-danger')} onClick={() => { void clearAll(); setConfirmClear(false); }}>Delete all</button>
              <button type="button" className={minimalButton} onClick={() => setConfirmClear(false)}>Cancel</button>
            </div>}
            <div className="flex flex-wrap justify-between gap-2">
              <Link className={minimalButton} to="/app/settings?tab=notifications" onClick={() => changeOpen(false)}>Notification settings</Link>
              {!confirmClear && <button type="button" className={minimalButton} disabled={!items.length} onClick={() => setConfirmClear(true)}>Clear history</button>}
            </div>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function NotificationBanner() {
  const item = useNotificationStore(state => state.arrivals[0]);
  const open = useNotificationStore(state => state.isPanelOpen);
  const setOpen = useNotificationStore(state => state.setPanelOpen);
  const dismiss = useNotificationStore(state => state.dismissArrival);
  const markRead = useNotificationStore(state => state.markAsRead);
  const [heldId, setHeldId] = useState<string | null>(null);
  const { playSound } = useNotificationSound();

  useEffect(() => useNotificationStore.subscribe((next, previous) => {
    const arrival = next.arrivals.at(-1);
    if (arrival && !previous.arrivals.some(item => item.id === arrival.id)) playSound(arrival.priority);
  }), [playSound]);

  useEffect(() => {
    if (!item || heldId === item.id) return;
    const timeout = window.setTimeout(() => dismiss(item.id), item.priority === 'Critical' ? 10000 : 6500);
    return () => window.clearTimeout(timeout);
  }, [item, heldId, dismiss]);

  if (!item || open) return null;

  const actionPath = notificationActionPath(item.actionUrl);
  const important = item.priority === 'Critical' || item.priority === 'Warning';
  const Icon = important ? AlertTriangle : item.priority === 'Success' ? Check : Bell;
  const iconColor = item.priority === 'Critical' ? 'text-danger' : item.priority === 'Warning' ? 'text-warning' : item.priority === 'Success' ? 'text-success' : 'text-accent';
  const dismissCurrent = () => { dismiss(item.id); setHeldId(null); };

  return (
    <div className="pointer-events-none fixed inset-0 z-[80] grid place-items-center p-4" aria-label="New notification">
      <div key={item.id} className="pointer-events-auto grid w-full max-w-[26rem] grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-2.5 rounded-xl border border-border bg-surface/[0.93] p-3 text-primary shadow-floating backdrop-blur-md motion-safe:animate-fade-in"
        onPointerEnter={() => setHeldId(item.id)} onPointerLeave={event => setHeldId(event.currentTarget.contains(document.activeElement) ? item.id : null)}
        onFocus={() => setHeldId(item.id)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setHeldId(event.currentTarget.matches(':hover') ? item.id : null); }}>
        <span className={cn('flex size-8 items-center justify-center rounded-lg bg-surface-1', iconColor)}><Icon size={16} aria-hidden="true" /></span>
        <div className="min-w-0">
          <div role={item.priority === 'Critical' ? 'alert' : 'status'}>
            <p className="text-xs font-medium text-secondary">{item.category} · {item.priority}</p>
            <p className="mt-0.5 break-words text-sm font-semibold">{item.title}</p>
            <p className="mt-0.5 line-clamp-2 break-words text-sm leading-5 text-secondary">{item.description}</p>
          </div>
          <div className="mt-1 flex flex-wrap gap-x-2">
            <button type="button" className="inline-flex min-h-9 items-center rounded-md px-1.5 text-xs font-medium text-accent hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-accent"
              onClick={() => { dismissCurrent(); setOpen(true); }}>View notifications</button>
            {actionPath && item.actionLabel && <Link to={actionPath} className="inline-flex min-h-9 items-center gap-1 rounded-md px-1.5 text-xs font-medium text-secondary hover:bg-surface-2 hover:text-primary focus-visible:ring-2 focus-visible:ring-accent"
              onClick={() => { dismissCurrent(); void markRead(item.id); }}>{item.actionLabel}<ArrowUpRight size={13} aria-hidden="true" /></Link>}
          </div>
        </div>
        <button type="button" aria-label="Dismiss alert banner" className={cn(minimalButton, 'min-h-10 w-10 px-0')} onClick={dismissCurrent}><X size={16} aria-hidden="true" /></button>
      </div>
    </div>
  );
}
