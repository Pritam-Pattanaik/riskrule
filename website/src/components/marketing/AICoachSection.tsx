import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Shuffle } from 'lucide-react';
import { container, btnPrimary, SampleTag } from './MarketingBits';
import { cn } from '../../lib/cn';

const reviewQuestions = [
  'Where did I increase size after a losing trade?',
  'How did my setups perform after charges?',
  'Which trades came after my planned stop time?',
];

const sampleReviews = [
  { title: 'Position size after a stop', market: 'Nifty options', finding: 'The trade after your stop used twice the size in your plan.', followUp: 'Review the entry reason you wrote down and compare it with the sizing rule you set before the session.' },
  { title: 'Trading window', market: 'Bank Nifty options', finding: 'Two trades came after the end of the planned trading window.', followUp: 'Compare their net P&L after charges with the trades placed inside the window.' },
  { title: 'Setup expectancy', market: 'Intraday equity', finding: 'Pullback entries and opening-range breakouts had different net results in the sample ledger.', followUp: 'Group the trades by setup and compare net expectancy alongside the number of trades.' },
];
const reviewIndices = sampleReviews.map((_, index) => index);

/** Full-width ink band so the coach reads as a different room from the journal. */
export default function AICoachSection() {
  const [{ reviewIndex, remaining }, setReview] = useState({
    reviewIndex: 0,
    remaining: reviewIndices.slice(1),
  });

  function shuffleReview() {
    const available = remaining.length ? remaining : reviewIndices.filter(index => index !== reviewIndex);
    const nextIndex = available[Math.floor(Math.random() * available.length)];
    const round = remaining.length ? remaining : reviewIndices;
    setReview({ reviewIndex: nextIndex, remaining: round.filter(index => index !== nextIndex) });
  }

  return (
    <section id="ai-coach" className="ink relative scroll-mt-20 overflow-hidden py-16 sm:py-24" aria-label="AI coach">
      <div className="pointer-events-none absolute -left-32 top-10 h-80 w-80 rounded-full bg-[var(--brand-green)]/10 blur-[110px]" aria-hidden="true" />
      <div className={cn(container, 'relative')}>
        <header className="mx-auto mb-10 max-w-2xl text-center sm:mb-12">
          <h2 className="text-balance font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            Bring a better question to your session review
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-pretty text-base text-slate-300 sm:text-lg">
            Ask Lunar AI about a decision you want to understand. It uses your logged trades, journal, and rules as context.
          </p>
        </header>

        <div className="mx-auto grid max-w-5xl items-center gap-8 lg:grid-cols-2 lg:gap-16">
          <div className="text-center">
            <h3 className="text-lg font-semibold text-white">Start with one question</h3>
            <ul className="mx-auto mt-4 flex w-fit flex-col gap-3 text-left">
              {reviewQuestions.map(question => (
                <li key={question} className="flex items-start gap-3 text-base text-slate-200">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--brand-green)]/15 text-[#4ADE80]" aria-hidden="true">
                    <Check size={13} strokeWidth={3} />
                  </span>
                  {question}
                </li>
              ))}
            </ul>

            <div className="mt-6">
              <Link to="/ai-coach" className={btnPrimary}>
                Explore Lunar AI
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 shadow-[0_30px_80px_-40px_rgb(0_0_0/0.8)] sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b ink-line pb-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-white">
                <span className="h-2 w-2 rounded-full bg-[var(--brand-green)]" aria-hidden="true" />
                Lunar AI
              </p>
              <SampleTag onInk>Sample trade review</SampleTag>
            </div>

            <div role="status" aria-atomic="true" className="grid py-5">
              {sampleReviews.map((review, index) => (
                <div
                  key={review.title}
                  aria-hidden={reviewIndex !== index}
                  className={cn(
                    'col-start-1 row-start-1 motion-safe:transition-opacity motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]',
                    reviewIndex !== index && 'pointer-events-none select-none opacity-0',
                  )}
                >
                  <p className="text-xs text-slate-400">{review.market}</p>
                  <h3 className="mt-1 text-lg font-semibold text-white">{review.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-200">{review.finding}</p>
                  <p className="mt-4 border-t ink-line pt-3 text-sm leading-6 text-slate-300">{review.followUp}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border-t ink-line pt-3">
              <span className="text-xs tabular-nums text-slate-400">Sample {reviewIndex + 1} of {sampleReviews.length}</span>
              <button type="button" onClick={shuffleReview} className="inline-flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-white hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-[#4ADE80] active:bg-white/15">
                <Shuffle size={15} aria-hidden="true" /> Shuffle review
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
