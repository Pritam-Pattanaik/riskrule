import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bitcoin, CalendarRange, Trophy, Zap } from 'lucide-react';
import { Section, IconTile, card } from './MarketingBits';
import { cn } from '../../lib/cn';

const people = [
  {
    icon: Zap,
    who: 'Intraday options traders',
    outcome: 'Find the hours worth reviewing',
    body: 'Compare net P&L by trading window and review the trades you took after reaching your daily loss limit.',
    to: '/features',
    cta: 'See the rules and review',
  },
  {
    icon: Trophy,
    who: 'Funded traders',
    outcome: 'Review sessions against firm limits',
    body: 'Record the daily loss and trade count limits you work under, then compare your journal with those thresholds.',
    to: '/prop-traders',
    cta: 'For funded traders',
  },
  {
    icon: Bitcoin,
    who: 'Crypto derivatives traders',
    outcome: 'Give each session a time window',
    body: 'Import fills from Delta Exchange and review them against the trading hours you planned.',
    to: '/features#journal',
    cta: 'How imports work',
  },
  {
    icon: CalendarRange,
    who: 'Swing and positional traders',
    outcome: 'Keep the trade thesis beside the result',
    body: 'Tag each position by setup, keep your entry thesis in the journal, and compare expectancy across setups.',
    to: '/workspace',
    cta: 'See the workspace',
  },
];

export default function WhoItsForSection() {
  return (
    <Section id="who" title="Make the review fit the way you trade" align="center">
      <ul className="grid gap-5 sm:grid-cols-2">
        {people.map((p, i) => (
          <li key={p.who}>
            <Link
              to={p.to}
              className={cn(
                card,
                'hover-lift group flex h-full flex-col gap-5 p-7 outline-none focus-visible:ring-2 focus-visible:ring-accent'
              )}
            >
              <div className="flex items-start justify-between gap-4">
                <IconTile icon={p.icon} tone={i === 1 ? 'ink' : 'green'} />
                <ArrowRight size={18} className="mt-1 text-tertiary transition-transform duration-200 group-hover:translate-x-1 group-hover:text-accent" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[13px] font-medium text-tertiary">{p.who}</p>
                <h3 className="mt-1 text-balance font-display text-2xl font-semibold tracking-tight text-primary">{p.outcome}</h3>
                <p className="mt-3 text-[15px] leading-6 text-secondary">{p.body}</p>
              </div>
              <span className="mt-auto text-[14px] font-semibold text-accent">{p.cta}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
