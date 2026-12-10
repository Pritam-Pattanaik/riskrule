import { create } from 'zustand';
import { api } from '../lib/api';
import { useTradeStore } from './tradeStore';
import { useAnalyticsStore } from './analyticsStore';
import { BrokerAccountConnection } from '../lib/brokers/brokerTypes';
import { getBrokerProvider } from '../lib/brokers/brokerRegistry';
import { useAuthStore } from './authStore';

export interface BrokerConnection extends BrokerAccountConnection {
  broker: string; // Alias for providerId to maintain backwards compatibility
}

interface SyncResult {
  error?: string;
  count?: number;
  alreadySyncing?: boolean;
  needsReauth?: boolean;
}

interface BrokerStore {
  connections: BrokerConnection[];
  loadedFor: string | null;
  isLoading: boolean;
  syncingBrokers: Record<string, boolean>; // Indexed by stable connection id or provider id
  isSyncing: boolean;
  lastSyncedAt: string | null;
  lastSyncError: string | null;
  error: string | null;
  fetchConnections: () => Promise<void>;
  addConnection: (payload: { broker: string; apiKey: string; apiSecret?: string; clientId?: string; accountAlias?: string; metadata?: string; mpin?: string; totpSecret?: string }) => Promise<{ error?: string }>;
  removeConnection: (brokerOrId: string) => Promise<{ error?: string }>;
  syncConnection: (brokerOrId: string, fullSync?: boolean) => Promise<SyncResult>;
  syncAll: (fullSync?: boolean) => Promise<{ totalSynced: number; errors: string[] }>;
  updateToken: (brokerOrId: string, newToken: string) => Promise<{ error?: string }>;
}

let pendingBrokerFetch: { owner: string; promise: Promise<void> } | null = null;

