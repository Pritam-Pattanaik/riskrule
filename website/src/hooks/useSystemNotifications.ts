import { useEffect, useCallback, useRef } from 'react';
import { notificationActionPath, useNotificationStore, NotificationCategory, NotificationPriority } from '../stores/notificationStore';
import type { NotificationItem } from '../stores/notificationStore';

// ─── Default Category Routing ───────────────────────────────────────────────
const DEFAULT_GLOBAL_CATEGORIES: NotificationCategory[] = ['Risk', 'Trading', 'Market', 'AI', 'Reports'];

/**
 * Determines if a notification item should fire a system (OS) notification.
 * Respects the server's displayScope AND the user's category & priority overrides.
 */
export function shouldSendGlobal(
  item: NotificationItem,
  categoryOverrides: Partial<Record<NotificationCategory, boolean>>,
  priorityOverrides: Partial<Record<NotificationPriority, boolean>>
): boolean {
  // If the server explicitly locked to 'in-app', don't fire globally
  if (item.displayScope === 'in-app') return false;

  // Check category override
  const catOverride = categoryOverrides[item.category];
  if (catOverride === false) return false;

  // Check priority override
  const prioOverride = priorityOverrides[item.priority];
  if (prioOverride === false) return false;
  if (prioOverride === true) return true;
  if (catOverride === true) return true;

  // Default: Allow across all registered categories
  return DEFAULT_GLOBAL_CATEGORIES.includes(item.category);
}

// ─── Dynamic Tab Title Flasher (for when user is in other tabs) ─────────────
let stopTitleFlash: (() => void) | undefined;

function flashTab(titleText: string) {
  if (!document.hidden) return;
  stopTitleFlash?.();
  const originalTitle = document.title;
  const alertTitle = `New alert · ${titleText}`;
  const timer = window.setInterval(() => {
    document.title = document.title === alertTitle ? originalTitle : alertTitle;
  }, 1200);
  function onVisibility() {
    if (!document.hidden) stopTitleFlash?.();
  }
  document.addEventListener('visibilitychange', onVisibility);
  stopTitleFlash = () => {
    window.clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisibility);
    if (document.title === alertTitle) document.title = originalTitle;
    stopTitleFlash = undefined;
  };
}

/**
 * Hook that manages the Web Notifications API and Cross-Tab Alert sync.
 * Mount this once inside the authenticated MainLayout.
 */
export function useSystemNotifications(register = true) {
  const { setNotifPermission, setSystemNotifCallback } = useNotificationStore.getState();
  const permission = useNotificationStore(state => state.notifPermission);
  const activeNotifications = useRef(new Set<Notification>());

  // ── Permission Sync ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!register || typeof window === 'undefined' || !('Notification' in window)) return;

    setNotifPermission(Notification.permission);

    if (!('permissions' in navigator)) return;
    let active = true;
    let permissionStatus: PermissionStatus | undefined;
    const syncPermission = () => setNotifPermission(Notification.permission);
    void navigator.permissions.query({ name: 'notifications' }).then(status => {
      if (!active) return;
      permissionStatus = status;
      status.addEventListener('change', syncPermission);
    }).catch(() => {});
    return () => {
      active = false;
      permissionStatus?.removeEventListener('change', syncPermission);
    };
  }, [register, setNotifPermission]);

  // ── Send System Notification ─────────────────────────────────────────────
  const sendSystemNotification = useCallback((item: NotificationItem) => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return;
    }

    if (Notification.permission !== 'granted') {
      return;
    }

    const {
      globalNotificationsEnabled: enabled,
      categoryGlobalOverrides: catOverrides,
      priorityGlobalOverrides: prioOverrides,
      flashTabTitle: canFlash,
    } = useNotificationStore.getState();

    if (!enabled) return;
    if (!shouldSendGlobal(item, catOverrides, prioOverrides)) return;

    const iconUrl = `${window.location.origin}/icon-192x192.png`;
    const titleText = item.title;

    try {
      // Unique tag per notification prevents browser from suppressing repeated alerts
      const uniqueTag = `tv-${item.category}-${item.id || Date.now()}`;

      const notificationOptions: NotificationOptions = {
        body: item.description,
        icon: iconUrl,
        badge: iconUrl,
        tag: uniqueTag,
        requireInteraction: item.priority === 'Critical',
        silent: false, // Ensure OS plays alert sound if enabled
      };

      const n = new Notification(titleText, notificationOptions);
      activeNotifications.current.add(n);
      n.onclose = () => { activeNotifications.current.delete(n); };

      n.onclick = () => {
        window.focus();

        const actionPath = notificationActionPath(item.actionUrl);
        if (actionPath) {
          window.history.pushState({}, '', actionPath);
          window.dispatchEvent(new PopStateEvent('popstate', { state: {} }));
        }

        useNotificationStore.getState().markAsRead(item.id);
        n.close();
      };

      // ── Flash Tab Title if user is currently on another tab ──
      if (canFlash) {
        flashTab(titleText);
      }

    } catch (err) {
      console.error('[SystemNotifications] Notification constructor error:', err);
    }
  }, []);

  // ── Register Callback on Store ───────────────────────────────────────────
  useEffect(() => {
    if (!register) return;
    const notifications = activeNotifications.current;
    setSystemNotifCallback(sendSystemNotification);
    return () => {
      setSystemNotifCallback(null);
      notifications.forEach(notification => notification.close());
      notifications.clear();
      stopTitleFlash?.();
    };
  }, [register, sendSystemNotification, setSystemNotifCallback]);

  // ── Request Permission ───────────────────────────────────────────────────
  const requestPermission = useCallback(async (): Promise<NotificationPermission> => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'denied';
    try {
      const permission = await Notification.requestPermission();
      setNotifPermission(permission);
      if (permission === 'granted') {
        useNotificationStore.getState().setGlobalNotificationsEnabled(true);
      }
      return permission;
    } catch (err) {
      console.error('[SystemNotifications] Permission request error:', err);
      return 'denied';
    }
  }, [setNotifPermission]);

  return {
    permission,
    isSupported: typeof window !== 'undefined' && 'Notification' in window,
    requestPermission,
    sendSystemNotification,
  };
}
