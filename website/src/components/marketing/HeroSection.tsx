import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Activity, ArrowRight, Brain, ShieldCheck } from 'lucide-react';
import { btnPrimary, container } from './MarketingBits';
import { HOME_HERO_CONTENT } from '../../lib/homeSeoContent';
import { easeEditorial, SlideIn } from '../ui/Motion';
import { cn } from '../../lib/cn';

const heroCurve =
  'M 12 108 C 58 102, 82 78, 128 84 C 174 90, 206 54, 256 60 C 304 66, 338 36, 392 42 C 440 48, 476 20, 528 16';
const heroArea = `${heroCurve} L 528 128 L 12 128 Z`;

const heroBars = [34, 52, 42, 68, 56, 78, 62, 88, 72, 94, 82, 98];
const heroWave = [14, 28, 18, 36, 22, 40, 26, 16, 34, 22, 30, 18];

export default function HeroSection() {
  const reducedMotion = useReducedMotion();

  return (
    <section aria-labelledby="landing-title" className="relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <div className="floor-grid opacity-70" />
        <div className="absolute left-1/2 top-8 h-72 w-[36rem] -translate-x-1/2 rounded-full bg-[var(--brand-green)]/12 blur-[110px]" />
      </div>

      <div className={cn(container, 'relative pb-12 pt-12 sm:pb-20 sm:pt-16 lg:pt-20')}>
        <div className="mx-auto max-w-3xl text-center">
          <SlideIn delay={0} distance={18}>
            <h1
              id="landing-title"
              className="text-balance font-display text-3xl font-bold leading-[1.08] tracking-[-0.035em] text-primary sm:text-5xl lg:text-[56px]"
            >
              {HOME_HERO_CONTENT.heading}
            </h1>
          </SlideIn>

          <SlideIn delay={0.08} distance={16}>
            <p className="mx-auto mt-6 max-w-2xl text-pretty text-base leading-7 text-secondary sm:text-lg sm:leading-8">
              RiskRule is an <strong className="font-semibold text-primary">AI-powered trading journal</strong> and{' '}
              <strong className="font-semibold text-primary">trading risk management software in India</strong> designed
              to help traders analyse performance, monitor trading behaviour and enforce predefined trading rules. With
              intelligent trade-blocking controls and Lunar AI coaching, RiskRule helps you stay accountable to your
              trading plan. Track every trade, analyse your trading patterns, set personal risk limits and prevent
              further trading when your predefined rules are breached.
            </p>
          </SlideIn>

          <SlideIn delay={0.16} distance={14}>
            <div className="mt-8 flex justify-center">
              <Link to="/signup" className={cn(btnPrimary, 'group h-12 px-6 text-base')}>
                {HOME_HERO_CONTENT.cta}
                <ArrowRight
                  size={17}
                  aria-hidden="true"
                  className="transition-transform duration-200 group-hover:translate-x-0.5"
                />
              </Link>
            </div>
          </SlideIn>
        </div>

        {/* Visual motion showcase (purely decorative telemetry & rule-shield animation) */}
        <SlideIn delay={0.24} distance={22}>
          <div
            aria-hidden="true"
            className="mx-auto mt-10 grid max-w-5xl overflow-hidden rounded-2xl border border-primary/10 bg-surface shadow-raised sm:mt-12 lg:grid-cols-[1.55fr_1fr]"
          >
            <div className="relative flex flex-col justify-between p-5 sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[var(--brand-green)] animate-live-pulse" />
                  <span className="h-2 w-24 rounded-full bg-surface-2" />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="h-2 w-8 rounded-full bg-[var(--brand-green)]/25" />
                  <span className="h-2 w-8 rounded-full bg-surface-2" />
                </div>
              </div>

              <svg viewBox="0 0 540 136" className="mt-4 block h-28 w-full sm:h-36" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="heroChartFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#22C55E" stopOpacity="0.28" />
                    <stop offset="100%" stopColor="#22C55E" stopOpacity="0" />
                  </linearGradient>
                </defs>
                <line x1="8" x2="532" y1="98" y2="98" stroke="currentColor" className="text-danger/35" strokeDasharray="4 4" />
                <line x1="8" x2="532" y1="60" y2="60" stroke="currentColor" className="text-primary/10" strokeDasharray="3 5" />
                <motion.path
                  d={heroArea}
                  fill="url(#heroChartFill)"
                  initial={reducedMotion ? { opacity: 1 } : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.9, delay: 0.35, ease: easeEditorial }}
                />
                <motion.path
                  d={heroCurve}
                  fill="none"
                  stroke="#22C55E"
                  strokeOpacity="0.3"
                  strokeWidth="8"
                  strokeLinecap="round"
                  style={{ filter: 'blur(6px)' }}
                  initial={reducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 1.4, delay: 0.25, ease: easeEditorial }}
                />
                <motion.path
                  d={heroCurve}
                  fill="none"
                  stroke="#16A34A"
                  strokeWidth="2.75"
                  strokeLinecap="round"
                  initial={reducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 1.4, delay: 0.25, ease: easeEditorial }}
                />
                {[
                  { x: 128, y: 84 },
                  { x: 256, y: 60 },
                  { x: 392, y: 42 },
                  { x: 528, y: 16 },
                ].map((pt, idx) => (
                  <motion.circle
                    key={pt.x}
                    cx={pt.x}
                    cy={pt.y}
                    r={idx === 3 ? 5 : 3.5}
                    fill={idx === 3 ? '#22C55E' : '#FFFFFF'}
                    stroke="#16A34A"
                    strokeWidth="2"
                    initial={reducedMotion ? { scale: 1, opacity: 1 } : { scale: 0, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.35, delay: 0.55 + idx * 0.18, ease: easeEditorial }}
                  />
                ))}
              </svg>

              <div className="mt-4 flex items-end gap-1.5 border-t border-primary/10 pt-4">
                {heroBars.map((height, idx) => (
                  <motion.span
                    key={idx}
                    className="flex-1 origin-bottom rounded-t-sm bg-[var(--brand-green)]/25"
                    style={{ height: `${Math.round(height * 0.36)}px` }}
                    initial={reducedMotion ? { scaleY: 1 } : { scaleY: 0.3 }}
                    animate={
                      reducedMotion
                        ? { scaleY: 1 }
                        : { scaleY: [0.65, 1, 0.72, 1] }
                    }
                    transition={{
                      duration: 3.2,
                      delay: idx * 0.12,
                      repeat: Infinity,
                      repeatType: 'reverse',
                      ease: 'easeInOut',
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="relative flex flex-col justify-between gap-5 bg-[#122b24] p-5 text-white sm:p-7">
              <div className="flex items-center justify-between">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-[#4ADE80]">
                  <ShieldCheck size={18} />
                </span>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-emerald-200">
                  <Brain size={18} />
                </span>
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-emerald-200">
                  <Activity size={18} />
                </span>
              </div>

              <div className="flex h-12 items-center justify-between gap-1 rounded-xl border border-white/10 bg-white/[0.04] px-4">
                {heroWave.map((height, idx) => (
                  <motion.span
                    key={idx}
                    className="w-1.5 rounded-full bg-[#4ADE80]"
                    style={{ height }}
                    animate={
                      reducedMotion
                        ? undefined
                        : {
                            scaleY: [0.55, 1.1, 0.65, 0.95],
                            opacity: [0.45, 0.95, 0.55, 0.85],
                          }
                    }
                    transition={{
                      duration: 2.2,
                      delay: idx * 0.1,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                  />
                ))}
              </div>

              <div className="space-y-2.5">
                {[0.88, 0.64, 0.42].map((ratio, idx) => (
                  <div key={idx} className="h-2 overflow-hidden rounded-full bg-white/10">
                    <motion.div
                      className={cn(
                        'h-full rounded-full',
                        idx === 2 ? 'bg-[var(--brand-red)]' : 'bg-[#4ADE80]',
                      )}
                      initial={reducedMotion ? { width: `${ratio * 100}%` } : { width: '0%' }}
                      animate={{ width: `${ratio * 100}%` }}
                      transition={{ duration: 1.1, delay: 0.45 + idx * 0.15, ease: easeEditorial }}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </SlideIn>
      </div>
    </section>
  );
}
