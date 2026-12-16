import { create } from 'zustand';
import { api } from '../lib/api';
import { FlowIntelligence, FlowNarrativeData } from '../types';

interface FlowState {
  // Config
  selectedIndex: string;
  setSelectedIndex: (index: string) => void;

  // Connection
  isConnected: boolean;
  setConnected: (status: boolean) => void;
  
  // Market & Broker State
  isMarketClosed: boolean;
  brokerStatus: 'connected' | 'expired' | 'missing' | null;
  brokerError: string | null;

  // Data State
  intelligence: FlowIntelligence | null;
  narrative: FlowNarrativeData | null;
  setIntelligence: (intelligence: FlowIntelligence) => void;
  setNarrative: (narrative: FlowNarrativeData) => void;
  
  // Loading & Errors
  isLoading: boolean;
  isNarrativeLoading: boolean;
  error: string | null;
  clearError: () => void;
  
  // Actions
  fetchIntelligence: (isBackground?: boolean) => Promise<void>;
  fetchNarrative: () => Promise<void>;
  reset: () => void;
}

let intelligenceRequest: AbortController | undefined;
let narrativeRequest: AbortController | undefined;

export const useFlowStore = create<FlowState>((set, get) => ({
  selectedIndex: 'NIFTY',
  setSelectedIndex: (index) => {
    if (index === get().selectedIndex) return;
    get().reset();
    set({ selectedIndex: index });
    void get().fetchIntelligence();
  },
  
  isConnected: false,
  setConnected: (status) => set({ isConnected: status }),

  isMarketClosed: false,
  brokerStatus: null,
  brokerError: null,
  
  intelligence: null,
  setIntelligence: (intelligence) => set({
    intelligence,
    isMarketClosed: Boolean(intelligence.isMarketClosed),
    brokerStatus: intelligence.brokerStatus ?? 'connected',
    brokerError: intelligence.brokerMessage ?? null,
    error: null,
  }),
  
  narrative: null,
  setNarrative: (narrative) => set({ narrative }),
  
  isLoading: false,
  isNarrativeLoading: false,
  error: null,
  clearError: () => set({ error: null }),
  reset: () => {
    intelligenceRequest?.abort();
    narrativeRequest?.abort();
    intelligenceRequest = undefined;
    narrativeRequest = undefined;
    set({
      intelligence: null, narrative: null, error: null, brokerStatus: null, brokerError: null,
      isLoading: false, isNarrativeLoading: false, isMarketClosed: false, isConnected: false,
    });
  },
  
  fetchIntelligence: async (isBackground = false) => {
    if (intelligenceRequest) return;
    const { selectedIndex } = get();
    const request = new AbortController();
    intelligenceRequest = request;
    if (!isBackground) {
      set({ isLoading: true, error: null });
    }
    
    try {
      const json = await api.get<any>(`/v1/flow/intelligence/${selectedIndex}`, request.signal);
      if (request.signal.aborted) return;

      if (json?.brokerStatus) {
        set({ brokerStatus: json.brokerStatus, brokerError: json.error || null });
      }

      if (json?.isMarketClosed !== undefined) {
        set({ isMarketClosed: Boolean(json.isMarketClosed) });
      }

      if (json?.success && json?.data) {
        set({
          intelligence: json.data,
          isMarketClosed: Boolean(json.data.isMarketClosed),
          brokerStatus: json.data.brokerStatus || 'connected',
          brokerError: null,
          error: null,
        });
        get().fetchNarrative();
      } else if (json?.isMarketClosed && !json?.data) {
        set({ isMarketClosed: true, error: null });
      } else if (!isBackground) {
        const errorMsg = json?.error || 'Failed to load flow data.';
        set({ error: errorMsg });
      }
    } catch (err: any) {
      if (request.signal.aborted) return;
      console.error('Failed to fetch intelligence', err);
      if (err?.brokerStatus) {
        set({ brokerStatus: err.brokerStatus, brokerError: err.message, error: err.message });
      } else if (err?.code === 'BROKER_EXPIRED') {
        set({ brokerStatus: 'expired', brokerError: err.message, error: err.message });
      } else if (err?.code === 'BROKER_DISCONNECTED') {
        set({ brokerStatus: 'missing', brokerError: err.message, error: err.message });
      } else if (!isBackground) {
        set({ error: err.message || 'Network error connecting to flow server' });
      }
    } finally {
      if (intelligenceRequest === request) {
        intelligenceRequest = undefined;
        if (!isBackground) set({ isLoading: false });
      }
    }
  },
  
  fetchNarrative: async () => {
    if (narrativeRequest) return;
    const { selectedIndex } = get();
    const request = new AbortController();
    narrativeRequest = request;
    set({ isNarrativeLoading: true });
    
    try {
      const json = await api.get<any>(`/v1/flow/narrative/${selectedIndex}`, request.signal);
      if (request.signal.aborted) return;
      if (json?.success && json?.data) {
        set({ narrative: json.data });
      }
    } catch (err) {
      if (!request.signal.aborted) console.error('Failed to fetch narrative', err);
    } finally {
      if (narrativeRequest === request) {
        narrativeRequest = undefined;
        set({ isNarrativeLoading: false });
      }
    }
  }
}));
