import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { api, BASE_URL } from '../lib/api';
import { useVoiceStore } from './voiceStore';

export type NotificationCategory = 'Trading' | 'Risk' | 'Market' | 'AI' | 'Reports';
export type NotificationPriority = 'Critical' | 'Warning' | 'Success' | 'Information';
export type NotificationDisplayScope = 'global' | 'in-app' | 'both';

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  timestamp: number;
  category: NotificationCategory;
  priority: NotificationPriority;
  displayScope?: NotificationDisplayScope;
  isRead: boolean;
  actionLabel?: string;
  actionUrl?: string;
}

export type NotificationFilter = 'All' | NotificationCategory | 'Unread';

export function notificationActionPath(value?: string) {
  return value?.startsWith('/') && !value.startsWith('//') && !value.includes('\\') ? value : null;
}

interface NotificationState {
  notifications: NotificationItem[];
  filter: NotificationFilter;
  isPanelOpen: boolean;
  soundEnabled: boolean;
  soundVolume: number;
  isConnected: boolean; // For SSE state
  error: string | null;
  actionError: string | null;
  isLoading: boolean;
  owner: string | null;
  arrivals: NotificationItem[];

  // ── System (OS) Notification Preferences ──────────────────────────────
  globalNotificationsEnabled: boolean;
  notifPermission: NotificationPermission;
  categoryGlobalOverrides: Partial<Record<NotificationCategory, boolean>>;
  priorityGlobalOverrides: Partial<Record<NotificationPriority, boolean>>;
  flashTabTitle: boolean;
  /** Callback registered by useSystemNotifications to fire OS notifications */
  _systemNotifCallback: ((item: NotificationItem) => void) | null;
  
  // Actions
  fetchNotifications: () => Promise<void>;
  startSession: (userId: string) => () => void;
  dismissArrival: (id: string) => void;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  clearAll: () => Promise<void>;
  deleteNotification: (id: string) => Promise<void>;
  setFilter: (filter: NotificationFilter) => void;
  setPanelOpen: (isOpen: boolean) => void;
  setSoundEnabled: (enabled: boolean) => void;
  setSoundVolume: (volume: number) => void;

  // ── System Notification Actions ───────────────────────────────────────
  setGlobalNotificationsEnabled: (enabled: boolean) => void;
  setNotifPermission: (permission: NotificationPermission) => void;
  setCategoryGlobalOverride: (category: NotificationCategory, enabled: boolean) => void;
  setPriorityGlobalOverride: (priority: NotificationPriority, enabled: boolean) => void;
  setFlashTabTitle: (enabled: boolean) => void;
  setSystemNotifCallback: (cb: ((item: NotificationItem) => void) | null) => void;
}

let eventSource: EventSource | null = null;
let sessionVersion = 0;
let fetchVersion = 0;
const seen = new Set<string>();
const HISTORY_LIMIT = 100;
const ARRIVAL_LIMIT = 5;

function remember(id: string) {
  seen.add(id);
  if (seen.size > HISTORY_LIMIT * 3) {
    const oldest = seen.values().next().value;
    if (oldest) seen.delete(oldest);
  }
}

