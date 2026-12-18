import React, { useEffect } from 'react';
import { useFlowSSE } from '../hooks/useFlowSSE';
import { useFlowStore } from '../stores/flowStore';
import { AlertTriangle, RefreshCw, Moon } from 'lucide-react';

import { FlowHeader } from '../components/flow/FlowHeader';
import { FlowStatCards } from '../components/flow/FlowStatCards';
import { SentimentPanel } from '../components/flow/SentimentPanel';
import { FlowNarrative } from '../components/flow/FlowNarrative';

export default function Flow() {
  // Wire up SSE for live intelligence push events
  useFlowSSE();

  const fetchIntelligence = useFlowStore(s => s.fetchIntelligence);
  const reset = useFlowStore(s => s.reset);
  const error             = useFlowStore(s => s.error);
  const isLoading         = useFlowStore(s => s.isLoading);
  const brokerStatus      = useFlowStore(s => s.brokerStatus);
  const brokerError       = useFlowStore(s => s.brokerError);
  const isMarketClosed    = useFlowStore(s => s.isMarketClosed);

  // Initial load
  useEffect(() => {
    void fetchIntelligence(false);
    return reset;
  }, [fetchIntelligence, reset]);

  // Real-time polling every 5 seconds for live PCR, Support, Resistance & Spot updates
  useEffect(() => {
    const interval = setInterval(() => {
      if (!document.hidden) void fetchIntelligence(true);
    }, 5000);
    return () => clearInterval(interval);
  }, [fetchIntelligence]);

  return (
    <div className="flex flex-col min-h-full gap-4 pb-12">

      {/* ── Header ── */}
      <FlowHeader />

      {(brokerStatus === "expired" || brokerStatus === "missing") && (
        <div role="status" className="rounded-xl border border-border bg-surface-1 p-4 text-sm text-secondary">
          <p className="font-semibold text-primary">Live options data is unavailable</p>
          <p className="mt-1">{brokerError || "The shared market feed is temporarily unavailable."}</p>
          <button type="button" disabled={isLoading} onClick={() => void fetchIntelligence(false)}
            className="mt-2 text-accent underline disabled:opacity-50">Retry</button>
        </div>
      )}

      {/* ── Market Closed Notice ── */}
      {isMarketClosed && (
        <div className="px-4 py-3 rounded-xl border border-[rgba(var(--color-border-rgb),0.12)] bg-[rgb(var(--color-surface-1))] flex items-center justify-between gap-3 animate-fade-slide">
          <div className="flex items-center gap-2.5 text-xs text-secondary">
            <Moon className="w-4 h-4 text-[rgb(var(--color-warning))] shrink-0" />
            <span>
              <strong className="text-primary font-semibold">Indian Market is Closed</strong> — Trading hours are Mon–Fri, 09:15 AM to 03:30 PM IST. Displaying closing settlement snapshot.
            </span>
          </div>
          <span className="text-[11px] font-bold text-muted uppercase tracking-wider shrink-0 hidden sm:inline">
            After Hours
          </span>
        </div>
      )}

      {/* ── Generic Error Banner ── */}
      {error && brokerStatus !== 'expired' && brokerStatus !== 'missing' && (
        <div className="p-4 rounded-xl border border-[rgba(var(--color-warning),0.3)] bg-[rgba(var(--color-warning),0.08)] flex items-center justify-between gap-4 animate-fade-slide">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-[rgb(var(--color-warning))] shrink-0" />
            <p className="text-sm font-medium text-primary">{error}</p>
          </div>
          <button
            onClick={() => fetchIntelligence(false)}
            disabled={isLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-2 hover:bg-surface-3 text-xs font-semibold text-primary transition-colors disabled:opacity-50 shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Retry</span>
          </button>
        </div>
      )}

      {/* ── 5 Stat Cards (Top Row: Market Mood, Support, Resistance, Spot Price, PCR Total) ── */}
      <FlowStatCards />

      {/* ── 3 Force & Market Strength Cards (Middle Row: Bull/Bear Pressure & Strength) ── */}
      <SentimentPanel />

      {/* ── AI Flow Summary (Bottom Row) ── */}
      <FlowNarrative />
    </div>
  );
}
