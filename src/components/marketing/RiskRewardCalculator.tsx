import { useEffect, useId, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { cn } from '../../lib/cn';
import {
  calculateRiskReward, defaultRiskRewardInputs, formatRiskReward, normalizeRiskRewardInput,
  riskRewardFields, type RiskRewardInput,
} from '../../lib/riskReward';
import { btnSecondary, card, Section, textLink } from './MarketingBits';
import RiskRewardMatrix from './RiskRewardMatrix';

const sectionId = 'risk-reward-calculator';
const inputKeys = Object.keys(riskRewardFields) as RiskRewardInput[];

async function downloadSummary(expectancy: number, stats: [string, string][], notes: string) {
  const copyFont = 'Geist, system-ui, sans-serif';
  const figureFont = '"DM Mono", "Geist Mono", monospace';
  const canvas = document.createElement('canvas');
  canvas.width = 1440;
  canvas.height = 880;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  ctx.scale(2, 2);
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, 720, 440);
  ctx.fillStyle = '#22C55E';
  ctx.fillRect(40, 40, 4, 49);
  ctx.fillStyle = '#F8FAFC';
  ctx.font = `600 24px ${copyFont}`;
  ctx.fillText('RiskRule', 56, 62);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = `15px ${copyFont}`;
  ctx.fillText('Risk and reward scenario', 56, 85);
  ctx.fillStyle = expectancy > 0 ? '#22C55E' : expectancy < 0 ? '#F87171' : '#F8FAFC';
  ctx.font = `500 48px ${figureFont}`;
  ctx.fillText(formatRiskReward(expectancy, 'R'), 40, 153);
  ctx.fillStyle = '#CBD5E1';
  ctx.font = `16px ${copyFont}`;
  ctx.fillText('Expected per trade', 40, 181);

  stats.forEach(([label, value], index) => {
    const x = 40 + (index % 2) * 320;
    const y = 230 + Math.floor(index / 2) * 72;
    ctx.fillStyle = '#CBD5E1';
    ctx.font = `15px ${copyFont}`;
    ctx.fillText(label, x, y);
    ctx.fillStyle = '#F8FAFC';
    ctx.font = `500 24px ${figureFont}`;
    ctx.fillText(value, x, y + 28);
  });

  ctx.fillStyle = '#CBD5E1';
  ctx.font = `14px ${copyFont}`;
  ctx.fillText(notes, 40, 382, 640);
  ctx.fillText('Scenario estimate before fees and slippage. Monthly results assume fixed risk.', 40, 407);

  const image = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'));
  if (!image) return false;
  const url = URL.createObjectURL(image);
  const link = document.createElement('a');
  link.download = 'riskrule-risk-reward.png';
  link.href = url;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  return true;
}