export const useNotificationStore = create<NotificationState>()(
  persist(
    (set, get) => ({
      notifications: [],
      filter: 'All',
      isPanelOpen: false,
      soundEnabled: true,
      soundVolume: 0.5,
      isConnected: false,
      error: null,
      actionError: null,
      isLoading: false,
      owner: null,
      arrivals: [],

      // ── System Notification State ─────────────────────────────────────
      globalNotificationsEnabled: true,
      notifPermission: 'default' as NotificationPermission,
      categoryGlobalOverrides: {},
      priorityGlobalOverrides: {},
      flashTabTitle: true,
      _systemNotifCallback: null,


      fetchNotifications: async () => {
        if (!get().owner) return;
        const request = ++fetchVersion;
        const existing = new Set(get().notifications.map(item => item.id));
        set({ isLoading: true, error: null });
        try {
          const history = await api.get<NotificationItem[]>('/notifications');
          if (request !== fetchVersion) return;
          const historyIds = new Set(history.map(item => item.id));
          historyIds.forEach(remember);
          const live = get().notifications.filter(item => !existing.has(item.id) && !historyIds.has(item.id));
          set({ notifications: [...live, ...history].sort((a, b) => b.timestamp - a.timestamp).slice(0, HISTORY_LIMIT), isLoading: false });
        } catch {
          if (request === fetchVersion) set({ error: 'Could not load notifications.', isLoading: false });
        }
      },

      startSession: userId => {
        const session = ++sessionVersion;
        ++fetchVersion;
        eventSource?.close();
        eventSource = null;
        seen.clear();
        set({ owner: userId, notifications: [], arrivals: [], isPanelOpen: false, filter: 'All', isLoading: true, isConnected: false, error: null, actionError: null });

        const url = new URL(`${BASE_URL}/notifications/stream`, window.location.href);
        if (url.origin !== window.location.origin) {
          const token = localStorage.getItem('token');
          if (token && token !== 'cookie') url.searchParams.set('token', token);
        }

        const stream = new EventSource(url.href, { withCredentials: true });
        eventSource = stream;
        stream.onopen = () => {
          if (session !== sessionVersion) return;
          set({ isConnected: true });
          void get().fetchNotifications();
        };
        stream.onerror = () => {
          if (session === sessionVersion) set({ isConnected: false });
        };
        stream.addEventListener('new_notification', event => {
          if (session !== sessionVersion) return;
          let parsed: NotificationItem & { createdAt?: string };
          try { parsed = JSON.parse(event.data); } catch { return; }
          if (!parsed || typeof parsed.id !== 'string' || !parsed.id || seen.has(parsed.id)) return;

          remember(parsed.id);
          const createdAt = parsed.createdAt ? Date.parse(parsed.createdAt) : parsed.timestamp;
          const item: NotificationItem = { ...parsed, timestamp: Number.isFinite(createdAt) ? createdAt : Date.now(), displayScope: parsed.displayScope ?? 'both' };
          const inApp = !item.isRead && item.displayScope !== 'global';
          set(state => ({
            notifications: [item, ...state.notifications].slice(0, HISTORY_LIMIT),
            arrivals: inApp ? [...state.arrivals, item].slice(-ARRIVAL_LIMIT) : state.arrivals,
          }));
          if (item.isRead) return;
          get()._systemNotifCallback?.(item);
          if (inApp) {
            try { useVoiceStore.getState().speakNotification(item.title, item.description); } catch { /* Voice is optional. */ }
          }
        });

        void get().fetchNotifications();
        return () => {
          stream.close();
          if (session !== sessionVersion) return;
          ++sessionVersion;
          ++fetchVersion;
          eventSource = null;
          seen.clear();
          set({ owner: null, notifications: [], arrivals: [], isConnected: false, isLoading: false, isPanelOpen: false, error: null, actionError: null });
        };
      },

      dismissArrival: id => set(state => ({ arrivals: state.arrivals.filter(item => item.id !== id) })),

      markAsRead: id => applyNotificationChange(
        () => api.patch(`/notifications/${encodeURIComponent(id)}/read`, {}),
        items => items.map(item => item.id === id ? { ...item, isRead: true } : item),
        'Could not mark the notification as read.',
      ),

      markAllAsRead: () => {
        const ids = new Set(get().notifications.map(item => item.id));
        return applyNotificationChange(
          () => api.patch('/notifications/read-all', {}),
          items => items.map(item => ids.has(item.id) ? { ...item, isRead: true } : item),
          'Could not mark all notifications as read.',
        );
      },

      clearAll: () => {
        const ids = new Set(get().notifications.map(item => item.id));
        return applyNotificationChange(
          () => api.delete('/notifications'),
          items => items.filter(item => !ids.has(item.id)),
          'Could not clear notifications.',
        );
      },

      deleteNotification: id => applyNotificationChange(
        () => api.delete(`/notifications/${encodeURIComponent(id)}`),
        items => items.filter(item => item.id !== id),
        'Could not delete the notification.',
      ),

      setFilter: (filter) => set({ filter }),
      
      setPanelOpen: (isOpen) => set({ isPanelOpen: isOpen }),
      
      setSoundEnabled: (enabled) => set({ soundEnabled: enabled }),
      
      setSoundVolume: (volume) => set({ soundVolume: volume }),

      // ── System Notification Actions ───────────────────────────────────
      setGlobalNotificationsEnabled: (enabled) => set({ globalNotificationsEnabled: enabled }),

      setNotifPermission: (permission) => set({ notifPermission: permission }),

      setCategoryGlobalOverride: (category, enabled) =>
        set((state) => ({
          categoryGlobalOverrides: {
            ...state.categoryGlobalOverrides,
            [category]: enabled,
          },
        })),

      setPriorityGlobalOverride: (priority, enabled) =>
        set((state) => ({
          priorityGlobalOverrides: {
            ...state.priorityGlobalOverrides,
            [priority]: enabled,
          },
        })),

      setFlashTabTitle: (enabled) => set({ flashTabTitle: enabled }),

      setSystemNotifCallback: (cb) => set({ _systemNotifCallback: cb }),

    }),
    {
      name: 'riskrule-notifications-settings',
      partialize: (state) => ({ 
        soundEnabled: state.soundEnabled, 
        soundVolume: state.soundVolume,
        globalNotificationsEnabled: state.globalNotificationsEnabled,
        categoryGlobalOverrides: state.categoryGlobalOverrides,
        priorityGlobalOverrides: state.priorityGlobalOverrides,
        flashTabTitle: state.flashTabTitle,
      }), // ONLY persist settings, data comes from DB
    }
  )
);


async function applyNotificationChange(
  request: () => Promise<unknown>,
  update: (items: NotificationItem[]) => NotificationItem[],
  failure: string,
) {
  const session = sessionVersion;
  if (!useNotificationStore.getState().owner) return;
  useNotificationStore.setState({ actionError: null });
  try {
    await request();
    if (session !== sessionVersion) return;
    ++fetchVersion;
    useNotificationStore.setState(state => {
      const notifications = update(state.notifications);
      const unread = new Set(notifications.filter(item => !item.isRead).map(item => item.id));
      return { notifications, arrivals: state.arrivals.filter(item => unread.has(item.id)), isLoading: false };
    });
  } catch {
    if (session === sessionVersion) useNotificationStore.setState({ actionError: failure });
  }
}
