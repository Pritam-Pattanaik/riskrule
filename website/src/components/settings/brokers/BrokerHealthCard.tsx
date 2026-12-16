import React, { useState } from 'react';
import { BrokerConnection } from '../../../stores/brokerStore';
import { getBrokerProvider } from '../../../lib/brokers/brokerRegistry';
import { cn } from '../../../lib/cn';
import { Button } from '../../ui/Button';
import {
  RefreshCw, Key, Trash2, AlertTriangle,
  ChevronDown, ChevronUp, History, Zap, DatabaseZap,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { BrokerLogo } from './BrokerLogo';


interface BrokerHealthCardProps {
  connection: BrokerConnection;
  // Always pass the broker NAME (e.g. 'angelone') — never the DB UUID
  onSync: (broker: string, full: boolean) => void;
  onDisconnect: (broker: string) => void;
  onUpdateToken: (broker: string, newToken: string) => void;
  isSyncing: boolean;
}

export const BrokerHealthCard: React.FC<BrokerHealthCardProps> = ({
  connection,
  onSync,
  onDisconnect,
  onUpdateToken,
  isSyncing,
}) => {
  const provider = getBrokerProvider(connection.providerId || connection.broker);
  const [showHistory, setShowHistory] = useState(false);
  const [showTokenVault, setShowTokenVault] = useState(false);
  const [newTokenValue, setNewTokenValue] = useState('');

  // Determine UI behaviour from the broker's auth model, NOT from a hardcoded name check.
  // Brokers using CLIENT_ID_SECRET_TOTP (e.g. Angel One) support automatic daily re-auth
  // via stored TOTP — no manual token paste is ever required.
  // All other NONE_MANDATORY_REAUTH brokers (e.g. Dhan) require a daily manual token paste.
  const usesAutoTotp = provider?.authModel === 'CLIENT_ID_SECRET_TOTP';
  const supportsSync = provider?.syncStatus === 'ACTIVE';
  const renewsManually = supportsSync && provider.authModel === 'DAILY_SESSION_TOKEN';

  const statusColors = {
    ONLINE:       'bg-success/10 border-success/25 text-success',
    WARNING:      'bg-warning/10 border-warning/25 text-warning',
    EXPIRED:      'bg-danger/10 border-danger/25 text-danger',
    DISCONNECTED: 'bg-surface-2 border-border text-tertiary',
  };
  const statusLabels = {
    ONLINE:       'Saved',
    WARNING:      'Sync needs attention',
    EXPIRED:      'Session expired',
    DISCONNECTED: 'Disconnected',
  };

  return (
    <div className="rounded-2xl border border-border bg-surface-1 hover:border-border-hover transition-all duration-300 shadow-sm overflow-hidden font-sans">

      {/* ── Card Header ──────────────────────────────────────────────────── */}
      <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border-subtle">
        <div className="flex items-start gap-4">
          {/* Brand logo */}
          <BrokerLogo
            providerId={connection.providerId || connection.broker}
            fallbackText={provider?.logoText || connection.broker.slice(0, 2).toUpperCase()}
            themeColor={provider?.themeColor || '#3B82F6'}
            size="md"
          />

          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h4 className="font-display font-bold text-base text-primary tracking-tight">
                {connection.accountAlias || provider?.name || connection.broker}
              </h4>
              <span className={cn('px-2.5 py-0.5 rounded-full text-[11px] font-bold border', statusColors[connection.healthStatus || 'ONLINE'])}>
                {supportsSync ? statusLabels[connection.healthStatus || 'ONLINE'] : 'Sync unavailable'}
              </span>
              <span className="px-2 py-0.5 rounded-lg text-[10px] font-mono bg-surface-2 text-tertiary border border-border font-semibold">
                ID: {connection.clientId || 'Default'}
              </span>
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-3 text-xs tabular-nums text-secondary">
              <span>Last synced {connection.lastSyncedAt ? new Date(connection.lastSyncedAt).toLocaleString() : 'never'}</span>
              {connection.lastSyncDurationMs != null && <span>Last import {connection.lastSyncDurationMs} ms</span>}
              {connection.todaySyncCount != null && <span>{connection.todaySyncCount} syncs today</span>}
            </p>
            {usesAutoTotp && (
              <p className="text-[11px] text-iris/80 mt-1 flex items-center gap-1.5 font-medium">
                <Zap size={11} className="shrink-0" />
                Uses your saved Angel One credentials to renew access when possible.
              </p>
            )}
          </div>
        </div>

        {/* ── Action buttons ─────────────────────────────────────────────── */}
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {/* Incremental sync: only fetches recent changes */}
          <Button
            variant="secondary" size="sm"
            onClick={() => onSync(connection.broker, false)}
            disabled={isSyncing || !supportsSync}
            className="h-10 px-3.5 font-bold text-xs gap-1.5 shadow-sm"
            title="Incremental sync — fetches recent trades only"
          >
            <RefreshCw className={cn('w-3.5 h-3.5 text-iris', isSyncing && 'animate-spin')} />
            {isSyncing ? 'Syncing...' : 'Sync Now'}
          </Button>

          {/* Full Sync: WIPES all broker_sync trades and re-imports from scratch.
              Use this to fix corrupted/duplicated P&L data. */}
          <Button
            variant="ghost" size="sm"
            onClick={() => {
              if (window.confirm(
                `Full Sync will DELETE all existing synced trades from ${connection.accountAlias || connection.broker} and re-import your last 90 days from scratch.\n\nThis fixes any duplicate or incorrect P&L data.\n\nContinue?`
              )) {
                onSync(connection.broker, true);
              }
            }}
            disabled={isSyncing || !supportsSync}
            className="h-10 px-3 font-bold text-xs gap-1.5 border border-border hover:bg-warning/10 hover:text-warning hover:border-warning/30 text-tertiary transition-colors"
            title="Full Sync — wipes and re-imports all 90-day history. Fixes duplicate/wrong P&L."
          >
            <DatabaseZap className="w-3.5 h-3.5" />
            Full Sync
          </Button>

          {/* Show token vault only for brokers that require manual daily token refresh */}
          {renewsManually && (
            <Button
              variant="ghost" size="icon-sm"
              onClick={() => setShowTokenVault(!showTokenVault)}
              className="w-10 h-10 hover:bg-iris/10 hover:text-iris text-secondary border border-border rounded-xl"
              title="Update Daily Session Access Token"
            >
              <Key className="w-4 h-4" />
            </Button>
          )}

          <Button
            variant="danger" size="icon-sm"
            onClick={() => {
              if (window.confirm(`Disconnect ${connection.accountAlias || connection.broker} from RiskRule?`)) {
                onDisconnect(connection.broker); // ← broker NAME, not UUID
              }
            }}
            className="w-10 h-10 rounded-xl"
            aria-label="Disconnect broker"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* ── Token Vault (non-Angel-One brokers only) ──────────────────────── */}
      <AnimatePresence>
        {renewsManually && (showTokenVault || connection.healthStatus === 'EXPIRED' || connection.healthStatus === 'WARNING') && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="px-5 py-3.5 bg-warning/5 border-b border-border-subtle flex flex-col sm:flex-row items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 text-xs text-secondary font-medium">
              <AlertTriangle className="w-4 h-4 text-warning shrink-0" />
              <span>
                <strong className="text-warning">Token Expired:</strong> Paste your new daily access token below to restore sync.
              </span>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <input
                type="password"
                value={newTokenValue}
                onChange={e => setNewTokenValue(e.target.value)}
                placeholder="Paste new daily token..."
                className="h-9 px-3 rounded-xl border border-border bg-surface-1 text-xs font-mono w-full sm:w-64 focus:border-iris outline-none"
              />
              <Button
                size="sm"
                onClick={() => {
                  if (newTokenValue.trim()) {
                    onUpdateToken(connection.broker, newTokenValue.trim()); // ← broker NAME
                    setNewTokenValue('');
                    setShowTokenVault(false);
                  }
                }}
                disabled={!newTokenValue.trim()}
                className="h-9 font-bold text-xs px-4"
              >
                Save Token
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Capabilities + Audit toggle ───────────────────────────────────── */}
      <div className="px-5 py-3 bg-surface-0 flex items-center justify-between gap-4 text-[11px]">
        <span className="text-xs text-secondary">{supportsSync ? 'Trade history import' : 'No import adapter available'}</span>
        <button
          onClick={() => setShowHistory(!showHistory)}
          className="text-iris font-semibold flex items-center gap-1 hover:underline shrink-0 select-none"
        >
          <History size={12} />
          {showHistory ? 'Hide sync history' : 'View sync history'}
          {showHistory ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
        </button>
      </div>

      {/* ── Expandable sync audit log ─────────────────────────────────────── */}
      <AnimatePresence>
        {showHistory && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="px-5 py-4 bg-surface-0 border-t border-border-subtle space-y-2.5 font-mono text-[11px]"
          >
            {!connection.syncHistory?.length && <p className="font-sans text-sm text-secondary">No detailed sync logs available.</p>}
            <div className="divide-y divide-border/50 max-h-48 overflow-y-auto">
              {connection.syncHistory?.map(log => (
                <div key={log.id} className="py-2 flex items-center justify-between text-tertiary">
                  <div className="flex items-center gap-2">
                    <span className={cn(
                      'w-2 h-2 rounded-full',
                      log.status === 'SUCCESS' ? 'bg-success' : log.status === 'WARNING' ? 'bg-warning' : 'bg-danger'
                    )} />
                    <span className="text-primary font-semibold">[{log.timestamp}]</span>
                    <span>{log.status === 'SUCCESS' ? 'Synced' : log.reason || log.status}</span>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="text-muted">{log.recordsImported} trades</span>
                    <span className="text-success font-semibold">{log.durationMs}ms</span>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
