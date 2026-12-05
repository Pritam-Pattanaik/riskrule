import { useEffect, useRef } from 'react';
import { useAuthStore } from '../stores/authStore';
import { useTradeStore } from '../stores/tradeStore';
import { useBrokerStore } from '../stores/brokerStore';

const AUTO_SYNC_INTERVAL_MS = 5 * 60 * 1000; // 5 minutes

export function useAutoSync() {
  const fetchTrades = useTradeStore(state => state.fetchTrades);
  const token = useAuthStore(state => state.token);
  const userId = useAuthStore(state => state.user?.id);
  const loading = useAuthStore(state => state.loading);
  const restricted = useAuthStore(state => state.user?.mustChangePassword || state.organization?.status === 'EXPIRED');
  const fetchConnections = useBrokerStore(state => state.fetchConnections);
  const syncAll = useBrokerStore(state => state.syncAll);

  const initialLoad = useRef<{ userId: string; requests: Promise<unknown>; synced: boolean } | null>(null);

  useEffect(() => {
    if (loading || !userId || !token || restricted) {
      initialLoad.current = null;
      return;
    }

    if (initialLoad.current?.userId !== userId) {
      initialLoad.current = { userId, requests: Promise.all([fetchTrades(), fetchConnections()]), synced: false };
    }

    const load = initialLoad.current;
    let active = true;
    void load.requests.then(() => {
      if (!active || load.synced || useAuthStore.getState().user?.id !== userId) return;
      load.synced = true;
      if (useBrokerStore.getState().connections.some(c => c.isActive)) {
        syncAll().catch(err => console.warn('[AutoSync] Background sync error:', err));
      }
    });

    const interval = setInterval(() => {
      const { isSyncing, connections } = useBrokerStore.getState();
      if (document.hidden || isSyncing || !connections.some(c => c.isActive)) return;
      syncAll().catch(err => console.warn('[PeriodicSync] Error:', err));
    }, AUTO_SYNC_INTERVAL_MS);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [loading, userId, token, restricted, fetchTrades, fetchConnections, syncAll]);
}
