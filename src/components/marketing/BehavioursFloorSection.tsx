import React from 'react';
import { X } from 'lucide-react';
import { container } from './MarketingBits';
import { cn } from '../../lib/cn';

/** Examples of trading habits to review against your journal. */
const rows = [
  { text: 'Trading past your loss limit', desc: 'See which trades came after you reached your daily cap.' },
  { text: 'Increasing size after a loss', desc: 'Compare position size before and after a losing exit.' },
  { text: 'Rapid entries after a stop', desc: 'Check how soon you opened another trade and what you wrote about it.' },
  { text: 'Too many trades', desc: 'Compare your actual trade count with the limit you set.' },
  { text: 'Trading outside your window', desc: 'Compare results inside and outside your planned hours.' },
];

export default function BehavioursFloorSection() {
  return (
    <section className="ink relative overflow-hidden py-20 sm:py-28" aria-labelledby="behaviours-title">
      <div className="pointer-events-none absolute -left-24 top-1/4 h-72 w-72 rounded-full bg-[var(--brand-red)]/15 blur-[120px]" aria-hidden="true" />

      <div className={cn(container, 'relative grid items-center gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16')}>
        <header className="mx-auto max-w-xl text-center">
          <h2 id="behaviours-title" className="text-balance font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            A red day tells you how much. Your journal helps you see why.
          </h2>
          <p className="mx-auto mt-4 max-w-md text-pretty text-base text-slate-300 sm:text-lg">
            Put fills, rules, and notes side by side. Start with the decisions you can check in your own trade history.
          </p>
        </header>

        <ol className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] shadow-[0_24px_60px_-30px_rgba(0,0,0,0.6)]">
          {rows.map(r => (
            <li key={r.text} className="flex items-start gap-4 px-5 py-4 sm:gap-5 sm:px-7 sm:py-5">
              <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[var(--brand-red)]/15 text-[#F87171]" aria-hidden="true">
                <X size={16} strokeWidth={2.4} />
              </span>
              <div className="min-w-0">
                <p className="font-sans text-[19px] font-semibold leading-snug tracking-[-0.01em] text-white sm:text-[22px]">
                  {r.text}
                </p>
                <p className="mt-1 text-[13.5px] text-slate-400">{r.desc}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
