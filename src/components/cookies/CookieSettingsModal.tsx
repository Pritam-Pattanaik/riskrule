import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, BarChart3, Check, Lock, ShieldCheck, X } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Logo } from '../ui/Logo';
import { useCookieConsent } from './cookieConsentContext';
import { COOKIE_CATEGORIES } from './cookiePreferences';

/**
 * Accessible Cookie Preferences modal allowing visitors to inspect categories,
 * toggle optional Google Analytics 4 consent, save choices, or withdraw consent.
 */
export function CookieSettingsModal() {
  const {
    settingsOpen,
    preferences,
    hasResponded,
    closeSettings,
    savePreferences,
    rejectOptional,
  } = useCookieConsent();
  const [analyticsEnabled, setAnalyticsEnabled] = useState(preferences.analytics);
  const modalRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const shouldReduceMotion = useReducedMotion();

  // Sync draft toggle state when modal opens
  useEffect(() => {
    if (settingsOpen) {
      setAnalyticsEnabled(preferences.analytics);
    }
  }, [settingsOpen, preferences.analytics]);

  // Body scroll lock, Escape handling, focus trap, and focus restoration
  useEffect(() => {
    if (!settingsOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeSettings();
        return;
      }

      if (e.key === 'Tab' && modalRef.current) {
        const focusables = modalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first || !modalRef.current.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    const focusTimer = setTimeout(() => {
      const focusables = modalRef.current?.querySelectorAll<HTMLElement>(
        'button:not([disabled]), [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      focusables?.[0]?.focus();
    }, 30);

    return () => {
      clearTimeout(focusTimer);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [settingsOpen, closeSettings]);

  if (typeof document === 'undefined') return null;

  const essentialMeta = COOKIE_CATEGORIES.find((c) => c.id === 'essential')!;
  const analyticsMeta = COOKIE_CATEGORIES.find((c) => c.id === 'analytics')!;

  const formattedUpdatedAt =
    hasResponded && preferences.updatedAt
      ? new Date(preferences.updatedAt).toLocaleDateString(undefined, {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        })
      : null;

  return createPortal(
    <AnimatePresence>
      {settingsOpen && (
        <div className="fixed inset-0 z-[10000] flex items-end justify-center p-0 font-sans sm:items-center sm:p-4">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={closeSettings}
            className="fixed inset-0 bg-[#0F172A]/50 backdrop-blur-[4px]"
            aria-hidden="true"
          />

          {/* Dialog */}
          <motion.div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cookie-preferences-title"
            aria-describedby="cookie-preferences-desc"
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.975 }}
            animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.975 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              'relative z-10 flex max-h-[90dvh] w-full max-w-[540px] flex-col overflow-hidden',
              'rounded-t-2xl border border-[#0F172A]/12 bg-white text-[#0F172A] sm:rounded-2xl',
              'shadow-[0_1px_2px_rgba(15,23,42,0.06),0_32px_80px_-20px_rgba(15,23,42,0.38)]',
            )}
          >
            {/* Header */}
            <div className="border-b border-[#0F172A]/[0.08] bg-[#F8FAFC]/85 px-5 py-4 sm:px-6 sm:py-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="mb-2 flex items-center gap-2">
                    <span
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-[#0F172A]/10 bg-white shadow-sm"
                      aria-hidden="true"
                    >
                      <Logo variant="icon" size="sm" className="!h-3.5 !w-3.5 !drop-shadow-none" />
                    </span>
                    <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#64748B]">
                      Privacy &amp; Cookie Controls
                    </span>
                  </div>
                  <h2
                    id="cookie-preferences-title"
                    className="text-[19px] font-semibold leading-tight tracking-[-0.025em] text-[#0F172A]"
                  >
                    Cookie preferences
                  </h2>
                  <p id="cookie-preferences-desc" className="mt-1.5 text-[13px] leading-[1.55] text-[#475569]">
                    Manage how RiskRule uses cookies on this browser. Essential cookies stay active for security and
                    sessions; optional analytics remains off unless you enable it.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={closeSettings}
                  aria-label="Close cookie preferences"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-transparent text-[#64748B] transition-colors hover:border-[#0F172A]/10 hover:bg-white hover:text-[#0F172A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
                >
                  <X size={17} strokeWidth={2} />
                </button>
              </div>
            </div>

            {/* Categories body */}
            <div className="flex-1 space-y-3.5 overflow-y-auto px-5 py-5 sm:px-6">
              {/* Essential cookies (locked on) */}
              <div className="rounded-xl border border-[#0F172A]/[0.09] bg-[#F8FAFC]/80 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#10B981]/25 bg-[#ECFDF5] text-[#047857]">
                      <Lock size={14} strokeWidth={2} aria-hidden="true" />
                    </span>
                    <h3 className="text-[14.5px] font-semibold tracking-[-0.01em] text-[#0F172A]">
                      {essentialMeta.name}
                    </h3>
                  </div>
                  <span className="inline-flex items-center gap-1 rounded-full border border-[#10B981]/25 bg-[#ECFDF5] px-2.5 py-0.5 text-[11px] font-semibold text-[#047857]">
                    <Check size={11.5} strokeWidth={2.5} aria-hidden="true" />
                    Always active
                  </span>
                </div>

                <p className="mt-2.5 text-[13px] leading-[1.55] text-[#475569]">{essentialMeta.description}</p>

                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {essentialMeta.examples.map((cookieName) => (
                    <code
                      key={cookieName}
                      className="rounded-md border border-[#0F172A]/10 bg-white px-2 py-0.5 font-mono text-[11px] text-[#334155]"
                    >
                      {cookieName}
                    </code>
                  ))}
                </div>
              </div>

              {/* Optional Analytics cookies (independent switch) */}
              <div
                className={cn(
                  'rounded-xl border p-4 transition-colors duration-200',
                  analyticsEnabled
                    ? 'border-[#22C55E]/45 bg-[#F0FDF4]/35'
                    : 'border-[#0F172A]/12 bg-white',
                )}
              >
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        'flex h-7 w-7 items-center justify-center rounded-lg border transition-colors',
                        analyticsEnabled
                          ? 'border-[#10B981]/25 bg-[#ECFDF5] text-[#047857]'
                          : 'border-[#0F172A]/10 bg-[#F8FAFC] text-[#64748B]',
                      )}
                    >
                      <BarChart3 size={14} strokeWidth={2} aria-hidden="true" />
                    </span>
                    <label
                      htmlFor="cookie-analytics-switch"
                      className="cursor-pointer text-[14.5px] font-semibold tracking-[-0.01em] text-[#0F172A]"
                    >
                      {analyticsMeta.name}
                    </label>
                  </div>

                  <button
                    id="cookie-analytics-switch"
                    type="button"
                    role="switch"
                    aria-checked={analyticsEnabled}
                    aria-label="Toggle analytics cookies"
                    onClick={() => setAnalyticsEnabled((prev) => !prev)}
                    className={cn(
                      'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200',
                      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:ring-offset-2 focus-visible:ring-offset-white',
                      analyticsEnabled ? 'bg-[#22C55E]' : 'bg-[#CBD5E1]',
                    )}
                  >
                    <span
                      className={cn(
                        'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200',
                        analyticsEnabled ? 'translate-x-5' : 'translate-x-0',
                      )}
                    />
                  </button>
                </div>

                <p className="mt-2.5 text-[13px] leading-[1.55] text-[#475569]">{analyticsMeta.description}</p>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {analyticsMeta.examples.map((cookieName) => (
                      <code
                        key={cookieName}
                        className="rounded-md border border-[#0F172A]/10 bg-[#F8FAFC] px-2 py-0.5 font-mono text-[11px] text-[#334155]"
                      >
                        {cookieName}
                      </code>
                    ))}
                  </div>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 text-[11.5px] font-medium',
                      analyticsEnabled ? 'text-[#047857]' : 'text-[#64748B]',
                    )}
                  >
                    <span
                      className={cn(
                        'h-1.5 w-1.5 rounded-full',
                        analyticsEnabled ? 'bg-[#22C55E]' : 'bg-[#94A3B8]',
                      )}
                      aria-hidden="true"
                    />
                    {analyticsEnabled ? 'Enabled · GA4' : 'Disabled'}
                  </span>
                </div>
              </div>

              {/* Privacy guarantee strip */}
              <div className="flex items-start gap-2.5 rounded-xl border border-[#0F172A]/[0.07] bg-[#F8FAFC]/75 px-3.5 py-2.5 text-[12px] leading-[1.5] text-[#475569]">
                <ShieldCheck size={15} className="mt-0.5 shrink-0 text-[#047857]" aria-hidden="true" />
                <span>
                  Advertising personalization stays disabled at all times. No trading journal entries, emotional notes,
                  or private account details are shared with Google Analytics.
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[12px] text-[#64748B]">
                <div className="flex items-center gap-4">
                  <Link
                    to="/cookie-policy"
                    onClick={closeSettings}
                    className="inline-flex items-center gap-0.5 font-medium text-[#047857] underline decoration-[#047857]/30 underline-offset-4 hover:text-[#065F46]"
                  >
                    Cookie Policy
                    <ArrowUpRight size={12} aria-hidden="true" />
                  </Link>
                  <Link
                    to="/privacy"
                    onClick={closeSettings}
                    className="inline-flex items-center gap-0.5 font-medium text-[#047857] underline decoration-[#047857]/30 underline-offset-4 hover:text-[#065F46]"
                  >
                    Privacy Policy
                    <ArrowUpRight size={12} aria-hidden="true" />
                  </Link>
                </div>
                {formattedUpdatedAt && (
                  <span className="font-mono text-[11px]">
                    Saved {formattedUpdatedAt} · v{preferences.version}
                  </span>
                )}
              </div>
            </div>

            {/* Footer actions */}
            <div className="grid grid-cols-1 gap-2.5 border-t border-[#0F172A]/[0.08] bg-[#F8FAFC] px-5 py-3.5 sm:grid-cols-2 sm:px-6">
              <button
                type="button"
                onClick={rejectOptional}
                className={cn(
                  'inline-flex h-10 items-center justify-center rounded-xl border border-[#0F172A]/15 bg-white px-4 text-[13.5px] font-semibold text-[#0F172A] shadow-sm',
                  'transition-all duration-150 hover:border-[#0F172A]/30 hover:bg-[#F1F5F9] active:scale-[0.98]',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8FAFC]',
                )}
              >
                Reject optional cookies
              </button>

              <button
                type="button"
                onClick={() => savePreferences(analyticsEnabled)}
                className={cn(
                  'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#22C55E] px-5 text-[13.5px] font-semibold text-[#0F172A]',
                  'shadow-[0_1px_0_rgba(255,255,255,0.4)_inset,0_4px_14px_-4px_rgba(34,197,94,0.55)]',
                  'transition-all duration-150 hover:bg-[#0E9F6E] active:scale-[0.98]',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8FAFC]',
                )}
              >
                <Check size={15} strokeWidth={2.25} aria-hidden="true" />
                Save my preferences
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

