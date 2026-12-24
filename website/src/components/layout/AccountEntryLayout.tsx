import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Building2,
  CheckCircle2,
  Flag,
  Lock,
  ShieldCheck,
  Sparkles,
  User,
  Users,
} from 'lucide-react';
import { Logo } from '../ui/Logo';
import { WorkspaceCookieChoices } from '../cookies/WorkspaceCookieChoices';
import { cn } from '../../lib/cn';

interface AccountEntryLayoutProps {
  mode: 'signin' | 'signup' | 'password';
  title: string;
  description: string;
  children: ReactNode;
}

export default function AccountEntryLayout({
  mode,
  title,
  description,
  children,
}: AccountEntryLayoutProps) {
  const location = useLocation();
  const reducedMotion = useReducedMotion();
  const institute = location.pathname.startsWith('/org/');
  const prefix = institute ? '/org' : '';
  const targetModePath = mode === 'signup' ? '/signup' : '/login';

  return (
    <div className="landing account-entry relative flex min-h-dvh flex-col overflow-x-clip bg-canvas font-sans text-primary">
      {/* Subtle architectural backdrop */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -left-24 top-0 h-[28rem] w-[28rem] rounded-full bg-[var(--brand-green)]/[0.08] blur-[120px]" />
        <div className="absolute -right-24 bottom-0 h-[26rem] w-[30rem] rounded-full bg-[#0E9F6E]/[0.07] blur-[120px]" />
      </div>

      <header className="relative z-10 mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8 sm:py-5">
        <Link to="/" aria-label="RiskRule home" className="rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-green)]">
          <Logo size="md" />
        </Link>
        <Link
          to="/"
          className="inline-flex min-h-10 items-center gap-2 rounded-full border border-primary/10 bg-surface/85 px-4 text-sm font-medium text-secondary shadow-xs backdrop-blur-sm transition-colors hover:border-primary/20 hover:text-accent"
        >
          <ArrowLeft size={15} aria-hidden="true" />
          Back to home
        </Link>
      </header>

      <main className="relative z-10 mx-auto my-auto grid w-full max-w-[1140px] items-stretch px-4 pb-8 pt-2 sm:px-8 lg:grid-cols-[0.94fr_1.06fr] lg:pb-12">
        {/* Left Context-Aware Dark Emerald Showcase */}
        <aside
          aria-label={institute ? 'Sample institute workspace' : 'Sample trading session'}
          className="relative hidden flex-col justify-between gap-10 overflow-hidden rounded-l-3xl border border-r-0 border-[#1E3A32] bg-[#0B1C18] p-10 text-white shadow-[0_32px_70px_-20px_rgba(11,28,24,0.45)] lg:flex xl:p-12"
        >
          {/* Subtle top glow & fine grid texture */}
          <div
            className="pointer-events-none absolute inset-0 opacity-[0.14]"
            aria-hidden="true"
            style={{
              backgroundImage:
                'linear-gradient(to right, rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.22) 1px, transparent 1px)',
              backgroundSize: '36px 36px',
              maskImage: 'radial-gradient(ellipse 80% 70% at 30% 15%, black, transparent)',
            }}
          />
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#4ADE80]/55 to-transparent"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute -left-20 -top-20 h-64 w-64 rounded-full bg-[#22C55E]/20 blur-[90px]"
            aria-hidden="true"
          />

          <div className="relative">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#4ADE80]/25 bg-[#4ADE80]/10 px-3 py-1">
              <span className="h-1.5 w-1.5 rounded-full bg-[#4ADE80] animate-live-pulse" aria-hidden="true" />
              <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.09em] text-[#86EFAC]">
                {institute ? 'Institute Workspace' : 'Trader Workspace'}
              </span>
            </div>

            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.06] text-[#4ADE80] shadow-inner">
              {institute ? (
                <Building2 size={24} aria-hidden="true" />
              ) : (
                <BookOpen size={24} aria-hidden="true" />
              )}
            </div>

            <h2 className="max-w-sm text-balance font-display text-[34px] font-bold leading-[1.08] tracking-[-0.03em]">
              {institute ? 'Coach disciplined trading cohorts' : 'Inside your trading journal'}
            </h2>
            <p className="mt-3.5 max-w-sm text-[14.5px] leading-6 text-emerald-50/75">
              {institute
                ? 'Bring student journals, daily risk limits, and mentor session reviews together in one academy workspace.'
                : 'See the decisions behind each trade, from your opening risk plan to Lunar AI coaching and session reviews.'}
            </p>
          </div>

          <div className="relative space-y-5">
            {institute ? (
              <figure className="rounded-2xl border border-white/15 bg-white/[0.05] p-5 backdrop-blur-sm">
                <figcaption className="mb-4 flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-2 text-sm font-semibold text-white">
                    <Users size={15} className="text-[#4ADE80]" aria-hidden="true" />
                    Cohort snapshot
                  </span>
                  <span className="rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 text-[11px] text-emerald-100/90">
                    Sample workspace
                  </span>
                </figcaption>
                <ol className="divide-y divide-white/10">
                  <li className="flex items-center justify-between gap-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="h-2 w-2 rounded-full bg-[#4ADE80]" aria-hidden="true" />
                      <span className="text-sm text-emerald-50/90">Batch A · Rule compliance</span>
                    </div>
                    <span className="rounded-md bg-[#4ADE80]/15 px-2 py-0.5 font-mono text-[11px] font-medium text-[#86EFAC]">
                      Active
                    </span>
                  </li>
                  <li className="flex items-center justify-between gap-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="h-2 w-2 rounded-full bg-amber-400" aria-hidden="true" />
                      <span className="text-sm text-emerald-50/90">Alerts · Daily limit warnings</span>
                    </div>
                    <span className="rounded-md bg-amber-400/15 px-2 py-0.5 font-mono text-[11px] font-medium text-amber-200">
                      2 flagged
                    </span>
                  </li>
                  <li className="flex items-center justify-between gap-4 py-3">
                    <div className="flex items-center gap-3">
                      <span className="h-2 w-2 rounded-full bg-emerald-300" aria-hidden="true" />
                      <span className="text-sm text-emerald-50/90">Mentors · Session reviews</span>
                    </div>
                    <span className="rounded-md bg-white/10 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-100">
                      Synced
                    </span>
                  </li>
                </ol>
                <p className="mt-2 flex items-center gap-2 border-t border-white/10 pt-3 text-xs text-emerald-100/80">
                  <ShieldCheck size={14} className="text-[#4ADE80]" aria-hidden="true" />
                  Dedicated organization code for students &amp; mentors
                </p>
              </figure>
            ) : (
              <figure className="rounded-2xl border border-white/15 bg-white/[0.05] p-5 backdrop-blur-sm">
                <figcaption className="mb-4 flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold text-white">Session review</span>
                  <span className="rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 text-[11px] text-emerald-100/90">
                    Sample journal
                  </span>
                </figcaption>
                <ol className="relative space-y-0">
                  <span
                    className="pointer-events-none absolute bottom-5 left-[7px] top-5 w-px bg-white/15"
                    aria-hidden="true"
                  />
                  <li className="relative flex items-start gap-3.5 pb-3.5">
                    <span className="relative z-10 mt-1.5 h-[15px] w-[15px] shrink-0 rounded-full border-2 border-[#4ADE80] bg-[#0B1C18]" aria-hidden="true" />
                    <div className="flex flex-1 items-baseline justify-between gap-3">
                      <span className="text-sm text-emerald-50/95">Set a ₹2,000 daily loss limit</span>
                      <time className="shrink-0 font-mono text-xs text-[#86EFAC]">09:15</time>
                    </div>
                  </li>
                  <li className="relative flex items-start gap-3.5 pb-3.5">
                    <span className="relative z-10 mt-1.5 h-[15px] w-[15px] shrink-0 rounded-full border-2 border-amber-400 bg-[#0B1C18]" aria-hidden="true" />
                    <div className="flex flex-1 items-baseline justify-between gap-3">
                      <span className="text-sm text-amber-100">Reached the daily limit</span>
                      <time className="shrink-0 font-mono text-xs text-amber-200">11:06</time>
                    </div>
                  </li>
                  <li className="relative flex items-start gap-3.5">
                    <span className="relative z-10 mt-1.5 flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-full bg-red-500/20 text-red-400" aria-hidden="true">
                      <AlertTriangle size={10} />
                    </span>
                    <div className="flex flex-1 items-baseline justify-between gap-3">
                      <span className="text-sm text-red-200">Two more trades added ₹1,550 in losses</span>
                      <time className="shrink-0 font-mono text-xs text-red-300">12:10</time>
                    </div>
                  </li>
                </ol>
                <p className="mt-4 flex items-center gap-2 border-t border-white/10 pt-3 text-xs text-emerald-100/80">
                  <Flag size={14} className="text-[#4ADE80]" aria-hidden="true" />
                  Review entries after the limit
                </p>
              </figure>
            )}

            {/* Compact Trust Signals */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-emerald-100/70">
              <span className="inline-flex items-center gap-1.5">
                <Lock size={13} className="text-[#4ADE80]" aria-hidden="true" />
                {institute ? 'Role-based access' : 'Encrypted workspace'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Sparkles size={13} className="text-[#4ADE80]" aria-hidden="true" />
                {institute ? 'Cohort analytics' : 'Lunar AI coaching'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={13} className="text-[#4ADE80]" aria-hidden="true" />
                {institute ? 'Org-code sign in' : 'Free Starter plan'}
              </span>
            </div>
          </div>
        </aside>

        {/* Right Interactive Auth Panel */}
        <section
          aria-labelledby="account-entry-title"
          className="mx-auto flex w-full max-w-lg flex-col justify-center rounded-3xl border border-primary/10 bg-surface px-5 py-6 shadow-[0_24px_60px_-20px_rgba(15,23,42,0.12)] sm:p-8 lg:max-w-none lg:rounded-l-none lg:border-l-0 lg:px-10 lg:py-9 xl:px-14"
        >
          {/* Tier 1: Account Type Card Selector (Individual vs Institute) */}
          {mode !== 'password' && (
            <nav
              aria-label="Account type"
              className="mb-4 grid grid-cols-2 gap-2.5"
            >
              <Link
                to={targetModePath}
                aria-current={!institute ? 'true' : undefined}
                className={cn(
                  'group relative flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-green)]',
                  !institute
                    ? 'border-[var(--brand-green)]/50 bg-[var(--brand-green)]/[0.06] shadow-xs'
                    : 'border-primary/10 bg-canvas/60 hover:border-primary/20 hover:bg-surface-1/60',
                )}
              >
                <span
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors',
                    !institute
                      ? 'border-[var(--brand-green)]/30 bg-[var(--brand-green)]/15 text-accent'
                      : 'border-primary/10 bg-surface text-secondary group-hover:text-primary',
                  )}
                >
                  <User size={16} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span
                    className={cn(
                      'block truncate text-[13.5px] font-semibold leading-tight',
                      !institute ? 'text-primary' : 'text-secondary group-hover:text-primary',
                    )}
                  >
                    Individual
                  </span>
                  <span className="mt-0.5 block truncate text-[11.5px] text-tertiary">
                    Personal journal
                  </span>
                </span>
                {!institute && (
                  <span
                    className="ml-auto h-2 w-2 shrink-0 rounded-full bg-[var(--brand-green)]"
                    aria-hidden="true"
                  />
                )}
              </Link>

              <Link
                to={`/org${targetModePath}`}
                aria-current={institute ? 'true' : undefined}
                className={cn(
                  'group relative flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 transition-all duration-150 outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-green)]',
                  institute
                    ? 'border-[var(--brand-green)]/50 bg-[var(--brand-green)]/[0.06] shadow-xs'
                    : 'border-primary/10 bg-canvas/60 hover:border-primary/20 hover:bg-surface-1/60',
                )}
              >
                <span
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors',
                    institute
                      ? 'border-[var(--brand-green)]/30 bg-[var(--brand-green)]/15 text-accent'
                      : 'border-primary/10 bg-surface text-secondary group-hover:text-primary',
                  )}
                >
                  <Building2 size={16} aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span
                    className={cn(
                      'block truncate text-[13.5px] font-semibold leading-tight',
                      institute ? 'text-primary' : 'text-secondary group-hover:text-primary',
                    )}
                  >
                    Institute
                  </span>
                  <span className="mt-0.5 block truncate text-[11.5px] text-tertiary">
                    Academy &amp; cohorts
                  </span>
                </span>
                {institute && (
                  <span
                    className="ml-auto h-2 w-2 shrink-0 rounded-full bg-[var(--brand-green)]"
                    aria-hidden="true"
                  />
                )}
              </Link>
            </nav>
          )}

          {/* Tier 2: Action Segmented Switcher (Sign in vs Create account) */}
          {mode !== 'password' && (
            <nav
              aria-label={institute ? 'Institute account access' : 'Trader account access'}
              className="mb-6 grid grid-cols-2 gap-1 rounded-xl border border-primary/[0.06] bg-surface-1 p-1"
            >
              {(
                [
                  {
                    key: 'signin',
                    label: institute ? 'Institute sign in' : 'Sign in',
                    path: '/login',
                  },
                  {
                    key: 'signup',
                    label: institute ? 'Register institute' : 'Create account',
                    path: '/signup',
                  },
                ] as const
              ).map((item) => {
                const active = mode === item.key;
                return (
                  <Link
                    key={item.key}
                    to={prefix + item.path}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'relative flex min-h-10 items-center justify-center rounded-lg px-2 text-center text-sm font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-green)]',
                      active ? 'text-accent' : 'text-secondary hover:text-primary',
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId={`auth-mode-pill-${institute ? 'org' : 'ind'}`}
                        className="absolute inset-0 rounded-lg border border-primary/[0.08] bg-surface shadow-xs"
                        transition={
                          reducedMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 450, damping: 34 }
                        }
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          )}

          <header className="mb-5">
            <h1
              id="account-entry-title"
              className="text-balance font-display text-[28px] font-bold leading-tight tracking-[-0.03em] text-primary sm:text-[32px]"
            >
              {title}
            </h1>
            <p className="mt-1.5 text-sm leading-6 text-secondary">{description}</p>
          </header>

          {children}

          <WorkspaceCookieChoices />

          <footer className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-primary/[0.08] pt-3 text-xs text-secondary">
            <ShieldCheck size={15} className="text-accent" aria-hidden="true" />
            {[
              { label: 'Terms and conditions', to: '/terms' },
              { label: 'Privacy policy', to: '/privacy' },
            ].map((item) => (
              <Link
                key={item.to}
                to={item.to}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-8 items-center gap-1 rounded transition-colors hover:text-accent"
              >
                {item.label}
                <ArrowUpRight size={12} aria-hidden="true" />
              </Link>
            ))}
          </footer>
        </section>
      </main>
    </div>
  );
}

