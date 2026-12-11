import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, BookOpen, Flag, ShieldCheck } from 'lucide-react';
import { Logo } from '../ui/Logo';
import { WorkspaceCookieChoices } from '../cookies/WorkspaceCookieChoices';

interface AccountEntryLayoutProps {
  mode: 'signin' | 'signup' | 'password';
  title: string;
  description: string;
  children: ReactNode;
}

export default function AccountEntryLayout({ mode, title, description, children }: AccountEntryLayoutProps) {
  const institute = useLocation().pathname.startsWith('/org/');
  const prefix = institute ? '/org' : '';
  return (
    <div className="landing account-entry flex min-h-dvh flex-col bg-canvas font-sans text-primary">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-3 sm:px-8 sm:py-5">
        <Link to="/" aria-label="RiskRule home" className="rounded-lg"><Logo size="md" /></Link>
        <Link to="/" className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-medium text-secondary hover:text-accent">
          <ArrowLeft size={15} aria-hidden="true" />Back to home
        </Link>
      </header>

      <main className="mx-auto my-auto grid w-full max-w-6xl items-stretch px-4 pb-6 sm:px-8 lg:grid-cols-[0.92fr_1.08fr] lg:pb-12">
        <aside aria-label="Sample trading session" className="hidden flex-col justify-between gap-12 rounded-l-2xl bg-[var(--account-forest)] p-10 text-white lg:flex xl:p-12">
          <div>
            <BookOpen className="mb-6 text-emerald-200" size={30} aria-hidden="true" />
            <h2 className="max-w-sm text-balance font-display text-4xl font-semibold leading-tight tracking-tight">Inside your trading journal</h2>
            <p className="mt-3 max-w-xs text-sm leading-6 text-emerald-50/80">See the decisions behind each trade, from your opening plan to your session review.</p>
          </div>
          <figure className="rounded-xl border border-white/20 bg-white/[0.06] p-5">
            <figcaption className="mb-4 flex items-center justify-between gap-3">
              <span className="font-semibold">Session review</span><span className="text-xs text-emerald-100">Sample journal</span>
            </figcaption>
            <ol className="divide-y divide-white/15">
              <li className="flex items-baseline gap-4 py-3"><time className="font-mono text-xs text-emerald-200">09:15</time><span className="text-sm">Set a ₹2,000 daily loss limit</span></li>
              <li className="flex items-baseline gap-4 py-3"><time className="font-mono text-xs text-emerald-200">11:06</time><span className="text-sm">Reached the daily limit</span></li>
              <li className="flex items-baseline gap-4 py-3"><time className="font-mono text-xs text-emerald-200">12:10</time><span className="text-sm">Two more trades added ₹1,550 in losses</span></li>
            </ol>
            <p className="mt-2 flex items-center gap-2 border-t border-white/15 pt-3 text-xs text-emerald-100"><Flag size={15} aria-hidden="true" />Review entries after the limit</p>
          </figure>
        </aside>

        <section aria-labelledby="account-entry-title" className="mx-auto flex w-full max-w-lg flex-col justify-center rounded-2xl border border-border bg-surface px-5 py-6 shadow-card sm:p-8 lg:max-w-none lg:rounded-l-none lg:px-10 xl:px-14">
          {mode !== 'password' && <nav aria-label={institute ? 'Institute account access' : 'Trader account access'} className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-surface-1 p-1">
            {([{ key: 'signin', label: institute ? 'Institute sign in' : 'Sign in', path: '/login' }, { key: 'signup', label: institute ? 'Register an institute' : 'Create account', path: '/signup' }] as const).map(item =>
              <Link key={item.key} to={prefix + item.path} aria-current={mode === item.key ? 'page' : undefined}
                className={'flex min-h-10 items-center justify-center rounded-lg text-center text-sm font-semibold ' + (mode === item.key ? 'border border-border bg-surface text-accent shadow-xs' : 'text-secondary hover:text-primary')}>{item.label}</Link>)}
          </nav>}
          <header className="mb-5">
            <h1 id="account-entry-title" className="text-balance text-3xl font-semibold tracking-tight">{title}</h1>
            <p className="mt-2 text-sm leading-5 text-secondary">{description}</p>
          </header>
          {mode !== 'password' && (
            <nav aria-label={institute ? 'Individual trader access' : 'Institute and organization access'} className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-0 rounded-xl border border-primary/10 bg-surface-1 px-3 text-sm">
              {institute ? (
                <Link to={mode === 'signup' ? '/signup' : '/login'} className="inline-flex min-h-11 items-center rounded font-medium text-accent hover:underline">
                  {mode === 'signup' ? 'Create an individual trader account' : 'Individual trader sign in'}
                </Link>
              ) : (
                <>
                  <Link to="/org/login" className="inline-flex min-h-11 items-center rounded font-medium text-accent hover:underline">Institute sign in</Link>
                  <Link to="/org/signup" className="inline-flex min-h-11 items-center rounded font-medium text-accent hover:underline">Register an institute</Link>
                </>
              )}
            </nav>
          )}
          {children}
          <WorkspaceCookieChoices />
          <footer className="mt-5 flex flex-wrap items-center gap-x-4 border-t border-border pt-2 text-xs text-secondary">
            <ShieldCheck size={15} aria-hidden="true" />
            {[{ label: 'Terms and conditions', to: '/terms' }, { label: 'Privacy policy', to: '/privacy' }].map(item =>
              <Link key={item.to} to={item.to} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1 rounded hover:text-accent">{item.label}<ArrowUpRight size={12} aria-hidden="true" /></Link>)}
          </footer>
        </section>
      </main>
    </div>
  );
}
