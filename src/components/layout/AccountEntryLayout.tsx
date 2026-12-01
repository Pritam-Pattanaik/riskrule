import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, BookOpen, ShieldCheck } from 'lucide-react';
import { Logo } from '../ui/Logo';
import { cn } from '../../lib/cn';

interface AccountEntryLayoutProps {
  mode: 'signin' | 'signup';
  title: string;
  description: string;
  children: ReactNode;
}

export default function AccountEntryLayout({ mode, title, description, children }: AccountEntryLayoutProps) {
  const signup = mode === 'signup';
  return (
    <div className={cn('landing account-entry flex min-h-dvh flex-col bg-canvas font-sans text-primary', signup && 'account-entry-signup')}>
      <header className={cn(
        'mx-auto flex w-full items-center justify-between gap-3',
        signup ? 'max-w-lg px-4 py-3.5' : 'max-w-[1160px] px-5 py-5 sm:px-8 sm:py-6',
      )}>
        <Link to="/" aria-label="RiskRule home" className="rounded-lg">
          <Logo size="md" />
        </Link>
        {signup ? (
          <nav aria-label="Account access" className="flex items-center gap-2 text-sm text-secondary">
            <span className="hidden sm:inline">Already registered?</span>
            <Link to="/login" className="inline-flex min-h-11 items-center rounded-lg px-2 font-semibold text-accent hover:underline">
              Sign in
            </Link>
          </nav>
        ) : (
          <Link to="/" className="inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium text-secondary hover:text-primary">
            <ArrowLeft size={16} aria-hidden="true" />
            Back to home
          </Link>
        )}
      </header>

      <main className={cn(
        'mx-auto w-full',
        signup
          ? 'max-w-lg px-4 pb-6 pt-1 sm:my-auto'
          : 'grid max-w-[1160px] flex-1 items-start gap-8 px-5 pb-8 pt-2 sm:px-8 sm:pb-12 sm:pt-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:items-center lg:gap-10 xl:gap-14',
      )}>
        {!signup && <aside className="hidden min-h-[32rem] flex-col justify-center rounded-2xl bg-[#122b24] p-8 text-white lg:flex xl:p-10" aria-label="How RiskRule helps traders">
          <BookOpen size={22} className="text-emerald-200" aria-hidden="true" />
          <p className="mt-5 max-w-sm text-balance text-4xl font-semibold tracking-tight xl:text-5xl">
            Review the decisions behind the trade
          </p>
          <p className="mt-4 max-w-sm text-pretty text-base leading-6 text-emerald-50/75">
            Bring fills, risk limits, and journal notes together so you can see where a session went off plan.
          </p>

          <figure className="mt-8 rounded-xl border border-emerald-100/20 bg-white/[0.06] p-5">
            <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-sm font-semibold">Session review</span>
              <span className="text-xs text-emerald-50/75">Sample data</span>
            </figcaption>
            <ol className="mt-4 divide-y divide-white/10">
              <li className="grid grid-cols-[auto_1fr] items-baseline gap-4 py-3">
                <span className="font-mono text-xs tabular-nums text-emerald-100/80">09:15</span>
                <span className="text-sm">Session opened with a ₹2,000 daily loss limit</span>
              </li>
              <li className="grid grid-cols-[auto_1fr] items-baseline gap-4 py-3">
                <span className="font-mono text-xs tabular-nums text-emerald-100/80">11:06</span>
                <span className="text-sm">Daily loss limit crossed</span>
              </li>
              <li className="grid grid-cols-[auto_1fr] items-baseline gap-4 py-3">
                <span className="font-mono text-xs tabular-nums text-emerald-100/80">12:10</span>
                <span className="text-sm">Two later trades added <strong className="font-semibold text-rose-200">₹1,550 in losses</strong></span>
              </li>
            </ol>
            <p className="mt-2 flex items-start gap-2 border-t border-white/10 pt-3 text-sm text-emerald-100">
              <ShieldCheck size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              Review the entry reasons and size on the two trades after the limit.
            </p>
          </figure>
        </aside>}

        <section aria-labelledby="account-entry-title" className={cn(
          'mx-auto w-full min-w-0 rounded-2xl border border-primary/10 bg-surface p-4 shadow-card min-[380px]:p-5',
          signup ? 'sm:p-6' : 'max-w-[34rem] sm:p-8',
        )}>
          {!signup && (
            <nav aria-label="Account access" className="grid grid-cols-2 gap-1 rounded-xl bg-surface-1 p-1">
              <span aria-current="page" className="flex min-h-11 items-center justify-center rounded-lg border border-primary/10 bg-surface text-center text-sm font-semibold text-primary shadow-xs">Sign in</span>
              <Link to="/signup" className="flex min-h-11 items-center justify-center rounded-lg border border-transparent text-center text-sm font-semibold text-secondary hover:text-primary">Create account</Link>
            </nav>
          )}

          <header className={signup ? 'mb-4' : 'my-6'}>
            <h1 id="account-entry-title" className={cn('text-balance font-semibold tracking-tight', signup ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl')}>{title}</h1>
            <p className={cn('text-pretty text-secondary', signup ? 'mt-1 text-sm leading-5' : 'mt-2 text-sm leading-6 sm:text-base')}>{description}</p>
          </header>

          {children}

          <footer className={cn('flex flex-wrap items-center gap-x-5 border-t border-primary/10 text-xs', signup ? 'mt-3 pt-1' : 'mt-5 gap-y-1 pt-3')}>
            {[{ label: 'Terms and Conditions', to: '/terms' }, { label: 'Privacy policy', to: '/privacy' }].map(({ label, to }) => (
              <Link key={to} to={to} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1 rounded text-secondary hover:text-accent">
                {label}<ArrowUpRight size={13} aria-hidden="true" />
              </Link>
            ))}
          </footer>
        </section>
      </main>
    </div>
  );
}