export default function RiskRewardCalculator() {
  const { hash, key } = useLocation();
  const id = useId();
  const [inputs, setInputs] = useState(defaultRiskRewardInputs);
  const [feedback, setFeedback] = useState('');
  const [isDownloading, setIsDownloading] = useState(false);
  const [matrixResetCount, setMatrixResetCount] = useState(0);
  const result = calculateRiskReward(inputs);
  const expectancyLabel = formatRiskReward(result.expectancy, 'R');
  const monthlyLabel = formatRiskReward(result.monthlyExpectancy, 'R');
  const breakEvenLabel = `${result.breakEvenWinRate.toFixed(1)}%`;
  const profitFactorLabel = result.profitFactor.toFixed(2);
  const tone = result.expectancy > 0 ? 'text-accent' : result.expectancy < 0 ? 'text-danger' : 'text-primary';
  const breakEvenGap = Math.abs(result.winRateGap);
  const stats: [string, string][] = [
    ['Win rate', `${inputs.winRate}%`],
    ['Profit factor', profitFactorLabel],
    ['Monthly expectancy', monthlyLabel],
    ['Break even win rate', breakEvenLabel],
  ];
  const notes = `Average win ${inputs.avgWin}R · average loss ${inputs.avgLoss}R · ${inputs.tradesPerMonth} trades per month · ${inputs.riskPerTrade}% risk`;

  useEffect(() => {
    if (hash === `#${sectionId}`) document.getElementById(sectionId)?.scrollIntoView();
  }, [hash, key]);

  function updateInput(field: RiskRewardInput, value: number) {
    setInputs(previous => ({ ...previous, [field]: normalizeRiskRewardInput(field, value) }));
    setFeedback('');
  }

  async function shareResults() {
    const title = 'RiskRule risk and reward scenario';
    const url = new URL(`/#${sectionId}`, window.location.origin).href;
    const text = `${expectancyLabel} expected per trade. ${monthlyLabel} per month at fixed risk. ${notes}. Profit factor ${profitFactorLabel}.`;
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
        setFeedback('Share sheet completed.');
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(`${title}\n${text}\n${url}`);
        setFeedback('Results copied.');
      } else {
        setFeedback('Sharing is unavailable here. Download the image to save your results.');
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) {
        setFeedback('Could not share results. Download the image to save them.');
      }
    }
  }

  async function saveImage() {
    setIsDownloading(true);
    setFeedback('');
    try {
      const started = await downloadSummary(result.expectancy, stats, notes);
      setFeedback(started ? 'Image download started.' : 'Could not create the image.');
    } catch {
      setFeedback('Could not create the image.');
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <Section id={sectionId} title="Risk and reward calculator"
      lead="See how your win rate and trade outcomes affect expectancy. One R is the amount you plan to risk on a trade."
      className="bg-surface-1/50">
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <div className={cn(card, 'min-w-0 p-4 sm:p-6')}>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4">
            <h3 className="text-balance font-display text-xl font-semibold tracking-tight">Trade assumptions</h3>
            <button type="button" className={cn(textLink, 'min-h-10 whitespace-nowrap text-sm')} onClick={() => {
              setInputs(defaultRiskRewardInputs);
              setFeedback('');
              setMatrixResetCount(count => count + 1);
            }}>Reset to example</button>
          </div>
          <div className="space-y-4">
            {inputKeys.map(field => {
              const { label, min, max, step, unit, presets } = riskRewardFields[field];
              const fieldId = `${id}-${field}`;
              return (
                <div key={field}>
                  <div className="flex items-baseline justify-between gap-3">
                    <label htmlFor={fieldId} className="text-sm font-semibold">{label}</label>
                    <span className="shrink-0 font-mono-stat text-base font-medium text-accent">{inputs[field]}{unit}</span>
                  </div>
                  <input id={fieldId} type="range" min={min} max={max} step={step} value={inputs[field]}
                    aria-valuetext={`${inputs[field]}${unit}`}
                    onChange={event => updateInput(field, event.currentTarget.valueAsNumber)}
                    className="block h-9 w-full cursor-pointer accent-[var(--brand-green)] [color-scheme:light] dark:[color-scheme:dark]" />
                  {presets.length > 0 && (
                    <div className="flex flex-wrap gap-2" role="group" aria-label={`${label} presets`}>
                      {presets.map(preset => <button key={preset} type="button" aria-pressed={inputs[field] === preset}
                        onClick={() => updateInput(field, preset)}
                        className={cn('min-h-9 rounded-lg border px-3 text-sm font-medium tabular-nums focus-visible:ring-2 focus-visible:ring-accent',
                          inputs[field] === preset ? 'border-accent bg-accent/10 text-accent' : 'border-primary/10 text-secondary hover:bg-surface-1')}>
                        {preset}{unit}
                      </button>)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className={cn(card, 'min-w-0 p-4 sm:p-6')}>
          <h3 className="text-balance font-display text-xl font-semibold tracking-tight">Scenario results</h3>
          <div className="mt-4 rounded-xl bg-surface-1 p-4 sm:p-6" role="status" aria-atomic="true">
            <p className="text-sm font-medium text-secondary">Expected per trade</p>
            <p className={cn('mt-2 font-mono-stat text-4xl font-medium leading-none tracking-tight sm:text-5xl', tone)}>{expectancyLabel}</p>
            <p className="mt-2 text-pretty text-sm text-secondary">{formatRiskReward(result.expectancyPercent, '%')} of your account at your selected risk</p>
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3">
            {[
              ['Monthly expectancy', monthlyLabel, `${formatRiskReward(result.monthlyPercent, '%')} at fixed risk`],
              ['Break even win rate', breakEvenLabel, result.expectancy === 0 ? 'At break even' :
                `${breakEvenGap < 0.1 ? '<0.1' : breakEvenGap.toFixed(1)} points ${result.winRateGap > 0 ? 'above' : 'below'}`],
              ['Profit factor', profitFactorLabel, 'Gross wins divided by gross losses'],
              ['Risk to reward', `1:${Number(result.rewardToRisk.toFixed(2))}`, 'From your average win and loss'],
            ].map(([label, value, detail]) => (
              <div key={label} className="min-w-0 rounded-lg border border-primary/10 p-3">
                <dt className="text-sm font-medium text-primary">{label}</dt>
                <dd className="mt-1 font-mono-stat text-xl font-medium leading-tight">{value}</dd>
                <dd className="mt-1 text-pretty text-xs leading-relaxed text-secondary">{detail}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-pretty text-sm text-secondary">
            At {inputs.winRate}% wins, break even requires about 1:{Number(result.breakEvenRewardToRisk.toFixed(2))} in risk to reward.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className={cn(btnSecondary, 'px-3 text-sm')} onClick={() => void shareResults()}>Share results</button>
            <button type="button" className={cn(btnSecondary, 'px-3 text-sm disabled:opacity-60')}
              disabled={isDownloading} onClick={() => void saveImage()}>{isDownloading ? 'Creating image…' : 'Download image'}</button>
          </div>
          <p role="status" className="mt-2 text-sm font-medium text-secondary empty:hidden">{feedback}</p>
          <p className="mt-4 text-pretty text-xs leading-relaxed text-secondary">Estimates exclude fees and slippage. Monthly results assume fixed risk and no compounding.</p>
        </div>
      </div>

      <RiskRewardMatrix key={matrixResetCount} inputs={inputs} />
    </Section>
  );
}
