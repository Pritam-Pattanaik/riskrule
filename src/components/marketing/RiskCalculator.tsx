import { useEffect, useId, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { ChartNoAxesCombined, Check } from 'lucide-react';
import { btnPrimary, container, h2Class } from './MarketingBits';
import { sizePosition, type Instrument } from '../../lib/positionSize';
import nifty50Logo from '../../assets/images/nifty-50.png';
import niftyBankLogo from '../../assets/images/nifty-bank.png';
import bseLogo from '../../assets/images/bse.png';

interface InstrumentChoice {
  id: string;
  name: string;
  contract: string;
  instrument: Instrument;
  logo?: string;
}

const instruments: InstrumentChoice[] = [
  { id: 'stock', name: 'Stocks', contract: 'Cash equity', instrument: 'stock' },
  { id: 'nifty-option', name: 'Nifty 50', contract: 'Options', instrument: 'option', logo: nifty50Logo },
  { id: 'nifty-future', name: 'Nifty 50', contract: 'Futures', instrument: 'future', logo: nifty50Logo },
  { id: 'bank-option', name: 'Nifty Bank', contract: 'Options', instrument: 'option', logo: niftyBankLogo },
  { id: 'bank-future', name: 'Nifty Bank', contract: 'Futures', instrument: 'future', logo: niftyBankLogo },
  { id: 'sensex-option', name: 'Sensex', contract: 'Options', instrument: 'option', logo: bseLogo },
  { id: 'sensex-future', name: 'Sensex', contract: 'Futures', instrument: 'future', logo: bseLogo },
];
const initial = { capital: '500000', risk: '2', entry: '100', stop: '95', ratio: '2', lot: '', margin: '' };
const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 });
const control = 'h-12 w-full min-w-0 rounded-lg border border-primary/15 bg-surface px-3 text-base tabular-nums text-primary focus:border-accent';

