import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChartNoAxesCombined, Mic, ShieldCheck, Unplug } from 'lucide-react';
import { Section, card, textLink, SampleTag } from './MarketingBits';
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
  return (
    <Section
      id="features"
      title="Turn trade history into a review you can use"
      lead="Check your risk limits, track charges, and see which setups are worth reviewing."
      align="center"
    >
      <CylinderCarousel label="Trade review" slides={[
        {
          label: 'Risk limits',
          icon: ShieldCheck,
          content: (
            <article className={cn(card, 'grid h-full min-h-52 min-w-0 gap-6 p-5 sm:grid-cols-2 sm:items-center sm:p-8 lg:gap-12')}>
              <div>
                <h3 className="text-balance font-display text-2xl font-semibold tracking-tight text-primary">See where you hit your limit</h3>
                <p className="mt-3 max-w-xl text-[15px] leading-6 text-secondary">
                  Compare realized P&amp;L and trade count with the daily limits you set. See what happened once you crossed them.
                </p>
              </div>
              <div>
                <div className="mb-2 flex items-baseline justify-between text-[13px]">
                  <span className="text-secondary">Limit used</span>
                  <span className="font-mono-stat text-danger">₹2,100 of ₹2,000</span>
                </div>
                <div className="relative h-3 overflow-hidden rounded-full bg-surface-2">
                  <div className="h-full w-full rounded-full bg-[var(--brand-red)]" />
                  <div className="absolute inset-y-0 right-[4.5%] w-0.5 bg-primary" aria-hidden="true" />
                </div>
                <div className="mt-4 flex items-center justify-between gap-4 border-t border-primary/10 pt-4 text-[13px]">
                  <span className="flex items-center gap-2 text-primary">
                    <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand-red)]" aria-hidden="true" />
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
            <article className="ink rounded-2xl border border-white/10 grid h-full min-h-52 min-w-0 gap-6 p-5 sm:grid-cols-2 sm:items-center sm:p-8 lg:gap-12">
              <div>
                <h3 className="text-balance font-display text-2xl font-semibold tracking-tight text-white">Debrief the decisions that mattered</h3>
                <p className="mt-3 text-[15px] leading-6 text-slate-300">
                  Ask Lunar AI about a trade, a sizing change, or a rule you broke. Read the reply or listen with voice playback.
                </p>
              </div>
              <div>
                <div className="flex h-12 items-center gap-[3px]" aria-hidden="true">
                  {wave.map((h, i) => (
                    <span key={i} className="w-1 rounded-full bg-[var(--brand-green)]" style={{ height: h, opacity: 0.35 + (i % 5) * 0.13 }} />
                  ))}
                </div>
                <p className="mt-4 border-t ink-line pt-4 text-[15px] leading-6 text-slate-100">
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
            <article className={cn(card, 'grid h-full min-h-52 min-w-0 gap-6 p-5 sm:grid-cols-2 sm:items-center sm:p-8 lg:gap-12')}>
              <div>
                <h3 className="text-balance font-display text-2xl font-semibold tracking-tight text-primary">See what you kept after charges</h3>
                <p className="mt-3 text-[15px] leading-6 text-secondary">
                  Import broker fills or log trades by hand. See charges and net P&amp;L in the same ledger.
                </p>
              </div>
              <ul className="flex flex-wrap items-center gap-2 border-t border-primary/10 pt-4">
                {[['Dhan', dhan], ['Angel One', angelone], ['Delta Exchange', delta]].map(([name, logo]) => (
                  <li key={name} className="flex items-center gap-2 rounded-lg border border-primary/10 bg-surface-1 py-1.5 pl-1.5 pr-3 text-[13px] font-medium text-primary">
                    <img src={logo} alt="" className="h-6 w-6 rounded object-contain" loading="lazy" />
                    {name}
                  </li>
                ))}
              </ul>
            </article>
          ),
        },
        {
          label: 'Setups',
          icon: ChartNoAxesCombined,
          content: (
            <article className={cn(card, 'grid h-full min-h-52 min-w-0 gap-6 p-5 sm:grid-cols-2 sm:items-center sm:p-8 lg:gap-12')}>
              <div>
                <h3 className="text-balance font-display text-2xl font-semibold tracking-tight text-primary">Compare setups and trading hours</h3>
                <p className="mt-3 max-w-xl text-[15px] leading-6 text-secondary">
                  Tag your trades by setup, compare expectancy, and see which hours contributed to gains or losses.
                </p>
              </div>
              <div className="border-t border-primary/10 pt-4">
                <div className="flex items-end justify-between gap-3 sm:gap-4">
                  <div>
                    <p className="text-[13px] text-tertiary">Expectancy</p>
                    <p className="mt-2 font-mono-stat text-[30px] font-medium leading-none text-success">+1.8R</p>
                  </div>
                  <div className="flex h-20 flex-1 items-center gap-2" role="img" aria-label="Sample expectancy by hour. Negative at 09:00 and 14:00. Positive at the other hours shown.">
                    {hours.map(({ h, v }) => (
                      <div key={h} className="relative flex h-full flex-1 flex-col items-center justify-center">
                        <div className="absolute inset-x-0 top-1/2 h-px bg-primary/10" aria-hidden="true" />
                        <span
                          className={cn('absolute w-full rounded-[3px]', v >= 0 ? 'bg-[var(--brand-green)]' : 'bg-[var(--brand-red)]')}
                          style={v >= 0 ? { bottom: '50%', height: `${v * 20}%` } : { top: '50%', height: `${-v * 20}%` }}
                        />
                        <span className="absolute -bottom-5 font-mono-stat text-[10px] text-tertiary">{h}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="mt-8 flex items-center justify-between gap-4 text-[13px]">
                  <p className="text-secondary">Sample expectancy by hour</p>
                  <SampleTag>Example figures</SampleTag>
                </div>
              </div>
            </article>
          ),
        },
      ]} />

      <div className="mt-6 text-center">
        <Link to="/features" className={textLink}>
          See every feature
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </Section>
  );
}
