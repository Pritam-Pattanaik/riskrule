import { lazy, Suspense, useEffect, useState } from 'react';
import { getBrokerProvider } from '../../../lib/brokers/brokerRegistry';
import { useBrokerStore } from '../../../stores/brokerStore';

const Wizard = lazy(() => import('./BrokerConnectionWizard').then(module => ({ default: module.BrokerConnectionWizard })));

export function BrokerOnboarding({ userId }: { userId: string }) {
  const key = `riskrule:broker-setup:${userId}`;
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(key) === 'dismissed'; } catch { return false; }
  });
  const [started, setStarted] = useState(false);
  const loaded = useBrokerStore(state => state.loadedFor === userId && !state.isLoading && !state.error);
  const hasBroker = useBrokerStore(state => state.connections.some(connection =>
    connection.isActive && getBrokerProvider(connection.broker)?.syncStatus === 'ACTIVE'));

  useEffect(() => {
    if (loaded && !hasBroker && !dismissed) setStarted(true);
  }, [loaded, hasBroker, dismissed]);

  if (!started || dismissed) return null;

  function dismiss() {
    setDismissed(true);
    try { localStorage.setItem(key, 'dismissed'); } catch { /* Dismiss for the current session. */ }
  }

  return <Suspense fallback={null}><Wizard isOpen onClose={dismiss} /></Suspense>;
}
