import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  Brain,
  Calculator,
  CalendarClock,
  Check,
  Compass,
  HelpCircle,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Unplug,
} from 'lucide-react';
import {
  btnPrimary,
  btnSecondary,
  card,
  container,
  h2Class,
  IconTile,
  leadClass,
} from './MarketingBits';
import CylinderCarousel from './CylinderCarousel';
import {
  easeEditorial,
  HoverLift,
  Reveal,
  StaggerContainer,
  StaggerItem,
} from '../ui/Motion';
import { cn } from '../../lib/cn';
import {
  HOME_ANALYTICS_CONTENT,
  HOME_CALCULATORS_CONTENT,
  HOME_DISCIPLINE_CHECK_CONTENT,
  HOME_DISCIPLINE_CONTENT,
  HOME_HOW_IT_WORKS_CONTENT,
  HOME_INTEGRATIONS_CONTENT,
  HOME_LUNAR_AI_CONTENT,
  HOME_MARKET_EVENTS_CONTENT,
  HOME_PRICING_CONTENT,
  HOME_TRADE_BLOCKING_CONTENT,
  HOME_WORKSPACE_CONTENT,
  type SeoLabeledItem,
} from '../../lib/homeSeoContent';

const workspaceIcons = [
  RefreshCw,
  BookOpen,
  Brain,
  ShieldCheck,
  BarChart3,
  Compass,
] as const;

const calculatorIcons: readonly React.ElementType[] = [
  Calculator,
  Activity,
  BarChart3,
  Compass,
];

const analyticsMiniBars = [28, 44, 34, 62, 48, 76, 58, 86, 68, 92];
const aiWaveBars = [12, 24, 16, 32, 20, 36, 24, 14, 30, 22, 28, 16, 26, 18];
const expectancyBars = [-0.7, 1.1, 1.7, 0.5, 1.3, -0.4, 1.0];

