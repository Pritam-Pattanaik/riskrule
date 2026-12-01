import { memo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, Trash2 } from 'lucide-react';
import { notificationActionPath, useNotificationStore, type NotificationItem } from '../../stores/notificationStore';
import { cn } from '../../lib/cn';

const priorityColor = {
  Critical: 'text-danger', Warning: 'text-warning', Success: 'text-success', Information: 'text-secondary',
};

export const NotificationCard = memo(function NotificationCard({ item }: { item: NotificationItem }) {
  const markAsRead = useNotificationStore(state => state.markAsRead);
  const deleteNotification = useNotificationStore(state => state.deleteNotification);
  const setPanelOpen = useNotificationStore(state => state.setPanelOpen);
  const timestamp = new Date(item.timestamp);
  const hasTimestamp = Number.isFinite(timestamp.getTime());
  const actionPath = notificationActionPath(item.actionUrl);

  return (
    <article className={cn('border-b border-border px-4 py-4 last:border-b-0 sm:px-5', !item.isRead && 'bg-surface-1/60')}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className={cn('text-xs font-medium', priorityColor[item.priority])}>{item.category} · {item.priority}{!item.isRead && <span className="text-secondary"> · Unread</span>}</p>
          <h3 className="mt-1 break-words text-sm font-semibold text-primary">{item.title}</h3>
        </div>
        {hasTimestamp && <time dateTime={timestamp.toISOString()} className="shrink-0 text-xs tabular-nums text-secondary" title={timestamp.toLocaleString()}>{timestamp.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</time>}
      </div>
      <p className="mt-1.5 break-words text-sm leading-5 text-secondary">{item.description}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {actionPath && item.actionLabel && <Link to={actionPath} className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-xs font-medium text-accent hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-accent"
          onClick={() => { if (!item.isRead) void markAsRead(item.id); setPanelOpen(false); }}>
          {item.actionLabel}<ArrowUpRight size={13} aria-hidden="true" />
        </Link>}
        {!item.isRead && <button type="button" onClick={() => void markAsRead(item.id)} className="inline-flex min-h-9 items-center gap-1 rounded-md px-2 text-xs text-secondary hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-accent">
          <Check size={14} aria-hidden="true" />Mark read
        </button>}
        <button type="button" aria-label={`Delete ${item.title}`} onClick={() => void deleteNotification(item.id)} className="ml-auto inline-flex h-9 w-9 items-center justify-center rounded-md text-secondary hover:bg-surface-2 hover:text-danger focus-visible:ring-2 focus-visible:ring-accent">
          <Trash2 size={15} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
});
