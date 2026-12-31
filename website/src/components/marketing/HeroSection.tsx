import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Activity, ArrowRight, Brain, ShieldCheck } from 'lucide-react';
import { btnPrimary, btnSecondary, container } from './MarketingBits';
import { HOME_HERO_CONTENT } from '../../lib/homeSeoContent';
import { easeEditorial, SlideIn } from '../ui/Motion';
import { cn } from '../../lib/cn';

const heroCurve =
  'M 12 112 C 56 106, 86 78, 130 84 C 174 90, 208 54, 256 60 C 306 66, 340 34, 392 42 C 440 49, 478 22, 528 16';
const heroArea = `${heroCurve} L 528 134 L 12 134 Z`;

const heroBars = [34, 52, 42, 68, 56, 78, 62, 88, 72, 94, 82, 98];
const heroWave = [14, 28, 18, 36, 22, 40, 26, 16, 34, 22, 30, 18];

const ACCENT_PHRASE = 'Risk Management Platform';
const accentIndex = HOME_HERO_CONTENT.heading.indexOf(ACCENT_PHRASE);
const headingLead =
  accentIndex >= 0 ? HOME_HERO_CONTENT.heading.slice(0, accentIndex) : HOME_HERO_CONTENT.heading;
const headingAccent = accentIndex >= 0 ? ACCENT_PHRASE : '';
const headingTail =
  accentIndex >= 0 ? HOME_HERO_CONTENT.heading.slice(accentIndex + ACCENT_PHRASE.length) : '';

const HERO_TYPING_SEGMENTS: ReadonlyArray<{ text: string; strong?: boolean }> = [
  { text: 'RiskRule is an ' },
  { text: 'AI-powered trading journal', strong: true },
  { text: ' and ' },
  { text: 'trading risk management software in India', strong: true },
  {
    text: ' designed to help traders analyse performance, monitor trading behaviour and enforce predefined trading rules. With intelligent trade-blocking controls and Lunar AI coaching, RiskRule helps you stay accountable to your trading plan. Track every trade, analyse your trading patterns, set personal risk limits and prevent further trading when your predefined rules are breached.',
  },
];

const TOTAL_CHARS = HERO_TYPING_SEGMENTS.reduce((sum, seg) => sum + seg.text.length, 0);

function TypingSeoCopy({ reducedMotion }: { reducedMotion: boolean | null }) {
  const [typedCount, setTypedCount] = useState(reducedMotion ? TOTAL_CHARS : 0);

  useEffect(() => {
    if (reducedMotion) {
      setTypedCount(TOTAL_CHARS);
      return;
    }

    let current = 0;
    let intervalId: number | undefined;
    const startDelay = window.setTimeout(() => {
      intervalId = window.setInterval(() => {
        // Advance 2 characters per tick for a crisp, readable AI typing cadence (~4.5s total)
        current = Math.min(current + 2, TOTAL_CHARS);
        setTypedCount(current);
        if (current >= TOTAL_CHARS && intervalId !== undefined) {
          window.clearInterval(intervalId);
        }
      }, 22);
    }, 260);

    return () => {
      window.clearTimeout(startDelay);
      if (intervalId !== undefined) {
        window.clearInterval(intervalId);
      }
    };
  }, [reducedMotion]);

  const segments = useMemo(() => {
    let cursor = 0;
    return HERO_TYPING_SEGMENTS.map((seg) => {
      const start = cursor;
      const end = start + seg.text.length;
      cursor = end;
      const localTyped = Math.max(0, Math.min(seg.text.length, typedCount - start));
      return {
        ...seg,
        typed: seg.text.slice(0, localTyped),
        remaining: seg.text.slice(localTyped),
        showCaretHere:
          typedCount >= start &&
          (typedCount < end || (end === TOTAL_CHARS && typedCount === TOTAL_CHARS)),
      };
    });
  }, [typedCount]);

  const isTyping = typedCount < TOTAL_CHARS;

  return (
    <div className="relative mx-auto mt-6 max-w-3xl overflow-hidden rounded-2xl border border-primary/10 bg-surface/85 px-5 py-5 shadow-card backdrop-blur-sm sm:px-8 sm:py-6">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-transparent via-[var(--brand-green)]/55 to-transparent"
        aria-hidden="true"
      />
      <p className="text-center text-pretty text-[15.5px] leading-[1.75] text-secondary sm:text-[17px] sm:leading-[1.8]">
        {segments.map((seg, idx) => {
          const content = (
            <>
              <span>{seg.typed}</span>
              {seg.showCaretHere && !reducedMotion && (
                <motion.span
                  aria-hidden="true"
                  className="mx-[1px] inline-block h-[1.12em] w-[2px] translate-y-[0.14em] rounded-full bg-[var(--brand-green)] align-baseline"
                  animate={{ opacity: [1, 1, 0, 0] }}
                  transition={{
                    duration: isTyping ? 0.55 : 0.95,
                    repeat: Infinity,
                    times: [0, 0.45, 0.5, 1],
                    ease: 'linear',
                  }}
                />
              )}
              {seg.remaining && (
                <span className="opacity-[0.14] transition-opacity duration-150">
                  {seg.remaining}
                </span>
              )}
            </>
          );

          return seg.strong ? (
            <strong
              key={idx}
              className="font-semibold text-primary"
            >
              {content}
            </strong>
          ) : (
            <span key={idx}>{content}</span>
          );
        })}
      </p>
    </div>
  );
}