function WorkspaceVisual({ index }: { index: number }) {
  const reducedMotion = useReducedMotion();

  switch (index) {
    case 0:
      return (
        <div aria-hidden="true" className="rounded-xl border border-primary/10 bg-surface-1/60 p-5">
          <div className="flex items-center justify-between gap-3">
            {[0, 1, 2].map((node) => (
              <div key={node} className="flex items-center gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/10 bg-surface shadow-xs">
                  <span
                    className={cn(
                      'h-2.5 w-2.5 rounded-full',
                      node === 2 ? 'bg-[var(--brand-green)] animate-live-pulse' : 'bg-accent/60',
                    )}
                  />
                </span>
                {node < 2 && (
                  <div className="relative h-1 w-8 overflow-hidden rounded-full bg-surface-2 sm:w-12">
                    <motion.span
                      className="absolute inset-y-0 left-0 w-1/2 rounded-full bg-[var(--brand-green)]"
                      animate={reducedMotion ? undefined : { x: ['-100%', '200%'] }}
                      transition={{ duration: 1.8, delay: node * 0.35, repeat: Infinity, ease: 'easeInOut' }}
                    />
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="mt-5 space-y-2.5 border-t border-primary/10 pt-4">
            {[0.82, 0.64].map((w, i) => (
              <div key={i} className="h-2 overflow-hidden rounded-full bg-surface-2">
                <div className="h-full rounded-full bg-[var(--brand-green)]/70" style={{ width: `${w * 100}%` }} />
              </div>
            ))}
          </div>
        </div>
      );
    case 1:
      return (
        <div aria-hidden="true" className="rounded-xl border border-primary/10 bg-surface-1/60 p-5">
          <div className="space-y-3">
            {[0.9, 0.72, 0.84].map((w, idx) => (
              <div key={idx} className="flex items-center gap-3 rounded-lg border border-primary/10 bg-surface p-2.5">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--brand-green)]" />
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
                  <motion.div
                    className="h-full rounded-full bg-primary/30"
                    initial={reducedMotion ? { width: `${w * 100}%` } : { width: '35%' }}
                    whileInView={{ width: `${w * 100}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.7, delay: idx * 0.12, ease: easeEditorial }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    case 2:
      return (
        <div aria-hidden="true" className="rounded-xl border border-white/10 bg-white/[0.04] p-5">
          <div className="flex h-12 items-center gap-1.5">
            {aiWaveBars.map((height, idx) => (
              <motion.span
                key={idx}
                className="w-1.5 flex-1 rounded-full bg-[var(--brand-green)]"
                style={{ height }}
                animate={
                  reducedMotion
                    ? undefined
                    : { scaleY: [0.55, 1.1, 0.65, 0.95], opacity: [0.4, 0.95, 0.5, 0.85] }
                }
                transition={{ duration: 2, delay: idx * 0.08, repeat: Infinity, ease: 'easeInOut' }}
              />
            ))}
          </div>
          <div className="mt-4 space-y-2 border-t ink-line pt-4">
            <div className="h-2 w-4/5 rounded-full bg-white/20" />
            <div className="h-2 w-3/5 rounded-full bg-white/10" />
          </div>
        </div>
      );
    case 3:
      return (
        <div aria-hidden="true" className="rounded-xl border border-primary/10 bg-surface-1/60 p-5">
          <div className="relative h-3 overflow-hidden rounded-full bg-surface-2">
            <motion.div
              className="h-full rounded-full bg-[var(--brand-red)]"
              initial={reducedMotion ? { width: '78%' } : { width: '25%' }}
              whileInView={{ width: '78%' }}
              viewport={{ once: true }}
              transition={{ duration: 0.9, ease: easeEditorial }}
            />
            <span className="absolute inset-y-0 right-[18%] w-0.5 bg-primary" />
          </div>
          <div className="mt-5 grid grid-cols-3 gap-2">
            {[0, 1, 2].map((step) => (
              <div
                key={step}
                className={cn(
                  'flex h-10 items-center justify-center rounded-lg border',
                  step === 2 ? 'border-danger/40 bg-danger/10 text-danger' : 'border-primary/10 bg-surface text-accent',
                )}
              >
                {step === 2 ? <ShieldAlert size={16} /> : <ShieldCheck size={16} />}
              </div>
            ))}
          </div>
        </div>
      );
    case 4:
      return (
        <div aria-hidden="true" className="rounded-xl border border-primary/10 bg-surface-1/60 p-5">
          <div className="relative flex h-24 items-center gap-2">
            <div className="absolute inset-x-0 top-1/2 h-px bg-primary/15" />
            {expectancyBars.map((val, idx) => (
              <div key={idx} className="relative flex h-full flex-1 items-center justify-center">
                <motion.span
                  className={cn(
                    'absolute w-full rounded-[3px]',
                    val >= 0 ? 'origin-bottom bg-[var(--brand-green)]' : 'origin-top bg-[var(--brand-red)]',
                  )}
                  style={val >= 0 ? { bottom: '50%', height: `${val * 24}%` } : { top: '50%', height: `${-val * 24}%` }}
                  initial={reducedMotion ? { scaleY: 1 } : { scaleY: 0 }}
                  whileInView={{ scaleY: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.55, delay: idx * 0.07, ease: easeEditorial }}
                />
              </div>
            ))}
          </div>
        </div>
      );
    default:
      return (
        <div aria-hidden="true" className="rounded-xl border border-primary/10 bg-surface-1/60 p-5">
          <svg viewBox="0 0 280 86" className="h-20 w-full">
            <motion.path
              d="M 8 68 Q 62 66, 98 48 T 186 30 T 272 14"
              fill="none"
              stroke="#16A34A"
              strokeWidth="3"
              strokeLinecap="round"
              initial={reducedMotion ? { pathLength: 1 } : { pathLength: 0 }}
              whileInView={{ pathLength: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 1, ease: easeEditorial }}
            />
            {[
              [8, 68],
              [98, 48],
              [186, 30],
              [272, 14],
            ].map(([cx, cy]) => (
              <circle key={cx} cx={cx} cy={cy} r="4" fill="#22C55E" stroke="#FFFFFF" strokeWidth="1.5" />
            ))}
          </svg>
        </div>
      );
  }
}

function ChecklistItems({ items }: { items: readonly string[] }) {
  return (
    <StaggerContainer className="mt-4 flex flex-col gap-3" staggerChildren={0.05}>
      {items.map((item) => (
        <StaggerItem key={item}>
          <div className="flex items-start gap-3 text-[15px] leading-6 text-secondary">
            <Check size={17} strokeWidth={2.5} className="mt-[3px] shrink-0 text-accent" aria-hidden="true" />
            <span>{item}</span>
          </div>
        </StaggerItem>
      ))}
    </StaggerContainer>
  );
}

function LabeledItemCards({
  items,
  icons,
  tone = 'green',
  columnsClass = 'sm:grid-cols-2 lg:grid-cols-3',
}: {
  items: readonly SeoLabeledItem[];
  icons?: readonly React.ElementType[];
  tone?: 'green' | 'red' | 'ink';
  columnsClass?: string;
}) {
  return (
    <StaggerContainer className={cn('grid gap-5', columnsClass)} staggerChildren={0.06}>
      {items.map((item, idx) => {
        const Icon = icons?.[idx];
        return (
          <StaggerItem key={item.label} className="h-full">
            <HoverLift className={cn(card, 'hover-lift flex h-full flex-col gap-3 p-6')}>
              {Icon && <IconTile icon={Icon} tone={tone} />}
              <div>
                <h3 className="font-display text-[18px] font-semibold tracking-tight text-primary">
                  {item.label.replace(/:$/, '')}
                </h3>
                <p className="mt-2 text-[15px] leading-6 text-secondary">{item.description}</p>
              </div>
            </HoverLift>
          </StaggerItem>
        );
      })}
    </StaggerContainer>
  );
}

export function HomeWorkspaceSection() {
  const header = (
    <header className="mx-auto mb-6 max-w-3xl text-center sm:mb-7">
      <Reveal>
        <h2 className={cn(h2Class, 'text-balance')}>{HOME_WORKSPACE_CONTENT.heading}</h2>
        <p className={cn(leadClass, 'mt-3 text-pretty')}>{HOME_WORKSPACE_CONTENT.body}</p>
        <p className="mt-4 font-display text-base font-semibold text-primary">
          {HOME_WORKSPACE_CONTENT.listHeading}
        </p>
      </Reveal>
    </header>
  );

  const slides = HOME_WORKSPACE_CONTENT.features.map((feature, index) => {
    const dark = index === 2;
    const Icon = workspaceIcons[index];
    const cleanTitle = feature.label.replace(/:$/, '');
    return {
      label: cleanTitle,
      icon: Icon,
      content: (
        <article
          className={cn(
            dark ? 'ink border-white/10 shadow-card' : card,
            'grid h-full min-h-[220px] min-w-0 gap-6 rounded-2xl border p-6 sm:min-h-[248px] sm:grid-cols-2 sm:items-center sm:p-9 lg:gap-12',
          )}
        >
          <div>
            <IconTile icon={Icon} tone={dark ? 'ink' : index === 3 ? 'red' : 'green'} />
            <h3
              className={cn(
                'mt-4 text-balance font-display text-2xl font-semibold tracking-tight',
                dark ? 'text-white' : 'text-primary',
              )}
            >
              {cleanTitle}
            </h3>
            <p className={cn('mt-3 max-w-md text-pretty text-[15px] leading-6', dark ? 'text-slate-300' : 'text-secondary')}>
              {feature.description}
            </p>
          </div>
          <WorkspaceVisual index={index} />
        </article>
      ),
    };
  });

  return (
    <section className="border-y border-primary/10 bg-surface py-14 sm:py-20">
      <div className="mx-auto w-full max-w-[1040px] px-5 sm:px-8">
        <CylinderCarousel
          label="Workspace features"
          header={header}
          slides={[slides[0], slides[1], slides[2], ...slides.slice(3)]}
        />
      </div>
    </section>
  );
}

export function HomeHowItWorksSection() {
  const reducedMotion = useReducedMotion();

  return (
    <section id="how-it-works" className="scroll-mt-20 py-16 sm:py-24">
      <div className={container}>
        <Reveal>
          <header className="mx-auto mb-12 max-w-2xl text-center">
            <h2 className={cn(h2Class, 'text-balance')}>{HOME_HOW_IT_WORKS_CONTENT.heading}</h2>
            <p className={cn(leadClass, 'mt-4 text-pretty')}>{HOME_HOW_IT_WORKS_CONTENT.lead}</p>
          </header>
        </Reveal>

        <StaggerContainer className="grid gap-5 md:grid-cols-2 lg:grid-cols-6" staggerChildren={0.07}>
          {HOME_HOW_IT_WORKS_CONTENT.steps.map((step, index) => (
            <StaggerItem
              key={step.title}
              className={cn('h-full', index < 3 ? 'lg:col-span-2' : 'lg:col-span-3')}
            >
              <HoverLift className={cn(card, 'hover-lift group relative flex h-full flex-col gap-4 overflow-hidden p-6')}>
                <motion.span
                  aria-hidden="true"
                  className="absolute inset-x-0 top-0 h-0.5 origin-left bg-[var(--brand-green)]/70"
                  initial={reducedMotion ? { scaleX: 1 } : { scaleX: 0 }}
                  whileInView={{ scaleX: 1 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.6, delay: index * 0.08, ease: easeEditorial }}
                />
                <span
                  aria-hidden="true"
                  className="flex size-9 items-center justify-center rounded-full bg-primary font-mono-stat text-sm font-medium text-inverse transition-transform duration-200 group-hover:scale-105"
                >
                  {index + 1}
                </span>
                <div>
                  <h3 className="text-balance font-display text-xl font-semibold tracking-tight text-primary">
                    {step.title}
                  </h3>
                  <p className="mt-2 text-pretty text-[15px] leading-6 text-secondary">{step.body}</p>
                </div>
              </HoverLift>
            </StaggerItem>
          ))}
        </StaggerContainer>
      </div>
    </section>
  );
}

export function HomeIntegrationsSection() {
  return (
    <section id="integrations" className="scroll-mt-20 border-y border-primary/10 bg-surface py-16 sm:py-24">
      <div className={cn(container, 'grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12')}>
        <Reveal direction="right">
          <div>
            <div className="inline-flex items-center gap-3">
              <IconTile icon={Unplug} />
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--brand-green)] animate-live-pulse" aria-hidden="true" />
            </div>
            <h2 className={cn(h2Class, 'mt-5 text-balance')}>{HOME_INTEGRATIONS_CONTENT.heading}</h2>
            <div className="mt-4 space-y-4">
              {HOME_INTEGRATIONS_CONTENT.paragraphs.map((paragraph) => (
                <p key={paragraph} className={cn(leadClass, 'text-pretty')}>
                  {paragraph}
                </p>
              ))}
            </div>
            <div className="mt-7">
              <Link to="/features#journal" className={cn(btnPrimary, 'group')}>
                {HOME_INTEGRATIONS_CONTENT.cta}
                <ArrowRight size={16} aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </Reveal>

        <Reveal direction="left" delay={0.08}>
          <div className={cn(card, 'hover-lift bg-surface-1/50 p-6 sm:p-8')}>
            <h3 className="font-display text-xl font-semibold tracking-tight text-primary">
              {HOME_INTEGRATIONS_CONTENT.listHeading}
            </h3>
            <ChecklistItems items={HOME_INTEGRATIONS_CONTENT.capabilities} />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function HomeAnalyticsSection() {
  const reducedMotion = useReducedMotion();

  return (
    <section className="py-16 sm:py-24">
      <div className={cn(container, 'grid items-start gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12')}>
        <Reveal direction="right">
          <div>
            <IconTile icon={BarChart3} />
            <h2 className={cn(h2Class, 'mt-5 text-balance')}>{HOME_ANALYTICS_CONTENT.heading}</h2>
            <div className="mt-4 space-y-4">
              {HOME_ANALYTICS_CONTENT.paragraphs.map((paragraph) => (
                <p key={paragraph} className={cn(leadClass, 'text-pretty')}>
                  {paragraph}
                </p>
              ))}
            </div>
            <p className="mt-5 text-[15px] leading-6 text-secondary">{HOME_ANALYTICS_CONTENT.closing}</p>
          </div>
        </Reveal>

        <Reveal direction="left" delay={0.08}>
          <div className={cn(card, 'hover-lift p-6 sm:p-8')}>
            <div className="flex items-end justify-between gap-4 border-b border-primary/10 pb-4">
              <h3 className="font-display text-xl font-semibold tracking-tight text-primary">
                {HOME_ANALYTICS_CONTENT.listHeading}
              </h3>
                  <div aria-hidden="true" className="hidden h-7 items-end gap-1 sm:flex">
                {analyticsMiniBars.map((h, i) => (
                  <motion.span
                    key={i}
                    className="w-1 origin-bottom rounded-t-sm bg-[var(--brand-green)]/50"
                    style={{ height: `${Math.round(h * 0.28)}px` }}
                    initial={reducedMotion ? { scaleY: 1 } : { scaleY: 0.2 }}
                    whileInView={{ scaleY: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.5, delay: i * 0.04, ease: easeEditorial }}
                  />
                ))}
              </div>
            </div>
            <StaggerContainer className="mt-5 grid gap-3 sm:grid-cols-2" staggerChildren={0.04}>
              {HOME_ANALYTICS_CONTENT.metrics.map((metric) => (
                <StaggerItem key={metric}>
                  <div className="hover-lift flex h-full items-start gap-2.5 rounded-xl border border-primary/10 bg-surface-1/50 p-3.5 text-[14.5px] font-medium leading-5 text-primary">
                    <Check size={16} strokeWidth={2.5} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                    <span>{metric}</span>
                  </div>
                </StaggerItem>
              ))}
            </StaggerContainer>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function HomeTradeBlockingSection() {
  const reducedMotion = useReducedMotion();
  const [activeStep, setActiveStep] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (reducedMotion || paused) return;
    const timer = window.setInterval(() => {
      setActiveStep((prev) => (prev + 1) % HOME_TRADE_BLOCKING_CONTENT.steps.length);
    }, 2600);
    return () => window.clearInterval(timer);
  }, [reducedMotion, paused]);

  return (
    <section className="border-y border-primary/10 bg-surface py-16 sm:py-24">
      <div className={container}>
        <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-12">
          <Reveal direction="right">
            <div>
              <IconTile icon={ShieldAlert} tone="red" />
              <h2 className={cn(h2Class, 'mt-5 text-balance')}>{HOME_TRADE_BLOCKING_CONTENT.heading}</h2>
              <div className="mt-4 space-y-4">
                {HOME_TRADE_BLOCKING_CONTENT.paragraphs.map((paragraph) => (
                  <p key={paragraph} className={cn(leadClass, 'text-pretty')}>
                    {paragraph}
                  </p>
                ))}
              </div>
            </div>
          </Reveal>

          <Reveal direction="left" delay={0.08}>
            <div className={cn(card, 'p-6 sm:p-8')}>
              <h3 className="font-display text-2xl font-semibold tracking-tight text-primary">
                {HOME_TRADE_BLOCKING_CONTENT.subheading}
              </h3>
              <p className="mt-3 text-[15px] font-semibold text-primary">
                {HOME_TRADE_BLOCKING_CONTENT.exampleIntro}
              </p>
              <ol className="mt-5 space-y-3">
                {HOME_TRADE_BLOCKING_CONTENT.steps.map((step, index) => {
                  const active = activeStep === index;
                  const lockout = index === 3;
                  const warning = index === 1;
                  return (
                    <li key={step.label}>
                      <button
                        type="button"
                        onClick={() => {
                          setPaused(true);
                          setActiveStep(index);
                        }}
                        aria-current={active ? 'step' : undefined}
                        className={cn(
                          'flex w-full items-start gap-3.5 rounded-xl border p-4 text-left transition-all duration-300 outline-none focus-visible:ring-2 focus-visible:ring-accent',
                          active && lockout
                            ? 'border-danger/50 bg-danger/[0.06] shadow-xs'
                            : active && warning
                              ? 'border-warning/50 bg-warning/[0.06] shadow-xs'
                              : active
                                ? 'border-accent/40 bg-accent/[0.05] shadow-xs'
                                : 'border-primary/10 bg-surface-1/40 hover:border-primary/20',
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className={cn(
                            'flex size-7 shrink-0 items-center justify-center rounded-full font-mono-stat text-xs font-medium transition-colors duration-300',
                            active && lockout
                              ? 'bg-[var(--brand-red)] text-white'
                              : active
                                ? 'bg-[var(--brand-green)] text-slate-900'
                                : 'bg-primary text-inverse',
                          )}
                        >
                          {lockout && active ? <Lock size={13} /> : index + 1}
                        </span>
                        <p className="text-[14.5px] leading-6 text-secondary">
                          <strong className="font-semibold text-primary">{step.label}</strong> {step.description}
                        </p>
                      </button>
                    </li>
                  );
                })}
              </ol>
              <div className="mt-5 space-y-3 border-t border-primary/10 pt-5 text-[15px] leading-6 text-secondary">
                {HOME_TRADE_BLOCKING_CONTENT.afterStepParagraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </div>
          </Reveal>
        </div>

        <Reveal delay={0.1}>
          <div className="mt-10 rounded-2xl border border-primary/10 bg-surface-1/50 p-6 sm:p-8">
            <h3 className="font-display text-xl font-semibold tracking-tight text-primary">
              {HOME_TRADE_BLOCKING_CONTENT.benefitsHeading}
            </h3>
            <StaggerContainer className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" staggerChildren={0.05}>
              {HOME_TRADE_BLOCKING_CONTENT.benefits.map((benefit) => (
                <StaggerItem key={benefit}>
                  <div className="hover-lift flex items-center gap-3 rounded-xl border border-primary/10 bg-surface px-4 py-3 text-[15px] font-medium text-primary">
                    <Check size={17} strokeWidth={2.5} className="shrink-0 text-accent" aria-hidden="true" />
                    <span>{benefit}</span>
                  </div>
                </StaggerItem>
              ))}
            </StaggerContainer>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function HomeDisciplineSection() {
  return (
    <section className="py-16 sm:py-24">
      <div className={cn(container, 'grid items-start gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12')}>
        <Reveal direction="right">
          <div>
            <IconTile icon={Compass} />
            <h2 className={cn(h2Class, 'mt-5 text-balance')}>{HOME_DISCIPLINE_CONTENT.heading}</h2>
            <div className="mt-4 space-y-4">
              {HOME_DISCIPLINE_CONTENT.paragraphs.map((paragraph) => (
                <p key={paragraph} className={cn(leadClass, 'text-pretty')}>
                  {paragraph}
                </p>
              ))}
            </div>
            <p className="mt-5 text-[15px] leading-6 text-secondary">{HOME_DISCIPLINE_CONTENT.closing}</p>
          </div>
        </Reveal>

        <Reveal direction="left" delay={0.08}>
          <div className={cn(card, 'hover-lift p-6 sm:p-8')}>
            <h3 className="font-display text-xl font-semibold tracking-tight text-primary">
              {HOME_DISCIPLINE_CONTENT.listHeading}
            </h3>
            <ChecklistItems items={HOME_DISCIPLINE_CONTENT.patterns} />
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function HomeLunarAiSection() {
  const reducedMotion = useReducedMotion();

  return (
    <section id="ai-coach" className="ink relative scroll-mt-20 overflow-hidden py-16 sm:py-24" aria-label="Lunar AI">
      <motion.div
        className="pointer-events-none absolute -left-32 top-10 h-80 w-80 rounded-full bg-[var(--brand-green)]/12 blur-[110px]"
        aria-hidden="true"
        animate={reducedMotion ? undefined : { x: [0, 24, 0], y: [0, -14, 0] }}
        transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="pointer-events-none absolute -right-24 bottom-8 h-72 w-72 rounded-full bg-emerald-400/10 blur-[110px]"
        aria-hidden="true"
        animate={reducedMotion ? undefined : { x: [0, -20, 0], y: [0, 14, 0] }}
        transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }}
      />

      <div className={cn(container, 'relative')}>
        <Reveal>
          <header className="mx-auto max-w-3xl text-center">
            <div aria-hidden="true" className="mx-auto mb-6 flex h-10 w-fit items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-4">
              {aiWaveBars.slice(0, 10).map((height, idx) => (
                <motion.span
                  key={idx}
                  className="w-1 rounded-full bg-[#4ADE80]"
                  style={{ height: Math.round(height * 0.65) }}
                  animate={reducedMotion ? undefined : { scaleY: [0.45, 1.15, 0.55] }}
                  transition={{ duration: 1.8, delay: idx * 0.09, repeat: Infinity, ease: 'easeInOut' }}
                />
              ))}
            </div>
            <h2 className="text-balance font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {HOME_LUNAR_AI_CONTENT.heading}
            </h2>
            <div className="mt-4 space-y-3 text-pretty text-base leading-7 text-slate-300 sm:text-lg">
              {HOME_LUNAR_AI_CONTENT.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </header>
        </Reveal>

        <p className="mt-12 text-center font-display text-lg font-semibold text-white">
          {HOME_LUNAR_AI_CONTENT.listHeading}
        </p>
        <StaggerContainer className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3" staggerChildren={0.06}>
          {HOME_LUNAR_AI_CONTENT.capabilities.map((item) => (
            <StaggerItem key={item.label} className="h-full">
              <HoverLift className="h-full rounded-2xl border border-white/10 bg-white/[0.04] p-6 transition-colors duration-200 hover:border-white/25 hover:bg-white/[0.07]">
                <div className="flex items-center gap-2.5">
                  <span
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--brand-green)]/15 text-[#4ADE80]"
                    aria-hidden="true"
                  >
                    <Check size={14} strokeWidth={3} />
                  </span>
                  <h3 className="font-display text-lg font-semibold text-white">
                    {item.label.replace(/:$/, '')}
                  </h3>
                </div>
                <p className="mt-3 text-[15px] leading-6 text-slate-300">{item.description}</p>
              </HoverLift>
            </StaggerItem>
          ))}
        </StaggerContainer>

        <Reveal delay={0.1}>
          <p className="mx-auto mt-10 max-w-2xl text-center text-pretty text-base leading-7 text-slate-300">
            {HOME_LUNAR_AI_CONTENT.closing}
          </p>
        </Reveal>
      </div>
    </section>
  );
}

export function HomeMarketEventsSection() {
  return (
    <section className="border-b border-primary/10 bg-surface py-16 sm:py-24">
      <div className={container}>
        <Reveal>
          <div className={cn(card, 'hover-lift mx-auto max-w-4xl bg-surface-1/40 p-7 sm:p-10')}>
            <div className="inline-flex items-center gap-3">
              <IconTile icon={CalendarClock} />
              <span className="h-2.5 w-2.5 rounded-full bg-[var(--brand-green)] animate-live-pulse" aria-hidden="true" />
            </div>
            <h2 className={cn(h2Class, 'mt-5 text-balance')}>{HOME_MARKET_EVENTS_CONTENT.heading}</h2>
            <div className="mt-4 space-y-4">
              {HOME_MARKET_EVENTS_CONTENT.paragraphs.map((paragraph) => (
                <p key={paragraph} className={cn(leadClass, 'text-pretty')}>
                  {paragraph}
                </p>
              ))}
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function HomeCalculatorsIntroSection() {
  return (
    <section className="pt-16 pb-0 sm:pt-24">
      <div className={container}>
        <Reveal>
          <header className="mx-auto max-w-3xl text-center">
            <h2 className={cn(h2Class, 'text-balance')}>{HOME_CALCULATORS_CONTENT.heading}</h2>
            <p className={cn(leadClass, 'mt-4 text-pretty')}>{HOME_CALCULATORS_CONTENT.intro}</p>
          </header>
        </Reveal>

        <p className="mt-12 text-center font-display text-lg font-semibold text-primary">
          {HOME_CALCULATORS_CONTENT.listHeading}
        </p>
        <div className="mt-6">
          <LabeledItemCards
            items={HOME_CALCULATORS_CONTENT.tools}
            icons={calculatorIcons}
            columnsClass="sm:grid-cols-2 lg:grid-cols-4"
          />
        </div>

        <Reveal delay={0.08}>
          <div className="mt-8 text-center">
            <a href="#calculator" className={cn(btnPrimary, 'group')}>
              {HOME_CALCULATORS_CONTENT.cta}
              <ArrowRight size={16} aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-0.5" />
            </a>
            <p className="mx-auto mt-4 max-w-2xl text-[15px] leading-6 text-secondary">
              {HOME_CALCULATORS_CONTENT.closing}
            </p>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function HomeDisciplineCheckSection() {
  return (
    <section className="border-y border-primary/10 bg-surface py-16 sm:py-24">
      <div className={container}>
        <Reveal>
          <header className="mx-auto max-w-3xl text-center">
            <h2 className={cn(h2Class, 'text-balance')}>{HOME_DISCIPLINE_CHECK_CONTENT.heading}</h2>
            <p className={cn(leadClass, 'mt-4 text-pretty')}>{HOME_DISCIPLINE_CHECK_CONTENT.intro}</p>
          </header>
        </Reveal>

        <div className={cn(card, 'mx-auto mt-10 max-w-4xl bg-surface-1/40 p-6 sm:p-8')}>
          <h3 className="flex items-center gap-2 font-display text-xl font-semibold tracking-tight text-primary">
            <HelpCircle size={20} className="shrink-0 text-accent" aria-hidden="true" />
            {HOME_DISCIPLINE_CHECK_CONTENT.listHeading}
          </h3>
          <StaggerContainer className="mt-5 grid gap-3 sm:grid-cols-2" staggerChildren={0.05}>
            {HOME_DISCIPLINE_CHECK_CONTENT.questions.map((question) => (
              <StaggerItem key={question}>
                <HoverLift className="hover-lift flex h-full items-start gap-3 rounded-xl border border-primary/10 bg-surface p-4 text-[15px] leading-6 text-primary">
                  <Check size={17} strokeWidth={2.5} className="mt-1 shrink-0 text-accent" aria-hidden="true" />
                  <span>{question}</span>
                </HoverLift>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>

        <Reveal delay={0.08}>
          <div className="mx-auto mt-8 max-w-3xl space-y-4 text-center">
            {HOME_DISCIPLINE_CHECK_CONTENT.paragraphs.map((paragraph) => (
              <p key={paragraph} className={cn(leadClass, 'text-pretty')}>
                {paragraph}
              </p>
            ))}
            <div className="pt-4">
              <Link to="/signup" className={cn(btnPrimary, 'group')}>
                {HOME_DISCIPLINE_CHECK_CONTENT.cta}
                <ArrowRight size={16} aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

export function HomePricingSection() {
  return (
    <section id="pricing" className="scroll-mt-20 py-16 sm:py-24">
      <div className={container}>
        <Reveal>
          <header className="mx-auto mb-12 max-w-2xl text-center">
            <h2 className={cn(h2Class, 'text-balance')}>{HOME_PRICING_CONTENT.heading}</h2>
            <p className={cn(leadClass, 'mt-4 text-pretty')}>{HOME_PRICING_CONTENT.lead}</p>
          </header>
        </Reveal>

        <StaggerContainer className="mx-auto grid max-w-lg gap-5 lg:max-w-none lg:grid-cols-3" staggerChildren={0.08}>
          {HOME_PRICING_CONTENT.plans.map((plan) => {
            const dark = Boolean(plan.featured);
            return (
              <StaggerItem key={plan.heading} className="h-full">
                <HoverLift
                  className={cn(
                    'relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border p-6 shadow-card lg:p-8',
                    dark ? 'ink border-white/10' : 'hover-lift border-primary/10 bg-surface',
                  )}
                >
                  {dark && (
                    <div
                      className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[var(--brand-green)]/15 blur-3xl"
                      aria-hidden="true"
                    />
                  )}
                  <h3
                    className={cn(
                      'relative font-display text-2xl font-semibold tracking-tight',
                      dark ? 'text-white' : 'text-primary',
                    )}
                  >
                    {plan.heading}
                  </h3>
                  <p className={cn('relative mt-3 text-pretty text-base', dark ? 'text-slate-300' : 'text-secondary')}>
                    {plan.description}
                  </p>
                  {plan.billingNote && (
                    <p
                      className={cn(
                        'relative mt-4 border-b pb-4 font-mono-stat text-sm font-medium',
                        dark ? 'ink-line text-slate-200' : 'border-primary/10 text-primary',
                      )}
                    >
                      {plan.billingNote}
                    </p>
                  )}

                  <ul
                    className={cn(
                      'relative flex flex-col gap-3',
                      plan.billingNote ? 'mt-5' : 'mt-6 border-t border-primary/10 pt-5',
                    )}
                  >
                    {plan.features.map((feat) => (
                      <li
                        key={feat}
                        className={cn(
                          'flex items-start gap-3 text-[15px] leading-6',
                          dark ? 'text-slate-200' : 'text-secondary',
                        )}
                      >
                        <Check
                          size={17}
                          strokeWidth={2.5}
                          className={cn('mt-[3px] shrink-0', dark ? 'text-[var(--brand-green)]' : 'text-accent')}
                          aria-hidden="true"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </HoverLift>
              </StaggerItem>
            );
          })}
        </StaggerContainer>

        <Reveal delay={0.1}>
          <p className="mx-auto mt-8 max-w-2xl text-center text-sm italic text-secondary">
            {HOME_PRICING_CONTENT.note}
          </p>

          <div className="mt-6 text-center">
            <Link to="/pricing" className={cn(btnSecondary, 'group')}>
              {HOME_PRICING_CONTENT.cta}
              <ArrowRight size={16} aria-hidden="true" className="transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
