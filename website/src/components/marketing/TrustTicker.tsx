import React from 'react';
import { container } from './MarketingBits';
import { cn } from '../../lib/cn';
import dhan from '../../assets/brokers/dhan.svg';
import angelone from '../../assets/brokers/angelone.svg';
import delta from '../../assets/brokers/delta_exchange_mark.svg';

const brokers = [
  { name: 'Dhan', logo: dhan, width: 28, height: 28 },
  { name: 'Angel One', logo: angelone, width: 28, height: 28 },
  { name: 'Delta Exchange', logo: delta, width: 21, height: 28 },
];

/** Supported brokers. Only brokers with a working import are listed. */
export default function TrustTicker({ centered = false }: { centered?: boolean }) {
  return (
    <section className="border-y border-primary/10 bg-surface" aria-label="Supported broker integrations">
      <div className={cn(container, 'flex flex-col gap-4 py-6 sm:flex-row sm:items-center sm:gap-8', centered ? 'items-center text-center sm:justify-center' : 'sm:justify-between')}>
        <p className="shrink-0 text-sm font-medium text-secondary">Import fills from</p>
        <ul className={cn('flex flex-wrap items-center gap-x-6 gap-y-3', centered && 'justify-center')}>
          {brokers.map(b => (
            <li key={b.name} className="flex items-center gap-2.5">
              <img src={b.logo} alt="" width={b.width} height={b.height} className="h-7 w-auto shrink-0 rounded-md object-contain" />
              <span className="text-[15px] font-semibold text-primary">{b.name}</span>
            </li>
          ))}
        </ul>
        <p className="text-[13px] text-tertiary sm:text-right">or add trades by hand</p>
      </div>
    </section>
  );
}
