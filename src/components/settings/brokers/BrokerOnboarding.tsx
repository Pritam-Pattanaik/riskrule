import { lazy, Suspense, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cable } from 'lucide-react';
import { getBrokerProvider } from '../../../lib/brokers/brokerRegistry';
import { useBrokerStore } from '../../../stores/brokerStore';

const Wizard = lazy(() => import('./BrokerConnectionWizard').then(module => ({ default: module.BrokerConnectionWizard })));

export function BrokerOnboarding({ userId }: { userId: string }) {
  const [started, setStarted] = useState(false);
  const loaded = useBrokerStore(state => state.loadedFor === userId && !state.isLoading && !state.error);
  const hasBroker = useBrokerStore(state => state.connections.some(connection =>
    connection.isActive && getBrokerProvider(connection.broker)?.syncStatus === 'ACTIVE'));

  const control = 'inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium hover:bg-surface-1';
  return <>
    {!loaded || hasBroker
      ? <Link to="/app/settings?tab=brokers" className={control}><Cable size={16} aria-hidden="true" />Brokers</Link>
      : <button className={control} onClick={() => setStarted(true)}><Cable size={16} aria-hidden="true" />Connect broker</button>}
    {started && <Suspense fallback={<span role="status" className="sr-only">Opening broker setup</span>}>
      <Wizard isOpen onClose={() => setStarted(false)} />
    </Suspense>}
  </>;
}
