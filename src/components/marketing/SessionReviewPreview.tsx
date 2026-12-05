import { ArrowDownRight, ScanLine } from 'lucide-react';
import { formatNumber } from '../../utils/currency';
import { SampleTag } from './MarketingBits';

const dailyLimit = -2000;
const marks = [
  { minute: 0, pnl: 0 },
  { minute: 16, pnl: 640 },
  { minute: 59, pnl: -180 },
  { minute: 97, pnl: -1360 },
  { minute: 111, pnl: -2100 },
  { minute: 129, pnl: -2740 },
  { minute: 175, pnl: -3650 },
];
const crossing = marks.findIndex(mark => mark.pnl <= dailyLimit);
const end = marks[marks.length - 1].pnl;
const additionalLoss = marks[crossing].pnl - end;
const laterTrades = marks.length - crossing - 1;
const money = (value: number) => `${value < 0 ? '−' : ''}₹${formatNumber(Math.abs(value))}`;

const x = (minute: number) => 4 + minute / 175 * 572;
const y = (pnl: number) => 8 + (800 - pnl) / 4800 * 116;
const point = ({ minute, pnl }: (typeof marks)[number]) => `${x(minute)},${y(pnl)}`;
const limitPoint = marks[crossing];

export default function SessionReviewPreview() {
  return (
    <figure aria-labelledby="sample-session-title" className="grid overflow-hidden rounded-2xl border border-primary/10 bg-surface shadow-card lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <div className="min-w-0 p-5 sm:p-8">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="sample-session-title" className="text-lg font-semibold tracking-tight sm:text-xl">A losing session, broken down</h2>
          <SampleTag>Sample data</SampleTag>
        </header>
        <dl className="mt-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <dt className="text-xs text-secondary sm:text-sm">Net P&amp;L after charges</dt>
            <dd className="mt-1 flex items-center gap-2 font-mono text-2xl font-medium tabular-nums text-danger sm:text-3xl">
              <ArrowDownRight size={20} aria-hidden="true" />{money(end)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-secondary sm:text-sm">Daily loss limit</dt>
            <dd className="mt-1 font-mono text-sm font-medium tabular-nums">{money(dailyLimit)}</dd>
          </div>
        </dl>

        <svg
          viewBox="0 0 580 134" preserveAspectRatio="none"
          role="img" aria-label={`Sample net P&L crossed the daily loss limit at 11:06, then declined from ${money(limitPoint.pnl)} to ${money(end)} by 12:10.`}
          className="mt-4 block h-24 w-full sm:h-32"
        >
          <rect x={x(limitPoint.minute)} y="1" width={580 - x(limitPoint.minute)} height="133" className="fill-danger/[0.06]" />
          <line x1="0" x2="580" y1={y(0)} y2={y(0)} vectorEffect="non-scaling-stroke" className="stroke-primary/15" />
          <line x1="0" x2="580" y1={y(dailyLimit)} y2={y(dailyLimit)} strokeDasharray="4 4" vectorEffect="non-scaling-stroke" className="stroke-danger/60" />
          <polyline points={marks.slice(0, crossing + 1).map(point).join(' ')} fill="none" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="stroke-primary/75" />
          <polyline points={marks.slice(crossing).map(point).join(' ')} fill="none" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" className="stroke-danger" />
          <circle cx={x(limitPoint.minute)} cy={y(limitPoint.pnl)} r="4" strokeWidth="1.5" vectorEffect="non-scaling-stroke" className="fill-danger stroke-surface" />
        </svg>
        <div aria-hidden="true" className="relative flex justify-between pt-2 font-mono text-xs tabular-nums text-secondary">
          <span>09:15</span>
          <span className="absolute -translate-x-1/2 whitespace-nowrap text-danger" style={{ left: `${x(limitPoint.minute) / 580 * 100}%` }}>
            11:06<span className="hidden min-[400px]:inline"> · Limit crossed</span>
          </span>
          <span>12:10</span>
        </div>
      </div>

      <div className="flex flex-col justify-center bg-[#122b24] p-5 text-white sm:p-8">
        <p className="flex items-center gap-2 text-sm font-medium text-emerald-200"><ScanLine size={17} aria-hidden="true" />Session review</p>
        <p className="mt-3 text-balance text-xl font-semibold tracking-tight sm:text-2xl">
          {laterTrades} trades after the limit added {money(additionalLoss)} in losses.
        </p>
        <p className="mt-3 max-w-sm text-sm leading-6 text-emerald-50/80">
          In RiskRule, the trader can pull up those entries, check the reason and position size for each, and note what to change next session.
        </p>
      </div>
    </figure>
  );
}