export default function RiskCalculator() {
  const { hash, key } = useLocation();
  const radioGroup = useId();
  const [choice, setChoice] = useState(instruments[0]);
  const [short, setShort] = useState(false);
  const [values, setValues] = useState(initial);
  const [result, setResult] = useState<ReturnType<typeof sizePosition> | null>(null);
  const { instrument } = choice;
  const derivative = instrument !== 'stock';
  const option = instrument === 'option';
  const needsMargin = short || instrument === 'future';

  useEffect(() => {
    if (hash === '#calculator') document.getElementById('calculator')?.scrollIntoView();
  }, [hash, key]);

  function calculate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResult(sizePosition({
      instrument, short, capital: Number(values.capital), risk: Number(values.risk),
      entry: Number(values.entry), stop: Number(values.stop), ratio: Number(values.ratio),
      lot: Number(values.lot), margin: Number(values.margin),
    }));
  }

  function field(key: keyof typeof initial, label: string, prefix?: string, suffix?: string) {
    return (
      <label className="block min-w-0 text-sm font-semibold">
        {label}
        <span className="relative mt-2 block">
          {prefix && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-secondary">{prefix}</span>}
          <input className={`${control} ${prefix ? 'pl-9' : ''} ${suffix ? 'pr-9' : ''}`}
            type="number" inputMode={key === 'lot' ? 'numeric' : 'decimal'} min={key === 'lot' ? 1 : 0}
            max={key === 'risk' ? 100 : undefined} step={key === 'lot' ? '1' : 'any'} required value={values[key]}
            onChange={event => {
              setValues({ ...values, [key]: event.target.value });
              setResult(null);
            }} />
          {suffix && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-secondary">{suffix}</span>}
        </span>
      </label>
    );
  }

  return (
    <section id="calculator" aria-labelledby={`${radioGroup}-title`} className={`${container} scroll-mt-20 py-16 sm:py-24`}>
      <h2 id={`${radioGroup}-title`} className={`${h2Class} mb-6`}>Position size calculator</h2>
      <form onSubmit={calculate} className="min-w-0 space-y-6 rounded-2xl border border-primary/10 bg-surface p-4 shadow-xs sm:p-8">
        <fieldset>
          <legend className="mb-3 text-sm font-semibold">Select instrument type</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3 xl:grid-cols-6">
            {instruments.map(item => (
              <label key={item.id} className="relative min-w-0 cursor-pointer">
                <input type="radio" name={`${radioGroup}-instrument`} className="peer sr-only" checked={choice.id === item.id}
                  onChange={() => {
                    setChoice(item);
                    setValues({ ...values, lot: '', margin: '' });
                    setResult(null);
                  }} />
                <span className="flex h-full min-h-20 flex-col items-center justify-center gap-1 rounded-xl border border-primary/15 px-2 py-2.5 text-center peer-checked:border-accent peer-checked:bg-accent/10 peer-checked:text-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent hover:border-accent/50 sm:min-h-24">
                  <span className="grid h-7 place-items-center">
                    {item.logo ? <img src={item.logo} alt="" className="max-h-7 max-w-[5rem] object-contain" /> :
                      <ChartNoAxesCombined aria-hidden="true" size={25} className="text-accent" />}
                  </span>
                  <span className="text-sm font-semibold">{item.name}</span>
                  {item.instrument !== 'stock' && <span className="text-xs text-secondary">{item.contract}</span>}
                  {choice.id === item.id && <Check aria-hidden="true" size={14} className="absolute right-2 top-2 text-accent" />}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
          {field('capital', 'Total capital (₹)', '₹')}
          {field('risk', 'Risk per trade (%)', undefined, '%')}
          {field('entry', option ? 'Entry premium (₹)' : 'Entry price (₹)', '₹')}
          {field('stop', option ? 'Stop loss premium (₹)' : 'Stop loss price (₹)', '₹')}
          {field('ratio', 'Target Risk:Reward Ratio', '1:')}
          <fieldset className="min-w-0">
            <legend className="text-sm font-semibold">Trade direction</legend>
            <div className="mt-2 grid grid-cols-2 gap-2.5">
              {[{ value: false, label: 'Buy / long' }, { value: true, label: 'Sell / short' }].map(direction => (
                <label key={direction.label} className="relative min-w-0 cursor-pointer">
                  <input name={`${radioGroup}-direction`} type="radio" className="peer sr-only" checked={short === direction.value}
                    onChange={() => {
                      setShort(direction.value);
                      setValues({ ...values, margin: '' });
                      setResult(null);
                    }} />
                  <span className="grid min-h-12 place-items-center rounded-lg border border-primary/15 px-2 text-center text-sm font-semibold peer-checked:border-accent peer-checked:bg-accent/10 peer-checked:text-accent peer-focus-visible:ring-2 peer-focus-visible:ring-accent hover:bg-surface-1">{direction.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          {derivative && field('lot', 'Units per contract lot')}
          {needsMargin && field('margin', derivative ? 'Broker margin per lot (₹)' : 'Broker margin per share (₹)', '₹')}
        </div>

        <button type="submit" className={`${btnPrimary} min-h-12 w-full`}>Calculate Position Size</button>

        <div role="status" aria-atomic="true" className="empty:hidden">
          {result?.error && <p className="rounded-lg border border-danger/20 bg-danger/5 p-3 text-sm text-danger">{result.error}</p>}
          {result && !result.error && (
            <div className="border-t border-primary/10 pt-4">
              <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {[
                  ['Position size', derivative ? `${result.lots.toLocaleString('en-IN')} lots (${result.quantity.toLocaleString('en-IN')} units)` : `${result.quantity.toLocaleString('en-IN')} shares`],
                  ['Loss at stop', money.format(result.loss)],
                  ['Target price', money.format(result.target)],
                  ['Profit at target', money.format(result.reward)],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0">
                    <dt className="text-xs text-secondary">{label}</dt>
                    <dd className="mt-1 break-words font-semibold tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
              {!result.quantity && <p className="mt-3 text-sm text-secondary">One {derivative ? 'lot' : 'share'} exceeds your risk budget or available capital.</p>}
              <p className="mt-3 text-xs text-secondary">Estimates exclude fees and slippage.</p>
            </div>
          )}
        </div>
      </form>
    </section>
  );
}
