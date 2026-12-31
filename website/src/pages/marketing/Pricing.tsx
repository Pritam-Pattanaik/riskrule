import React from 'react';
import { Check, Minus } from 'lucide-react';
import { PageHero, Section, CtaBand } from '../../components/marketing/MarketingBits';
import PricingSection from '../../components/marketing/PricingSection';
import TrustTicker from '../../components/marketing/TrustTicker';
import { cn } from '../../lib/cn';

type Cell = boolean | string;
const rows: { label: string; starter: Cell; pro: Cell; elite: Cell }[] = [
  { label: 'Broker imports and manual trade entry', starter: true, pro: true, elite: true },
  { label: 'Trade ledger and net P&L', starter: true, pro: true, elite: true },
  { label: 'Setup tags and expectancy analytics', starter: true, pro: true, elite: true },
  { label: 'Daily Lunar AI chat messages', starter: '1', pro: '3', elite: '5' },
];

function Mark({ v }: { v: Cell }) {
  if (typeof v === 'string') return <span className="font-mono-stat text-[13px] text-primary">{v}</span>;
  return v ? (
    <>
      <Check size={18} strokeWidth={2.5} className="mx-auto text-accent" aria-hidden="true" />
      <span className="sr-only">Included</span>
    </>
  ) : (
    <>
      <Minus size={18} className="mx-auto text-tertiary/60" aria-hidden="true" />
      <span className="sr-only">Not included</span>
    </>
  );
}

export default function Pricing() {
  return (
    <div className="w-full bg-canvas text-primary">
      <PageHero
        title="A trading journal for every plan"
        lead="Log trades, review your results, and choose the Lunar AI chat allowance that fits how you work."
      />

      <PricingSection showCompareLink={false} />

      <Section title="Compare plans" lead="See the journal tools and chat allowance included with each plan.">
        <div className="w-full min-w-0 overflow-x-auto rounded-2xl border border-primary/10 bg-surface shadow-card">
          <table className="w-full border-collapse text-left text-[13px] sm:min-w-[640px] sm:text-[14.5px]">
            <thead>
              <tr className="border-b border-primary/10 bg-surface-1">
                <th scope="col" className="px-3.5 py-3 font-semibold text-primary sm:px-5 sm:py-4">Feature</th>
                {['Starter', 'PRO', 'ELITE'].map(h => (
                  <th
                    key={h}
                    scope="col"
                    className={cn(
                      'w-14 whitespace-nowrap px-1.5 py-3 text-center text-xs font-semibold sm:w-28 sm:px-3 sm:py-4 sm:text-[14.5px]',
                      h === 'PRO' ? 'text-accent' : 'text-primary'
                    )}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-primary/10">
              {rows.map(r => (
                <tr key={r.label} className="hover:bg-surface-1/60">
                  <th scope="row" className="px-3.5 py-3 font-normal text-secondary sm:px-5 sm:py-3.5">{r.label}</th>
                  <td className="px-1.5 py-3 text-center sm:px-3 sm:py-3.5"><Mark v={r.starter} /></td>
                  <td className="bg-[var(--brand-green)]/[0.05] px-1.5 py-3 text-center sm:px-3 sm:py-3.5"><Mark v={r.pro} /></td>
                  <td className="px-1.5 py-3 text-center sm:px-3 sm:py-3.5"><Mark v={r.elite} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-[13px] text-tertiary">Prices are in Indian rupees. Razorpay shows the charge before you pay.</p>
      </Section>

      <TrustTicker />
      <div className="pt-16" />
      <CtaBand />
    </div>
  );
}