export const useBrokerStore = create<BrokerStore>((set, get) => ({
  connections: [],
  loadedFor: null,
  isLoading: false,
  syncingBrokers: {},
  isSyncing: false,
  lastSyncedAt: null,
  lastSyncError: null,
  error: null,

  fetchConnections: async () => {
    const owner = useAuthStore.getState().user?.id;
    if (!owner) return;
    if (pendingBrokerFetch?.owner === owner) {
      return pendingBrokerFetch.promise;
    }

    const run = (async () => {
      set(state => ({
        isLoading: true,
        error: null,
        ...(state.loadedFor !== owner ? { connections: [], loadedFor: null } : {}),
      }));
      try {
        let rawData: any[];
        try {
          rawData = await api.get<any[]>('/brokers');
        } catch (firstErr: any) {
          if (firstErr?.status === 503) {
            await new Promise(resolve => setTimeout(resolve, 800));
            if (useAuthStore.getState().user?.id !== owner) return;
            rawData = await api.get<any[]>('/brokers');
          } else {
            throw firstErr;
          }
        }
        if (useAuthStore.getState().user?.id !== owner) return;
        // Enrich raw database connections into institutional multi-account BMS states
        const enriched: BrokerConnection[] = (rawData || []).map((raw: any) => {
          const providerId = raw.broker || raw.providerId || 'zerodha';
          const provider = getBrokerProvider(providerId);
          return {
            id: raw.id || providerId,
            providerId: providerId,
            broker: providerId,
            // Priority: 1) persisted accountAlias from DB, 2) registry name, 3) raw providerId
            accountAlias: raw.accountAlias || provider?.name || providerId,
            clientId: raw.clientId || 'Client Account',
            isActive: raw.isActive ?? true,
            healthStatus: raw.lastSyncError ? 'WARNING' : (raw.isActive ? 'ONLINE' : 'DISCONNECTED'),
            tokenExpiresAt: raw.tokenExpiresAt || null,
            lastSyncedAt: raw.lastSyncedAt,
            lastSyncDurationMs: raw.lastSyncDurationMs || null,
            todaySyncCount: raw.todaySyncCount ?? null,
            totalRecordsImported: raw.totalRecordsImported ?? null,
            lastSyncError: raw.lastSyncError || null,
            syncHistory: raw.syncHistory || [],
            createdAt: raw.createdAt || new Date().toISOString(),
          };
        });
        set({ connections: enriched, loadedFor: owner, isLoading: false });
      } catch (err: any) {
        if (useAuthStore.getState().user?.id !== owner) return;
        set({ error: err.message || 'Failed to fetch broker connections', isLoading: false });
      } finally {
        if (pendingBrokerFetch?.owner === owner) {
          pendingBrokerFetch = null;
        }
      }
    })();

    pendingBrokerFetch = { owner, promise: run };
    return run;
  },

  addConnection: async (payload) => {
    try {
      await api.post('/brokers', payload);
      await get().fetchConnections();
      return {};
    } catch (err: any) {
      return { error: err.message || 'Failed to save connection' };
    }
  },

  removeConnection: async (brokerOrId) => {
    try {
      await api.delete(`/brokers/${brokerOrId}`);
      await get().fetchConnections();
      return {};
    } catch (err: any) {
      return { error: err.message || 'Failed to disconnect broker' };
    }
  },

  syncConnection: async (brokerOrId, fullSync = false): Promise<SyncResult> => {
    if (get().syncingBrokers[brokerOrId]) return { alreadySyncing: true };
    set(state => ({
      syncingBrokers: { ...state.syncingBrokers, [brokerOrId]: true },
      isSyncing: true,
      lastSyncError: null,
    }));

    try {
      const url = fullSync ? `/brokers/sync/${brokerOrId}?full=true` : `/brokers/sync/${brokerOrId}`;
      const data = await api.post<{ success: boolean; count: number; alreadySyncing?: boolean; needsReauth?: boolean }>(url, {});
      if (data.alreadySyncing || data.needsReauth) return data;

      useAnalyticsStore.getState().invalidate();
      await Promise.allSettled([
        get().fetchConnections(),
        useTradeStore.getState().fetchTrades(),
        useAnalyticsStore.getState().fetchAnalytics(),
      ]);

      set({ lastSyncedAt: new Date().toISOString() });

      return { count: data.count, alreadySyncing: data.alreadySyncing, needsReauth: data.needsReauth };
    } catch (err: any) {
      const errorMsg = err.message || 'Failed to sync broker';
      const lower = errorMsg.toLowerCase();
      const needsReauth = err.status === 401 || lower.includes('needsreauth') || lower.includes('session expired') || lower.includes('token missing');
      set({ lastSyncError: errorMsg });
      return { error: errorMsg, needsReauth };
    } finally {
      set(state => {
        const updated = { ...state.syncingBrokers, [brokerOrId]: false };
        const stillSyncing = Object.values(updated).some(Boolean);
        return { syncingBrokers: updated, isSyncing: stillSyncing };
      });
    }
  },

  syncAll: async (fullSync = false) => {
    const { connections, syncingBrokers } = get();
    const activeBrokers = connections.filter(c => c.isActive && getBrokerProvider(c.broker)?.syncStatus === 'ACTIVE');
    if (activeBrokers.some(c => syncingBrokers[c.broker] || syncingBrokers[c.id])) return { totalSynced: 0, errors: [] };

    if (activeBrokers.length === 0) return { totalSynced: 0, errors: [] };

    const newSyncingMap: Record<string, boolean> = { ...syncingBrokers };
    activeBrokers.forEach(c => { newSyncingMap[c.broker] = true; newSyncingMap[c.id] = true; });
    set({ syncingBrokers: newSyncingMap, isSyncing: true, lastSyncError: null });

    let totalSynced = 0;
    const errors: string[] = [];

    try {
      const results = await Promise.allSettled(
        activeBrokers.map(c => {
          const targetId = c.broker;
          const url = fullSync ? `/brokers/sync/${targetId}?full=true` : `/brokers/sync/${targetId}`;
          return api.post<{ success: boolean; count: number }>(url, {});
        })
      );

      results.forEach((result, i) => {
        if (result.status === 'fulfilled') {
          totalSynced += result.value?.count ?? 0;
        } else {
          errors.push(`${activeBrokers[i].accountAlias}: ${result.reason?.message || 'Unknown error'}`);
        }
      });

      useAnalyticsStore.getState().invalidate();
      await Promise.allSettled([
        get().fetchConnections(),
        useTradeStore.getState().fetchTrades(),
        useAnalyticsStore.getState().fetchAnalytics(),
      ]);

      set({
        lastSyncedAt: new Date().toISOString(),
        ...(errors.length > 0 ? { lastSyncError: errors.join(', ') } : {}),
      });
    } catch (err: any) {
      errors.push(err.message || 'Sync failed');
      set({ lastSyncError: errors.join(', ') });
    } finally {
      const clearedMap: Record<string, boolean> = { ...get().syncingBrokers };
      activeBrokers.forEach(c => { clearedMap[c.broker] = false; clearedMap[c.id] = false; });
      set({ syncingBrokers: clearedMap, isSyncing: false });
    }

    return { totalSynced, errors };
  },

  updateToken: async (brokerOrId, newToken) => {
    try {
      await api.patch(`/brokers/${brokerOrId}/token`, { apiKey: newToken });
      await get().fetchConnections();
      return {};
    } catch (err: any) {
      return { error: err.message || 'Failed to update token' };
    }
  },
}));
