import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChartNoAxesCombined, Mic, ShieldCheck, Unplug } from 'lucide-react';
import { card, h2Class, leadClass, textLink, SampleTag } from './MarketingBits';
import { cn } from '../../lib/cn';
import CylinderCarousel from './CylinderCarousel';
import dhan from '../../assets/brokers/dhan.svg';
import angelone from '../../assets/brokers/angelone.svg';
import delta from '../../assets/brokers/delta_exchange_mark.svg';

const hours = [
  { h: '09', v: -0.9 }, { h: '10', v: 1.2 }, { h: '11', v: 1.9 }, { h: '12', v: 0.4 },
  { h: '13', v: 1.4 }, { h: '14', v: -0.3 }, { h: '15', v: 0.9 },
];

const wave = [14, 26, 18, 34, 22, 40, 28, 16, 36, 24, 12, 30, 20, 38, 16, 26, 14, 22];

export default function BentoGridSection() {
  const header = (
    <header className="mx-auto mb-7 max-w-2xl text-center sm:mb-8">
      <h2 className={cn(h2Class, 'text-balance')}>Turn trade history into a review you can use</h2>
      <p className={cn(leadClass, 'mt-3 text-pretty')}>
        Check your risk limits, track charges, and see which setups are worth reviewing.
      </p>
    </header>
  );

  const footer = (
    <div className="mt-6 text-center">
      <Link to="/features" className={textLink}>
        See every feature
        <ArrowRight size={16} aria-hidden="true" />
      </Link>
    </div>
  );

  return (
    <section id="features" className="scroll-mt-20 py-14 sm:py-20">
      <div className="mx-auto w-full max-w-[1040px] px-5 sm:px-8">
        <CylinderCarousel
          label="Trade review"
          header={header}
          footer={footer}
          slides={[
            {
              label: 'Risk limits',
              icon: ShieldCheck,
              content: (
                <article className={cn(card, 'grid h-full min-h-[240px] min-w-0 gap-6 p-6 sm:min-h-[264px] sm:grid-cols-2 sm:items-center sm:p-9 lg:gap-12')}>
                  <div>
                    <h3 className="text-balance font-display text-2xl font-semibold tracking-tight text-primary">
                      See where you hit your limit
                    </h3>
                    <p className="mt-3 max-w-md text-pretty text-[15px] leading-6 text-secondary">
                      Compare realized P&amp;L and trade count with the daily limits you set. See what happened once you crossed them.
                    </p>
                  </div>
                  <div className="rounded-xl border border-primary/10 bg-surface-1/60 p-4 sm:p-5">
                    <div className="mb-2.5 flex items-baseline justify-between gap-2 text-[13px]">
                      <span className="font-medium text-secondary">Limit used</span>
                      <span className="font-mono-stat font-medium text-danger">₹2,100 of ₹2,000</span>
                    </div>
                    <div className="relative h-2.5 overflow-hidden rounded-full bg-surface-2">
                      <div className="h-full w-full rounded-full bg-[var(--brand-red)]" />
                      <div className="absolute inset-y-0 right-[4.5%] w-0.5 bg-primary" aria-hidden="true" />
                    </div>
                    <div className="mt-4 flex items-center justify-between gap-4 border-t border-primary/10 pt-3.5 text-[13px]">
                      <span className="flex items-center gap-2 font-medium text-primary">
                        <span className="h-2 w-2 rounded-full bg-[var(--brand-red)]" aria-hidden="true" />
                        Daily loss limit reached
                      </span>
                      <SampleTag>Example</SampleTag>
                    </div>
                  </div>
                </article>
              ),
            },
            {
              label: 'AI debrief',
              icon: Mic,
              content: (
                <article className="ink grid h-full min-h-[240px] min-w-0 gap-6 rounded-2xl border border-white/10 p-6 shadow-card sm:min-h-[264px] sm:grid-cols-2 sm:items-center sm:p-9 lg:gap-12">
                  <div>
                    <h3 className="text-balance font-display text-2xl font-semibold tracking-tight text-white">
                      Debrief the decisions that mattered
                    </h3>
                    <p className="mt-3 max-w-md text-pretty text-[15px] leading-6 text-slate-300">
                      Ask Lunar AI about a trade, a sizing change, or a rule you broke. Read the reply or listen with voice playback.
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4 sm:p-5">
                    <div className="flex h-11 items-center gap-[3px]" aria-hidden="true">
                      {wave.map((h, i) => (
                        <span key={i} className="w-1 rounded-full bg-[var(--brand-green)]" style={{ height: h, opacity: 0.35 + (i % 5) * 0.13 }} />
                      ))}
                    </div>
                    <p className="mt-3.5 border-t ink-line pt-3.5 text-[15px] leading-6 text-slate-100">
                      “Both losses came after you increased your usual position size.”
                    </p>
                    <div className="mt-3"><SampleTag onInk>Sample coach reply</SampleTag></div>
                  </div>
                </article>
              ),
            },
            {
              label: 'Imports',
              icon: Unplug,
              content: (
                <article className={cn(card, 'grid h-full min-h-[240px] min-w-0 gap-6 p-6 sm:min-h-[264px] sm:grid-cols-2 sm:items-center sm:p-9 lg:gap-12')}>
                  <div>
                    <h3 className="text-balance font-display text-2xl font-semibold tracking-tight text-primary">
                      See what you kept after charges
                    </h3>
                    <p className="mt-3 max-w-md text-pretty text-[15px] leading-6 text-secondary">
                      Import broker fills or log trades by hand. See charges and net P&amp;L in the same ledger.
                    </p>
                  </div>
                  <div className="rounded-xl border border-primary/10 bg-surface-1/60 p-4 sm:p-5">
                    <p className="mb-3 text-[13px] font-medium text-secondary">Supported broker imports</p>
                    <ul className="flex flex-wrap items-center gap-2">
                      {[['Dhan', dhan], ['Angel One', angelone], ['Delta Exchange', delta]].map(([name, logo]) => (
                        <li key={name} className="flex items-center gap-2 rounded-lg border border-primary/10 bg-surface py-1.5 pl-2 pr-3 text-[13px] font-medium text-primary shadow-xs">
                          <img src={logo} alt="" width={20} height={20} className="h-5 w-5 shrink-0 rounded object-contain" loading="lazy" />
                          {name}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3.5 border-t border-primary/10 pt-3 text-[13px] text-tertiary">
                      Or record manual trades in seconds
                    </p>
                  </div>
                </article>
              ),
            },
            {
              label: 'Setups',
              icon: ChartNoAxesCombined,
              content: (
                <article className={cn(card, 'grid h-full min-h-[240px] min-w-0 gap-6 p-6 sm:min-h-[264px] sm:grid-cols-2 sm:items-center sm:p-9 lg:gap-12')}>
                  <div>
                    <h3 className="text-balance font-display text-2xl font-semibold tracking-tight text-primary">
                      Compare setups and trading hours
                    </h3>
                    <p className="mt-3 max-w-md text-pretty text-[15px] leading-6 text-secondary">
                      Tag your trades by setup, compare expectancy, and see which hours contributed to gains or losses.
                    </p>
                  </div>
                  <div className="rounded-xl border border-primary/10 bg-surface-1/60 p-4 sm:p-5">
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <p className="text-[13px] text-tertiary">Expectancy</p>
                        <p className="mt-1.5 font-mono-stat text-[28px] font-medium leading-none text-success">+1.8R</p>
                      </div>
                      <div className="relative flex h-20 flex-1 items-center gap-2 pb-4" role="img" aria-label="Sample expectancy by hour. Negative at 09:00 and 14:00. Positive at the other hours shown.">
                        {hours.map(({ h, v }) => (
                          <div key={h} className="relative flex h-full flex-1 flex-col items-center justify-center">
                            <div className="absolute inset-x-0 top-1/2 h-px bg-primary/10" aria-hidden="true" />
                            <span
                              className={cn('absolute w-full rounded-[3px]', v >= 0 ? 'bg-[var(--brand-green)]' : 'bg-[var(--brand-red)]')}
                              style={v >= 0 ? { bottom: '50%', height: `${v * 20}%` } : { top: '50%', height: `${-v * 20}%` }}
                            />
                            <span className="absolute -bottom-4 font-mono-stat text-[10px] text-tertiary">{h}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="mt-5 flex items-center justify-between gap-4 border-t border-primary/10 pt-3 text-[13px]">
                      <p className="text-secondary">Sample expectancy by hour</p>
                      <SampleTag>Example figures</SampleTag>
                    </div>
                  </div>
                </article>
              ),
            },
          ]}
        />
      </div>
    </section>
  );
}
