import { useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { ArrowRight, Check, ExternalLink } from 'lucide-react';
import { BROKER_REGISTRY } from '../../../lib/brokers/brokerRegistry';
import { useBrokerStore } from '../../../stores/brokerStore';
import { Button } from '../../ui/Button';
import { BrokerLogo } from './BrokerLogo';
import { DynamicBrokerForm } from './DynamicBrokerForm';

const providers = BROKER_REGISTRY.filter(provider => provider.syncStatus === 'ACTIVE');
const steps = ['Choose broker', 'Prepare access', 'Connect', 'Import trades'] as const;
const instructions = [
  'Select the broker that holds the trades you want in your journal.',
  'Have the broker credentials ready before continuing.',
  'Enter the details from your broker. Give the connection a name you will recognize.',
  'Import trades into your ledger and check the result.',
];

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export function BrokerConnectionWizard({ isOpen, onClose }: Props) {
  return (
    <Dialog.Root open={isOpen} onOpenChange={open => { if (!open) onClose(); }}>
      {isOpen && <BrokerSetup onClose={onClose} />}
    </Dialog.Root>
  );
}

function BrokerSetup({ onClose }: Pick<Props, 'onClose'>) {
  const [step, setStep] = useState(0);
  const [providerId, setProviderId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [imported, setImported] = useState<number | null>(null);
  const [reauth, setReauth] = useState(false);
  const [alias, setAlias] = useState('');
  const title = useRef<HTMLHeadingElement>(null);
  const provider = providers.find(item => item.providerId === providerId);
  const addConnection = useBrokerStore(state => state.addConnection);
  const syncConnection = useBrokerStore(state => state.syncConnection);

  function goTo(next: number) {
    setError('');
    setStep(next);
    title.current?.focus();
  }

  async function saveConnection(credentials: Record<string, string>, accountAlias: string) {
    setBusy(true);
    setError('');
    try {
      const { error: connectionError } = await addConnection({
        broker: providerId,
        apiKey: credentials.apiKey || credentials.accessToken,
        clientId: credentials.clientId || accountAlias,
        apiSecret: credentials.apiSecret,
        accountAlias,
        mpin: credentials.mpin,
        totpSecret: credentials.totpSecret,
      });
      if (connectionError) {
        setError('Could not save the connection. Check the credentials in your broker portal and try again.');
        return;
      }
      setAlias(accountAlias);
      setReauth(false);
      goTo(3);
    } finally {
      setBusy(false);
    }
  }

  async function importTrades() {
    setBusy(true);
    setError('');
    try {
      const result = await syncConnection(providerId);
      if (result.needsReauth) {
        setReauth(true);
        setError('The broker session expired. Update your credentials to try again.');
      } else if (result.alreadySyncing) {
        setError('An import is already running. Check the trade ledger in a moment or try again here.');
      } else if (result.error || typeof result.count !== 'number') {
        setError('Could not import trades. Your connection is saved and you can retry here or in Settings.');
      } else {
        setImported(result.count);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-[100] bg-black/55" />
      <Dialog.Content className="fixed left-1/2 top-1/2 z-[101] flex max-h-[calc(100dvh-2rem)] w-[min(36rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl border border-border bg-surface text-primary shadow-floating outline-none">
        <div className="border-b border-border px-5 py-4 sm:px-6">
          <p className="mb-2 text-xs font-medium tabular-nums text-secondary">Broker setup · Step {step + 1} of {steps.length}</p>
          <Dialog.Title ref={title} tabIndex={-1} className="text-xl font-semibold outline-none">{steps[step]}</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-secondary">{instructions[step]}</Dialog.Description>
          <div aria-hidden="true" className="mt-4 grid grid-cols-4 gap-1.5">
            {steps.map((label, index) => <span key={label} className={`h-1 rounded-full ${index <= step ? 'bg-accent' : 'bg-surface-2'}`} />)}
          </div>
        </div>

        <div className="min-h-0 overflow-y-auto px-5 py-5 sm:px-6">
          {error && <p role="alert" className="mb-4 rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm text-danger">{error}</p>}
          {step === 0 && (
            <fieldset className="space-y-2">
              <legend className="sr-only">Supported brokers</legend>
              {providers.map(item => (
                <label key={item.providerId} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border border-border px-3 py-2.5 has-[:checked]:border-accent has-[:checked]:bg-accent/5">
                  <input type="radio" name="broker-provider" value={item.providerId} checked={providerId === item.providerId} onChange={() => setProviderId(item.providerId)} className="accent-[rgb(var(--color-accent))]" />
                  <span aria-hidden="true"><BrokerLogo providerId={item.providerId} fallbackText={item.logoText} themeColor={item.themeColor} size="sm" /></span>
                  <span className="text-sm font-medium">{item.name}</span>
                </label>
              ))}
              <p className="pt-2 text-sm text-secondary">You can also log trades manually and connect a broker later from Settings.</p>
            </fieldset>
          )}
          {step === 1 && provider && (
            <div className="space-y-4">
              <p className="text-sm font-medium">What you need for {provider.name}</p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-secondary">
                {provider.fields.filter(field => field.required).map(field => <li key={field.id}>{field.label}</li>)}
              </ul>
              <details className="rounded-lg border border-border bg-surface-1 p-3 text-sm">
                <summary className="cursor-pointer font-medium">Where to find these details</summary>
                <ol className="mt-3 list-decimal space-y-3 pl-5 text-secondary">
                  {provider.connectionGuide?.map(item => (
                    <li key={item.title}><span className="font-medium text-primary">{item.title}</span>
                      <p className="mt-1">{item.description}</p>
                      {item.actionUrl && <a href={item.actionUrl} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-accent underline underline-offset-2">Open broker portal <ExternalLink size={12} aria-hidden="true" /></a>}
                    </li>
                  ))}
                </ol>
              </details>
            </div>
          )}
          {step === 2 && provider && <DynamicBrokerForm provider={provider} isLoading={busy} onSubmit={saveConnection} />}
          {step === 3 && (
            <div className="rounded-lg border border-border bg-surface-1 p-4 text-sm">
              <p className="flex items-center gap-2 font-medium"><Check size={16} className="text-success" aria-hidden="true" />{alias} saved</p>
              <p className="mt-2 text-secondary" role="status">
                {busy ? 'Importing trades. This can take a moment.' : imported === null ? 'Start the import or return to it from Settings.' : imported === 0 ? 'Import complete. No new trades were found.' : `Import complete. ${imported} ${imported === 1 ? 'trade' : 'trades'} synced.`}
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-5 py-3 sm:px-6">
          <Button type="button" variant="ghost" onClick={onClose}>{imported !== null ? 'Close' : 'Skip for now'}</Button>
          <div className="flex flex-wrap gap-2">
            {step > 0 && step < 3 && <Button type="button" variant="secondary" disabled={busy} onClick={() => goTo(step - 1)}>Back</Button>}
            {step < 2 && <Button type="button" disabled={!provider} onClick={() => goTo(step + 1)}>Next <ArrowRight size={15} aria-hidden="true" /></Button>}
            {step === 2 && <Button type="submit" form="broker-credentials" disabled={busy}>{busy ? 'Saving…' : 'Connect'}</Button>}
            {step === 3 && (imported !== null ? <Button type="button" onClick={onClose}>Done</Button> : reauth ? <Button type="button" onClick={() => goTo(2)}>Update credentials</Button> : <Button type="button" disabled={busy} onClick={importTrades}>{busy ? 'Importing…' : error ? 'Retry import' : 'Import trades'}</Button>)}
          </div>
        </div>
      </Dialog.Content>
    </Dialog.Portal>
  );
}
