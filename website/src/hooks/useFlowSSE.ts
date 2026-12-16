import { useEffect } from 'react';
import { openServerEvents } from '../lib/serverEvents';
import { useFlowStore } from '../stores/flowStore';
import { useAuthStore } from '../stores/authStore';

export function useFlowSSE() {
  const selectedIndex = useFlowStore((state) => state.selectedIndex);
  const setIntelligence = useFlowStore((state) => state.setIntelligence);
  const fetchNarrative = useFlowStore((state) => state.fetchNarrative);
  const setConnected = useFlowStore((state) => state.setConnected);
  const userId = useAuthStore((state) => state.user?.id);

  useEffect(() => {
    if (!userId) return;
    const params = new URLSearchParams({ symbols: selectedIndex });
    const stream = openServerEvents(`/v1/flow/stream?${params}`, {
      open: () => setConnected(true),
      disconnect: () => setConnected(false),
      message: ({ data }) => {
        try {
          const event = JSON.parse(data);
          if (event.type === 'intelligence' && event.payload?.symbol === selectedIndex) {
            setIntelligence(event.payload);
            void fetchNarrative();
          }
        } catch { /* Ignore malformed stream events. */ }
      },
    });
    return () => { stream.close(); setConnected(false); };
  }, [userId, selectedIndex, setIntelligence, fetchNarrative, setConnected]);
}
