import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowUpRight, BarChart3, Check, Lock, SlidersHorizontal } from 'lucide-react';
import { cn } from '../../lib/cn';
import { normalizePagePath } from '../../lib/siteMetadata';
import { Logo } from '../ui/Logo';
import { useCookieConsent } from './cookieConsentContext';

/**
 * RiskRule cookie consent interface.
 * Renders as a centered, structured SaaS dialog on primary pages so visitors notice it clearly,
 * and docks cleanly to the bottom-left on /cookie-policy and /privacy so policy text stays readable.
 */
export function CookieConsent() {
  const { bannerVisible, acceptAll, openSettings } = useCookieConsent();
  const { pathname } = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const normalizedPath = normalizePagePath(pathname);
  if (/^\/(?:app(?:\/|$)|(?:org\/)?(?:login|signup)\/?$|org\/force-password\/?$|(?:forgot|reset)-password\/?$)/.test(normalizedPath)) return null;
  const isPolicyPage = normalizedPath === '/cookie-policy' || normalizedPath === '/privacy';

  const cardContent = (
    <motion.aside
      role={isPolicyPage ? 'region' : 'dialog'}
      aria-modal={isPolicyPage ? undefined : true}
      aria-labelledby="cookie-consent-title"
      initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.975 }}
      animate={shouldReduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.975 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        'overflow-hidden rounded-2xl border border-[#0F172A]/12 bg-white font-sans text-[#0F172A]',
        'shadow-[0_1px_2px_rgba(15,23,42,0.05),0_24px_64px_-16px_rgba(15,23,42,0.24)]',
        isPolicyPage
          ? 'fixed bottom-24 left-3 right-3 z-[950] sm:bottom-6 sm:left-6 sm:right-auto sm:w-[420px] sm:max-w-[calc(100vw-7rem)]'
          : 'relative w-full max-w-[440px]',
      )}
    >
      {/* Branded header strip */}
      <div className="flex items-center justify-between gap-3 border-b border-[#0F172A]/[0.07] bg-[#F8FAFC]/85 px-5 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-[#0F172A]/10 bg-white shadow-sm"
            aria-hidden="true"
          >
            <Logo variant="icon" size="sm" className="!h-4 !w-4 !drop-shadow-none" />
          </span>
          <span className="text-[12.5px] font-semibold tracking-[-0.01em] text-[#0F172A]">
            RiskRule Privacy
          </span>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#0F172A]/10 bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#475569]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" aria-hidden="true" />
          Essential active
        </span>
      </div>

      {/* Main message */}
      <div className="px-5 py-5 sm:px-6">
        <h2
          id="cookie-consent-title"
          className="text-[19px] font-semibold leading-snug tracking-[-0.025em] text-[#0F172A]"
        >
          Your privacy matters
        </h2>
        <p className="mt-2 text-[13.5px] leading-[1.6] text-[#475569]">
          RiskRule uses essential cookies to keep our website working smoothly. With your permission, we also use
          Google Analytics to understand how visitors interact with our platform and improve your experience.
        </p>

        {/* Compact category overview on centered prompt */}
        {!isPolicyPage && (
          <div className="mt-4 divide-y divide-[#0F172A]/[0.06] overflow-hidden rounded-xl border border-[#0F172A]/[0.08] bg-[#F8FAFC]/80">
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[12.5px]">
              <div className="flex min-w-0 items-center gap-2">
                <Lock size={13.5} className="shrink-0 text-[#047857]" aria-hidden="true" />
                <span className="font-medium text-[#0F172A]">Essential cookies</span>
                <span className="hidden truncate text-[#64748B] sm:inline">· Security &amp; sessions</span>
              </div>
              <span className="shrink-0 rounded-full border border-[#10B981]/25 bg-[#ECFDF5] px-2 py-0.5 text-[11px] font-semibold text-[#047857]">
                Always on
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-[12.5px]">
              <div className="flex min-w-0 items-center gap-2">
                <BarChart3 size={13.5} className="shrink-0 text-[#64748B]" aria-hidden="true" />
                <span className="font-medium text-[#0F172A]">Analytics cookies</span>
                <span className="hidden truncate text-[#64748B] sm:inline">· Google Analytics 4</span>
              </div>
              <span className="shrink-0 rounded-full border border-[#0F172A]/10 bg-white px-2 py-0.5 text-[11px] font-medium text-[#64748B]">
                Optional
              </span>
            </div>
          </div>
        )}

        {/* Policy links */}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] font-medium">
          <Link
            to="/cookie-policy"
            className="inline-flex items-center gap-1 rounded text-[#047857] underline decoration-[#047857]/30 underline-offset-4 transition-colors hover:text-[#065F46] hover:decoration-[#065F46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
          >
            Cookie Policy
            <ArrowUpRight size={12.5} aria-hidden="true" />
          </Link>
          <Link
            to="/privacy"
            className="inline-flex items-center gap-1 rounded text-[#047857] underline decoration-[#047857]/30 underline-offset-4 transition-colors hover:text-[#065F46] hover:decoration-[#065F46] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E]"
          >
            Privacy Policy
            <ArrowUpRight size={12.5} aria-hidden="true" />
          </Link>
        </div>
      </div>

      {/* Action footer */}
      <div className="grid grid-cols-1 gap-2.5 border-t border-[#0F172A]/[0.08] bg-[#F8FAFC] px-5 py-3.5 sm:grid-cols-2 sm:px-6">
        <button
          type="button"
          onClick={openSettings}
          className={cn(
            'inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#0F172A]/15 bg-white px-4 text-[13.5px] font-semibold text-[#0F172A] shadow-sm',
            'transition-all duration-150 hover:border-[#0F172A]/25 hover:bg-[#F1F5F9] active:scale-[0.98]',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8FAFC]',
          )}
        >
          <SlidersHorizontal size={14} strokeWidth={2} aria-hidden="true" />
          Customize
        </button>

        <button
          type="button"
          onClick={acceptAll}
          className={cn(
            'inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl px-4 text-[13.5px] font-semibold',
            'bg-[#22C55E] text-[#0F172A] shadow-[0_1px_0_rgba(255,255,255,0.4)_inset,0_4px_14px_-4px_rgba(34,197,94,0.55)]',
            'transition-all duration-150 hover:bg-[#0E9F6E] hover:shadow-[0_1px_0_rgba(255,255,255,0.25)_inset,0_6px_18px_-4px_rgba(14,159,110,0.55)] active:scale-[0.98]',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22C55E] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F8FAFC]',
          )}
        >
          <Check size={15} strokeWidth={2.25} aria-hidden="true" />
          Accept all
        </button>
      </div>
    </motion.aside>
  );

  return (
    <AnimatePresence>
      {bannerVisible && (
        isPolicyPage ? (
          cardContent
        ) : (
          <motion.div
            key="cookie-center-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-[1050] flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-[4px]"
          >
            {cardContent}
          </motion.div>
        )
      )}
    </AnimatePresence>
  );
}
