import { useId, useState, type FormEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import type { BrokerProviderDefinition } from '../../../lib/brokers/brokerTypes';

interface Props {
  provider: BrokerProviderDefinition;
  onSubmit: (credentials: Record<string, string>, accountAlias: string) => Promise<void>;
  isLoading: boolean;
}

const inputStyle = 'min-h-11 w-full rounded-lg border border-border bg-canvas px-3 text-sm text-primary outline-none placeholder:text-tertiary focus-visible:ring-2 focus-visible:ring-accent aria-[invalid=true]:border-danger';

export function DynamicBrokerForm({ provider, onSubmit, isLoading }: Props) {
  const id = useId();
  const [visible, setVisible] = useState<Record<string, boolean>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isLoading) return;
    const form = new FormData(event.currentTarget);
    const credentials: Record<string, string> = {};
    const nextErrors: Record<string, string> = {};
    for (const field of provider.fields) {
      const value = String(form.get(field.id) ?? '').trim();
      if (field.required && !value) nextErrors[field.id] = `Enter ${field.label.toLowerCase()}.`;
      else if (value && field.regexValidation && !new RegExp(field.regexValidation).test(value)) {
        nextErrors[field.id] = field.validationErrorMessage ?? 'Check the credential format.';
      }
      credentials[field.id] = value;
    }
    setErrors(nextErrors);
    const [firstError] = Object.keys(nextErrors);
    if (!firstError) {
      void onSubmit(credentials, String(form.get('accountAlias') ?? '').trim() || provider.name);
      return;
    }
    const input = event.currentTarget.elements.namedItem(firstError);
    if (input instanceof HTMLElement) input.focus();
  }

  return (
    <form id="broker-credentials" noValidate onSubmit={submit}>
      <fieldset disabled={isLoading} className="space-y-4 disabled:opacity-70">
        <legend className="sr-only">{provider.name} credentials</legend>
        <div className="space-y-1.5">
          <label htmlFor={`${id}-alias`} className="block text-sm font-medium">Account name <span className="font-normal text-secondary">(optional)</span></label>
          <input id={`${id}-alias`} name="accountAlias" className={inputStyle} placeholder={provider.name} autoComplete="off" />
        </div>
        {provider.fields.map(field => (
          <div key={field.id} className="space-y-1.5">
            <label htmlFor={`${id}-${field.id}`} className="block text-sm font-medium">{field.label}</label>
            <div className="relative">
              <input id={`${id}-${field.id}`} name={field.id} required={field.required}
                type={field.isSecret ? visible[field.id] ? 'text' : 'password' : field.type}
                autoComplete={field.isSecret ? 'new-password' : 'off'} spellCheck={false}
                className={`${inputStyle} ${field.isSecret ? 'pr-12' : ''}`}
                aria-invalid={Boolean(errors[field.id])} aria-describedby={errors[field.id] ? `${id}-${field.id}-error` : undefined} />
              {field.isSecret && <button className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-md text-secondary hover:bg-surface-2 focus-visible:ring-2 focus-visible:ring-accent" type="button"
                aria-label={`${visible[field.id] ? 'Hide' : 'Show'} ${field.label}`}
                onClick={() => setVisible(current => ({ ...current, [field.id]: !current[field.id] }))}>
                {visible[field.id] ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
              </button>}
            </div>
            {errors[field.id] && <p className="text-sm text-danger" id={`${id}-${field.id}-error`}>{errors[field.id]}</p>}
          </div>
        ))}
      </fieldset>
    </form>
  );
}
