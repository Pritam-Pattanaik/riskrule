import { useId, useState, type KeyboardEvent } from 'react';
import { cn } from '../../lib/cn';
import { buildRiskRewardMatrix, formatRiskReward, type RiskRewardInputs } from '../../lib/riskReward';
import { card } from './MarketingBits';

type Cell = readonly [row: number, column: number];

const directions: Record<string, Cell> = {
  ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1],
};

function isCell(cell: Cell | null, row: number, column: number) {
  return cell?.[0] === row && cell[1] === column;
}

export default function RiskRewardMatrix({ inputs }: { inputs: RiskRewardInputs }) {
  const id = useId();
  const matrix = buildRiskRewardMatrix(inputs);
  const [selected, select] = useState<Cell | null>(null);
  const [hovered, hover] = useState<Cell | null>(null);
  const [focussed, focus] = useState<Cell | null>(null);
  const [row, column] = hovered ?? focussed ?? selected ?? matrix.active;

  function moveFocus(event: KeyboardEvent<HTMLButtonElement>, row: number, column: number) {
    if (!Object.hasOwn(directions, event.key)) return;
    event.preventDefault();
    const [dy, dx] = directions[event.key];
    event.currentTarget.closest('table')
      ?.querySelector<HTMLButtonElement>(`[data-cell="${row + dy}-${column + dx}"]`)
      ?.focus();
  }

  return (
    <section aria-labelledby={id} className={cn(card, 'mt-6 min-w-0 p-4 sm:p-6')}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h3 id={id} className="text-balance font-display text-xl font-semibold tracking-tight">Profitability matrix</h3>
          <p className="mt-1 text-pretty text-sm text-secondary">Compare win rates and reward multiples at your {inputs.avgLoss}R average loss.</p>
        </div>
        <p className="rounded-lg bg-surface-1 px-3 py-2 text-sm font-medium tabular-nums" data-testid="risk-reward-scenario">
          {matrix.winRates[row]}% wins · 1:{matrix.rewardRatios[column]} · <span className="font-mono-stat font-medium">{formatRiskReward(matrix.rows[row][column], 'R')}</span> per trade
        </p>
      </div>
      <p id={`${id}-help`} className="mb-3 mt-4 text-pretty text-sm text-secondary">
        The outlined cell is closest to your inputs. Select a cell to hold its preview, or use arrow keys to explore.
        <span className="sm:hidden"> Swipe the table to see all ratios.</span>
      </p>
      <div className="overflow-x-auto rounded-lg border border-primary/10" onPointerLeave={() => hover(null)}>
        <table className="w-full min-w-[36rem] border-separate border-spacing-1 text-center text-xs tabular-nums" aria-describedby={`${id}-help`}>
          <caption className="sr-only">Expected R per trade by win rate and risk to reward ratio</caption>
          <thead>
            <tr className="text-secondary">
              <th scope="col" className="whitespace-nowrap px-2 py-2 text-left font-medium">Win rate</th>
              {matrix.rewardRatios.map(ratio => <th key={ratio} scope="col" className="px-2 py-2 font-medium">1:{ratio}</th>)}
            </tr>
          </thead>
          <tbody>
            {matrix.rows.map((cells, row) => (
              <tr key={matrix.winRates[row]}>
                <th scope="row" className="px-2 text-left font-medium text-secondary">{matrix.winRates[row]}%</th>
                {cells.map((value, column) => (
                  <td key={matrix.rewardRatios[column]} className="p-0">
                    <button
                      type="button"
                      data-cell={`${row}-${column}`}
                      tabIndex={isCell(focussed ?? selected ?? matrix.active, row, column) ? 0 : -1}
                      aria-label={`${matrix.winRates[row]}% wins, risk to reward 1 to ${matrix.rewardRatios[column]}, ${formatRiskReward(value, 'R')} per trade`}
                      aria-pressed={isCell(selected, row, column)}
                      onFocus={() => focus([row, column])}
                      onBlur={() => focus(null)}
                      onPointerEnter={event => { if (event.pointerType === 'mouse') hover([row, column]); }}
                      onClick={() => select(isCell(selected, row, column) ? null : [row, column])}
                      onKeyDown={event => { hover(null); moveFocus(event, row, column); }}
                      className={cn(
                        'min-h-9 w-full rounded-md px-1 font-mono-stat font-medium ring-inset hover:ring-1 hover:ring-current focus-visible:outline-accent',
                        value > 0 ? 'bg-accent/10 text-accent' : value < 0 ? 'bg-danger/10 text-danger' : 'bg-surface-1 text-secondary',
                        isCell(matrix.active, row, column) && 'ring-2 ring-accent',
                        isCell(selected, row, column) && 'underline underline-offset-2',
                      )}
                    >
                      {formatRiskReward(value, 'R')}
                    </button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
