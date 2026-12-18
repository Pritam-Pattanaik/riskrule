import React from 'react';
import { formatPercent } from '../../lib/analytics';

interface DisciplineBreakdownProps {
  data: { name: string; value: number; color: string }[];
}

const colors: Record<string, string> = {
  'Perfect (4-5)': 'rgb(var(--color-success))',
  'Good (3)': 'rgb(var(--color-text-tertiary))',
  'Poor (1-2)': 'rgb(var(--color-danger))',
};
export default React.memo(function DisciplineBreakdown({ data }: DisciplineBreakdownProps) {
  const total = data.reduce((sum, d) => sum + d.value, 0);

  if (!total) return <p className="py-6 text-sm text-secondary">Rate a trade to see how often you followed your plan.</p>;

  let offset = 0;
  const segments = data.filter(item => item.value > 0).map(item => {
    const start = offset;
    offset += item.value / total * 100;
    return `${colors[item.name]} ${start}% ${offset}%`;
  });

  return (
    <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
      <div aria-hidden="true" className="grid size-24 shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(${segments.join(', ')})` }}>
        <div className="grid size-[4.5rem] content-center justify-items-center rounded-full bg-surface">
          <strong className="text-xl tabular-nums">{total}</strong><span className="text-xs text-secondary">rated</span>
        </div>
      </div>
      <ul aria-label={`Discipline scores for ${total} rated trades`} className="min-w-36 flex-1 space-y-2">
        {data.map(item => <li key={item.name} className="flex items-center gap-2 text-xs">
          <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: colors[item.name] }} />
          <span className="text-secondary">{item.name}</span>
          <span className="ml-auto tabular-nums">{item.value} <span className="text-secondary">({formatPercent(item.value / total * 100)})</span></span>
        </li>)}
      </ul>
    </div>
  );
});
