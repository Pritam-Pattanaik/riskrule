import { AlertCircle, ArrowRight, Eye, EyeOff, Loader2 } from 'lucide-react';
import { btnPrimary } from '../marketing/MarketingBits';
import { cn } from '../../lib/cn';

export function AccountFormError({ message }: { message: string }) {
  return (
    <p role="alert" className="mb-4 flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger/10 p-3 text-sm leading-5 text-danger">
      <AlertCircle size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
      <span>{message}</span>
    </p>
  );
}

export function PasswordVisibility({ shown, setShown, multiple = false }: {
  shown: boolean;
  setShown: (value: boolean) => void;
  multiple?: boolean;
}) {
  const Icon = shown ? EyeOff : Eye;
  return (
    <button
      type="button"
      onClick={() => setShown(!shown)}
      aria-label={`${shown ? 'Hide' : 'Show'} ${multiple ? 'passwords' : 'password'}`}
      className="flex size-11 items-center justify-center rounded-lg text-secondary hover:bg-surface-1 hover:text-primary"
    >
      <Icon size={18} aria-hidden="true" />
    </button>
  );
}

export function AccountSubmit({ label, busyLabel, loading, disabled }: {
  label: string;
  busyLabel: string;
  loading: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={disabled || loading}
      aria-busy={loading}
      className={cn(btnPrimary, 'h-12 w-full text-base disabled:cursor-not-allowed disabled:bg-surface-1 disabled:text-secondary disabled:shadow-none')}
    >
      {loading ? (
        <><Loader2 size={17} className="motion-safe:animate-spin" aria-hidden="true" />{busyLabel}</>
      ) : (
        <>{label}<ArrowRight size={17} aria-hidden="true" /></>
      )}
    </button>
  );
}
