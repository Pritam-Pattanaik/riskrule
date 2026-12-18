import React from 'react';
import { Section, card } from './MarketingBits';
import { cn } from '../../lib/cn';

/** Three steps in a fixed order, so the numbers are real. */
const steps = [
  {
    title: 'Bring in your trades',
    body: 'Connect Dhan, Angel One, or Delta Exchange to import fills. You can also log trades by hand.',
    chip: (
      <ul className="flex flex-wrap justify-center gap-2 text-xs font-medium text-primary">
        {['Dhan', 'Angel One', 'Delta Exchange'].map(b => (
          <li key={b} className="rounded-md border border-primary/10 bg-surface-1 px-2 py-1">{b}</li>
        ))}
      </ul>
    ),
  },
  {
    title: 'Write down your limits',
    body: 'Set your daily loss limit, trade count, and trading hours so you have a plan to review against.',
    chip: (
      <ul aria-label="Example trading limits" className="flex flex-wrap justify-center gap-2 font-mono-stat text-xs text-primary">
        {['Daily loss ₹2,000', '5 trades', '09:15–11:30'].map(r => (
          <li key={r} className="rounded-md border border-primary/10 bg-surface-1 px-2 py-1">{r}</li>
        ))}
      </ul>
    ),
  },
  {
    title: 'Review the session',
    body: 'Check net P&L and rule adherence. Pick one decision to revisit in your journal or discuss with Lunar AI.',
    chip: (
      <p className="text-sm text-secondary">
        Sample session with 2 trades after the limit
      </p>
    ),
  },
];

export default function TraderJourneySection() {
  return (
    <Section id="how-it-works" title="Start with your last session" lead="Three steps from a trade history to a review you can use." align="center" className="bg-surface">
      <ol className="grid gap-5 md:grid-cols-3">
        {steps.map((s, i) => (
          <li key={s.title} className={cn(card, 'flex flex-col gap-4 p-6 text-center')}>
            <span aria-hidden="true" className="mx-auto flex size-9 items-center justify-center rounded-full bg-primary font-mono-stat text-sm font-medium text-inverse">
              {i + 1}
            </span>
            <div>
              <h3 className="text-balance font-display text-xl font-semibold tracking-tight text-primary">{s.title}</h3>
              <p className="mt-2 text-pretty text-base text-secondary">{s.body}</p>
            </div>
            <div className="mt-auto border-t border-primary/10 pt-4">{s.chip}</div>
          </li>
        ))}
      </ol>
    </Section>
  );
}
