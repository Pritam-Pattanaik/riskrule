import React from 'react';
import { Link } from 'react-router-dom';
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

const workspaceIcons: readonly React.ElementType[] = [
  RefreshCw,
  BookOpen,
  Brain,
  ShieldCheck,
  BarChart3,
  Compass,
];

const calculatorIcons: readonly React.ElementType[] = [
  Calculator,
  Activity,
  BarChart3,
  Compass,
];

function ChecklistItems({ items }: { items: readonly string[] }) {
  return (
    <ul className="mt-4 flex flex-col gap-3">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-3 text-[15px] leading-6 text-secondary">
          <Check size={17} strokeWidth={2.5} className="mt-[3px] shrink-0 text-accent" aria-hidden="true" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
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
    <ul className={cn('grid gap-5', columnsClass)}>
      {items.map((item, idx) => {
        const Icon = icons?.[idx];
        return (
          <li key={item.label} className={cn(card, 'flex flex-col gap-3 p-6')}>
            {Icon && <IconTile icon={Icon} tone={tone} />}
            <div>
              <h3 className="font-display text-[18px] font-semibold tracking-tight text-primary">
                {item.label.replace(/:$/, '')}
              </h3>
              <p className="mt-2 text-[15px] leading-6 text-secondary">{item.description}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function HomeWorkspaceSection() {
  return (
    <section className="border-y border-primary/10 bg-surface py-16 sm:py-24">
      <div className={container}>
        <header className="mx-auto max-w-3xl text-center">
          <h2 className={cn(h2Class, 'text-balance')}>{HOME_WORKSPACE_CONTENT.heading}</h2>
          <p className={cn(leadClass, 'mt-4 text-pretty')}>{HOME_WORKSPACE_CONTENT.body}</p>
        </header>

        <p className="mt-12 text-center font-display text-lg font-semibold text-primary">
          {HOME_WORKSPACE_CONTENT.listHeading}
        </p>
        <div className="mt-6">
          <LabeledItemCards items={HOME_WORKSPACE_CONTENT.features} icons={workspaceIcons} />
        </div>
      </div>
    </section>
  );
}

export function HomeHowItWorksSection() {
  return (
    <section id="how-it-works" className="scroll-mt-20 py-16 sm:py-24">
      <div className={container}>
        <header className="mx-auto mb-12 max-w-2xl text-center">
          <h2 className={cn(h2Class, 'text-balance')}>{HOME_HOW_IT_WORKS_CONTENT.heading}</h2>
          <p className={cn(leadClass, 'mt-4 text-pretty')}>{HOME_HOW_IT_WORKS_CONTENT.lead}</p>
        </header>

        <ol className="grid gap-5 md:grid-cols-2 lg:grid-cols-6">
          {HOME_HOW_IT_WORKS_CONTENT.steps.map((step, index) => (
            <li
              key={step.title}
              className={cn(
                card,
                'flex flex-col gap-4 p-6',
                index < 3 ? 'lg:col-span-2' : 'lg:col-span-3',
              )}
            >
              <span
                aria-hidden="true"
                className="flex size-9 items-center justify-center rounded-full bg-primary font-mono-stat text-sm font-medium text-inverse"
              >
                {index + 1}
              </span>
              <div>
                <h3 className="text-balance font-display text-xl font-semibold tracking-tight text-primary">
                  {step.title}
                </h3>
                <p className="mt-2 text-pretty text-[15px] leading-6 text-secondary">{step.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function HomeIntegrationsSection() {
  return (
    <section id="integrations" className="scroll-mt-20 border-y border-primary/10 bg-surface py-16 sm:py-24">
      <div className={cn(container, 'grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12')}>
        <div>
          <IconTile icon={Unplug} />
          <h2 className={cn(h2Class, 'mt-5 text-balance')}>{HOME_INTEGRATIONS_CONTENT.heading}</h2>
          <div className="mt-4 space-y-4">
            {HOME_INTEGRATIONS_CONTENT.paragraphs.map((paragraph) => (
              <p key={paragraph} className={cn(leadClass, 'text-pretty')}>
                {paragraph}
              </p>
            ))}
          </div>
          <div className="mt-7">
            <Link to="/features#journal" className={btnPrimary}>
              {HOME_INTEGRATIONS_CONTENT.cta}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className={cn(card, 'bg-surface-1/50 p-6 sm:p-8')}>
          <h3 className="font-display text-xl font-semibold tracking-tight text-primary">
            {HOME_INTEGRATIONS_CONTENT.listHeading}
          </h3>
          <ChecklistItems items={HOME_INTEGRATIONS_CONTENT.capabilities} />
        </div>
      </div>
    </section>
  );
}

export function HomeAnalyticsSection() {
  return (
    <section className="py-16 sm:py-24">
      <div className={cn(container, 'grid items-start gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12')}>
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

        <div className={cn(card, 'p-6 sm:p-8')}>
          <h3 className="font-display text-xl font-semibold tracking-tight text-primary">
            {HOME_ANALYTICS_CONTENT.listHeading}
          </h3>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {HOME_ANALYTICS_CONTENT.metrics.map((metric) => (
              <li
                key={metric}
                className="flex items-start gap-2.5 rounded-xl border border-primary/10 bg-surface-1/50 p-3.5 text-[14.5px] font-medium leading-5 text-primary"
              >
                <Check size={16} strokeWidth={2.5} className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                <span>{metric}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function HomeTradeBlockingSection() {
  return (
    <section className="border-y border-primary/10 bg-surface py-16 sm:py-24">
      <div className={container}>
        <div className="grid items-start gap-10 lg:grid-cols-2 lg:gap-12">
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

          <div className={cn(card, 'p-6 sm:p-8')}>
            <h3 className="font-display text-2xl font-semibold tracking-tight text-primary">
              {HOME_TRADE_BLOCKING_CONTENT.subheading}
            </h3>
            <p className="mt-3 text-[15px] font-semibold text-primary">
              {HOME_TRADE_BLOCKING_CONTENT.exampleIntro}
            </p>
            <ol className="mt-5 space-y-4">
              {HOME_TRADE_BLOCKING_CONTENT.steps.map((step, index) => (
                <li
                  key={step.label}
                  className="flex items-start gap-3.5 rounded-xl border border-primary/10 bg-surface-1/50 p-4"
                >
                  <span
                    aria-hidden="true"
                    className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary font-mono-stat text-xs font-medium text-inverse"
                  >
                    {index + 1}
                  </span>
                  <p className="text-[14.5px] leading-6 text-secondary">
                    <strong className="font-semibold text-primary">{step.label}</strong> {step.description}
                  </p>
                </li>
              ))}
            </ol>
            <div className="mt-5 space-y-3 border-t border-primary/10 pt-5 text-[15px] leading-6 text-secondary">
              {HOME_TRADE_BLOCKING_CONTENT.afterStepParagraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-10 rounded-2xl border border-primary/10 bg-surface-1/50 p-6 sm:p-8">
          <h3 className="font-display text-xl font-semibold tracking-tight text-primary">
            {HOME_TRADE_BLOCKING_CONTENT.benefitsHeading}
          </h3>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {HOME_TRADE_BLOCKING_CONTENT.benefits.map((benefit) => (
              <li key={benefit} className="flex items-center gap-3 text-[15px] font-medium text-primary">
                <Check size={17} strokeWidth={2.5} className="shrink-0 text-accent" aria-hidden="true" />
                <span>{benefit}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

export function HomeDisciplineSection() {
  return (
    <section className="py-16 sm:py-24">
      <div className={cn(container, 'grid items-start gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12')}>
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

        <div className={cn(card, 'p-6 sm:p-8')}>
          <h3 className="font-display text-xl font-semibold tracking-tight text-primary">
            {HOME_DISCIPLINE_CONTENT.listHeading}
          </h3>
          <ChecklistItems items={HOME_DISCIPLINE_CONTENT.patterns} />
        </div>
      </div>
    </section>
  );
}

export function HomeLunarAiSection() {
  return (
    <section id="ai-coach" className="ink relative scroll-mt-20 overflow-hidden py-16 sm:py-24" aria-label="Lunar AI">
      <div
        className="pointer-events-none absolute -left-32 top-10 h-80 w-80 rounded-full bg-[var(--brand-green)]/10 blur-[110px]"
        aria-hidden="true"
      />
      <div className={cn(container, 'relative')}>
        <header className="mx-auto max-w-3xl text-center">
          <h2 className="text-balance font-display text-3xl font-bold tracking-tight text-white sm:text-4xl">
            {HOME_LUNAR_AI_CONTENT.heading}
          </h2>
          <div className="mt-4 space-y-3 text-pretty text-base leading-7 text-slate-300 sm:text-lg">
            {HOME_LUNAR_AI_CONTENT.paragraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </header>

        <p className="mt-12 text-center font-display text-lg font-semibold text-white">
          {HOME_LUNAR_AI_CONTENT.listHeading}
        </p>
        <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {HOME_LUNAR_AI_CONTENT.capabilities.map((item) => (
            <li
              key={item.label}
              className="rounded-2xl border border-white/10 bg-white/[0.04] p-6"
            >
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
            </li>
          ))}
        </ul>

        <p className="mx-auto mt-10 max-w-2xl text-center text-pretty text-base leading-7 text-slate-300">
          {HOME_LUNAR_AI_CONTENT.closing}
        </p>
      </div>
    </section>
  );
}

export function HomeMarketEventsSection() {
  return (
    <section className="border-b border-primary/10 bg-surface py-16 sm:py-24">
      <div className={container}>
        <div className={cn(card, 'mx-auto max-w-4xl bg-surface-1/40 p-7 sm:p-10')}>
          <IconTile icon={CalendarClock} />
          <h2 className={cn(h2Class, 'mt-5 text-balance')}>{HOME_MARKET_EVENTS_CONTENT.heading}</h2>
          <div className="mt-4 space-y-4">
            {HOME_MARKET_EVENTS_CONTENT.paragraphs.map((paragraph) => (
              <p key={paragraph} className={cn(leadClass, 'text-pretty')}>
                {paragraph}
              </p>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

export function HomeCalculatorsIntroSection() {
  return (
    <section className="pt-16 pb-0 sm:pt-24">
      <div className={container}>
        <header className="mx-auto max-w-3xl text-center">
          <h2 className={cn(h2Class, 'text-balance')}>{HOME_CALCULATORS_CONTENT.heading}</h2>
          <p className={cn(leadClass, 'mt-4 text-pretty')}>{HOME_CALCULATORS_CONTENT.intro}</p>
        </header>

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

        <div className="mt-8 text-center">
          <a href="#calculator" className={btnPrimary}>
            {HOME_CALCULATORS_CONTENT.cta}
            <ArrowRight size={16} aria-hidden="true" />
          </a>
          <p className="mx-auto mt-4 max-w-2xl text-[15px] leading-6 text-secondary">
            {HOME_CALCULATORS_CONTENT.closing}
          </p>
        </div>
      </div>
    </section>
  );
}

export function HomeDisciplineCheckSection() {
  return (
    <section className="border-y border-primary/10 bg-surface py-16 sm:py-24">
      <div className={container}>
        <header className="mx-auto max-w-3xl text-center">
          <h2 className={cn(h2Class, 'text-balance')}>{HOME_DISCIPLINE_CHECK_CONTENT.heading}</h2>
          <p className={cn(leadClass, 'mt-4 text-pretty')}>{HOME_DISCIPLINE_CHECK_CONTENT.intro}</p>
        </header>

        <div className={cn(card, 'mx-auto mt-10 max-w-4xl bg-surface-1/40 p-6 sm:p-8')}>
          <h3 className="flex items-center gap-2 font-display text-xl font-semibold tracking-tight text-primary">
            <HelpCircle size={20} className="shrink-0 text-accent" aria-hidden="true" />
            {HOME_DISCIPLINE_CHECK_CONTENT.listHeading}
          </h3>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {HOME_DISCIPLINE_CHECK_CONTENT.questions.map((question) => (
              <li
                key={question}
                className="flex items-start gap-3 rounded-xl border border-primary/10 bg-surface p-4 text-[15px] leading-6 text-primary"
              >
                <Check size={17} strokeWidth={2.5} className="mt-1 shrink-0 text-accent" aria-hidden="true" />
                <span>{question}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mx-auto mt-8 max-w-3xl space-y-4 text-center">
          {HOME_DISCIPLINE_CHECK_CONTENT.paragraphs.map((paragraph) => (
            <p key={paragraph} className={cn(leadClass, 'text-pretty')}>
              {paragraph}
            </p>
          ))}
          <div className="pt-4">
            <Link to="/signup" className={btnPrimary}>
              {HOME_DISCIPLINE_CHECK_CONTENT.cta}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function HomePricingSection() {
  return (
    <section id="pricing" className="scroll-mt-20 py-16 sm:py-24">
      <div className={container}>
        <header className="mx-auto mb-12 max-w-2xl text-center">
          <h2 className={cn(h2Class, 'text-balance')}>{HOME_PRICING_CONTENT.heading}</h2>
          <p className={cn(leadClass, 'mt-4 text-pretty')}>{HOME_PRICING_CONTENT.lead}</p>
        </header>

        <div className="mx-auto grid max-w-lg gap-5 lg:max-w-none lg:grid-cols-3">
          {HOME_PRICING_CONTENT.plans.map((plan) => {
            const dark = Boolean(plan.featured);
            return (
              <article
                key={plan.heading}
                className={cn(
                  'flex min-w-0 flex-col rounded-2xl border p-6 shadow-card lg:p-8',
                  dark ? 'ink border-white/10' : 'border-primary/10 bg-surface',
                )}
              >
                <h3
                  className={cn(
                    'font-display text-2xl font-semibold tracking-tight',
                    dark ? 'text-white' : 'text-primary',
                  )}
                >
                  {plan.heading}
                </h3>
                <p className={cn('mt-3 text-pretty text-base', dark ? 'text-slate-300' : 'text-secondary')}>
                  {plan.description}
                </p>
                {plan.billingNote && (
                  <p
                    className={cn(
                      'mt-4 border-b pb-4 font-mono-stat text-sm font-medium',
                      dark ? 'ink-line text-slate-200' : 'border-primary/10 text-primary',
                    )}
                  >
                    {plan.billingNote}
                  </p>
                )}

                <ul className={cn('flex flex-col gap-3', plan.billingNote ? 'mt-5' : 'mt-6 border-t border-primary/10 pt-5')}>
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
              </article>
            );
          })}
        </div>

        <p className="mx-auto mt-8 max-w-2xl text-center text-sm italic text-secondary">
          {HOME_PRICING_CONTENT.note}
        </p>

        <div className="mt-6 text-center">
          <Link to="/pricing" className={btnSecondary}>
            {HOME_PRICING_CONTENT.cta}
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