export default function HeroSection() {
  const reducedMotion = useReducedMotion();

  return (
    <section
      aria-labelledby="landing-title"
      className="relative overflow-hidden border-b border-primary/[0.06]"
    >
      {/* Subtle architectural background atmosphere */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="floor-grid opacity-55" />
        <div className="absolute left-1/2 top-4 h-[28rem] w-[42rem] -translate-x-1/2 rounded-full bg-[var(--brand-green)]/[0.11] blur-[120px]" />
        <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-canvas to-transparent" />
      </div>

      <div className={cn(container, 'relative pb-14 pt-10 sm:pb-20 sm:pt-14 lg:pt-16')}>
        {/* Centered Editorial Copy + SEO-Safe Typing Format */}
        <div className="mx-auto max-w-4xl text-center">
          <SlideIn delay={0} distance={14}>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/10 bg-surface/90 px-3.5 py-1.5 shadow-xs backdrop-blur-sm">
              <span
                className="h-2 w-2 rounded-full bg-[var(--brand-green)] animate-live-pulse"
                aria-hidden="true"
              />
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-secondary">
                Rule Engine Active
              </span>
            </div>
          </SlideIn>

          <SlideIn delay={0.04} distance={18}>
            <h1
              id="landing-title"
              className="mx-auto max-w-4xl text-balance font-display text-[36px] font-bold leading-[1.06] tracking-[-0.038em] text-primary sm:text-[50px] lg:text-[58px]"
            >
              {headingLead}
              {headingAccent && (
                <span className="bg-gradient-to-r from-[#047857] via-[#0E9F6E] to-[#16A34A] bg-clip-text text-transparent">
                  {headingAccent}
                </span>
              )}
              {headingTail}
            </h1>
          </SlideIn>

          <SlideIn delay={0.08} distance={14}>
            <TypingSeoCopy reducedMotion={reducedMotion} />
          </SlideIn>

          <SlideIn delay={0.14} distance={12}>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/signup"
                className={cn(
                  btnPrimary,
                  'group h-12 rounded-full px-7 text-[15.5px] shadow-[0_1px_0_rgb(255_255_255/0.35)_inset,0_10px_24px_-8px_rgb(34_197_94/0.6)]',
                )}
              >
                {HOME_HERO_CONTENT.cta}
                <ArrowRight
                  size={17}
                  aria-hidden="true"
                  className="transition-transform duration-200 group-hover:translate-x-0.5"
                />
              </Link>
              <a
                href="#how-it-works"
                className={cn(btnSecondary, 'h-12 rounded-full px-6 text-[15px]')}
              >
                How it works
              </a>
            </div>
          </SlideIn>

          <SlideIn delay={0.18} distance={10}>
            <div
              className="mx-auto mt-7 flex max-w-2xl flex-wrap items-center justify-center gap-x-6 gap-y-2.5 text-[13px] font-medium text-secondary"
              aria-hidden="true"
            >
              <span className="inline-flex items-center gap-2">
                <ShieldCheck size={15} className="text-accent" />
                Trade-blocking rules
              </span>
              <span className="inline-flex items-center gap-2">
                <Brain size={15} className="text-accent" />
                Lunar AI coaching
              </span>
              <span className="inline-flex items-center gap-2">
                <Activity size={15} className="text-accent" />
                Behaviour analytics
              </span>
            </div>
          </SlideIn>
        </div>

        {/* Centered Dark Emerald Command Console (purely decorative) */}
        <SlideIn delay={0.22} distance={22}>
          <div aria-hidden="true" className="relative mx-auto mt-10 max-w-5xl sm:mt-12">
            <div className="pointer-events-none absolute -inset-4 rounded-[32px] bg-gradient-to-br from-[var(--brand-green)]/18 via-transparent to-[#0E9F6E]/14 blur-2xl" />

            <div className="relative overflow-hidden rounded-[24px] border border-[#1E3A32] bg-[#0B1C18] text-white shadow-[0_32px_70px_-18px_rgba(11,28,24,0.45),inset_0_1px_0_rgba(255,255,255,0.08)]">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#4ADE80]/45 to-transparent" />

              <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5 sm:px-6">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                  <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
                  <span className="h-2.5 w-2.5 rounded-full bg-[#4ADE80]/60" />
                </div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#4ADE80]/25 bg-[#4ADE80]/10 px-2.5 py-0.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#4ADE80] animate-live-pulse" />
                  <span className="font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-[#86EFAC]">
                    Live Guardrails
                  </span>
                </div>
              </div>

              <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[1.55fr_1fr] lg:items-stretch">
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3.5 sm:p-4">
                  <div className="mb-3 flex items-center justify-between gap-3">
                    <div className="space-y-1.5">
                      <span className="block h-2 w-20 rounded-full bg-white/15" />
                      <span className="block h-3.5 w-32 rounded-full bg-white/25" />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="h-6 w-12 rounded-md border border-[#4ADE80]/25 bg-[#4ADE80]/10" />
                      <span className="h-6 w-10 rounded-md border border-white/10 bg-white/[0.04]" />
                    </div>
                  </div>

                  <svg
                    viewBox="0 0 540 142"
                    className="block h-32 w-full sm:h-40"
                    preserveAspectRatio="none"
                  >
                    <defs>
                      <linearGradient id="heroChartFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#4ADE80" stopOpacity="0.32" />
                        <stop offset="100%" stopColor="#4ADE80" stopOpacity="0" />
                      </linearGradient>
                    </defs>
                    <line
                      x1="8"
                      x2="532"
                      y1="104"
                      y2="104"
                      stroke="#EF4444"
                      strokeOpacity="0.55"
                      strokeWidth="1.25"
                      strokeDasharray="5 5"
                    />
                    <line
                      x1="8"
                      x2="532"
                      y1="62"
                      y2="62"
                      stroke="#FFFFFF"
                      strokeOpacity="0.08"
                      strokeDasharray="3 6"
                    />
                    <line
                      x1="8"
                      x2="532"
                      y1="26"
                      y2="26"
                      stroke="#FFFFFF"
                      strokeOpacity="0.06"
                      strokeDasharray="3 6"
                    />
                    <motion.path
                      d={heroArea}
                      fill="url(#heroChartFill)"
                      initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ duration: 0.9, delay: 0.25, ease: easeEditorial }}
                    />
                    <motion.path
                      d={heroCurve}
                      fill="none"
                      stroke="#22C55E"
                      strokeOpacity="0.35"
                      strokeWidth="9"
                      strokeLinecap="round"
                      style={{ filter: 'blur(6px)' }}
                      initial={reducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 1.35, delay: 0.2, ease: easeEditorial }}
                    />
                    <motion.path
                      d={heroCurve}
                      fill="none"
                      stroke="#4ADE80"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      initial={reducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 1.35, delay: 0.2, ease: easeEditorial }}
                    />
                    {[
                      { x: 130, y: 84 },
                      { x: 256, y: 60 },
                      { x: 392, y: 42 },
                      { x: 528, y: 16 },
                    ].map((pt, idx) => (
                      <motion.circle
                        key={pt.x}
                        cx={pt.x}
                        cy={pt.y}
                        r={idx === 3 ? 5 : 3.5}
                        fill={idx === 3 ? '#4ADE80' : '#0B1C18'}
                        stroke="#4ADE80"
                        strokeWidth="2"
                        initial={reducedMotion ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{
                          duration: 0.35,
                          delay: 0.5 + idx * 0.16,
                          ease: easeEditorial,
                        }}
                      />
                    ))}
                  </svg>

                  <div className="mt-3 flex items-end gap-1.5 border-t border-white/[0.06] pt-3">
                    {heroBars.map((height, idx) => (
                      <motion.span
                        key={idx}
                        className="flex-1 origin-bottom rounded-t-sm bg-[#4ADE80]/30"
                        style={{ height: `${Math.round(height * 0.28)}px` }}
                        initial={reducedMotion ? { scaleY: 1 } : { scaleY: 0.35 }}
                        animate={
                          reducedMotion ? { scaleY: 1 } : { scaleY: [0.6, 1, 0.72, 1] }
                        }
                        transition={{
                          duration: 3.1,
                          delay: idx * 0.11,
                          repeat: Infinity,
                          repeatType: 'reverse',
                          ease: 'easeInOut',
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-1">
                  <div className="flex flex-col justify-between rounded-xl border border-white/[0.07] bg-white/[0.03] p-4">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#4ADE80]/25 bg-[#4ADE80]/10 text-[#4ADE80]">
                        <Brain size={16} />
                      </span>
                      <span className="h-1.5 w-14 rounded-full bg-white/15" />
                    </div>
                    <div className="mt-4 flex h-12 items-center justify-between gap-1">
                      {heroWave.map((height, idx) => (
                        <motion.span
                          key={idx}
                          className="w-1.5 rounded-full bg-[#4ADE80]"
                          style={{ height }}
                          animate={
                            reducedMotion
                              ? undefined
                              : {
                                  scaleY: [0.55, 1.08, 0.65, 0.95],
                                  opacity: [0.45, 0.95, 0.55, 0.85],
                                }
                          }
                          transition={{
                            duration: 2.2,
                            delay: idx * 0.09,
                            repeat: Infinity,
                            ease: 'easeInOut',
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-col justify-between rounded-xl border border-white/[0.07] bg-white/[0.03] p-4">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-emerald-200">
                        <ShieldCheck size={16} />
                      </span>
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.05] text-emerald-200/80">
                        <Activity size={15} />
                      </span>
                    </div>
                    <div className="mt-4 space-y-2.5">
                      {[0.86, 0.62, 0.36].map((ratio, idx) => (
                        <div key={idx} className="h-1.5 overflow-hidden rounded-full bg-white/10">
                          <motion.div
                            className={cn(
                              'h-full rounded-full',
                              idx === 2 ? 'bg-[var(--brand-red)]' : 'bg-[#4ADE80]',
                            )}
                            initial={
                              reducedMotion ? { width: `${ratio * 100}%` } : { width: '0%' }
                            }
                            animate={{ width: `${ratio * 100}%` }}
                            transition={{
                              duration: 1.05,
                              delay: 0.4 + idx * 0.14,
                              ease: easeEditorial,
                            }}
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </SlideIn>
      </div>
    </section>
  );
}

