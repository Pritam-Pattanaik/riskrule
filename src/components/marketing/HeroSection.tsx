import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChartNoAxesCombined } from 'lucide-react';
import SessionReviewPreview from './SessionReviewPreview';
import { btnPrimary, container, journalSignupLabel } from './MarketingBits';
import { cn } from '../../lib/cn';

const topics = [
  {
    phrase: 'your trading results',
    message: 'Import your fills, see what you kept after charges, and review what moved the result.',
  },
  {
    phrase: 'your best setups',
    message: 'Tag your entries by setup. Compare net P&L and expectancy across the trades you actually took.',
  },
  {
    phrase: 'your biggest losses',
    message: 'Review what happened around your daily loss limit, trade count, and planned trading hours.',
  },
] as const;

export default function HeroSection() {
  const copy = useRef<HTMLDivElement>(null);
  const [inView, setInView] = useState(true);

  useEffect(() => {
    if (!copy.current || !('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0 },
    );
    observer.observe(copy.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section aria-labelledby="landing-title">
      <div className={cn(container, 'pb-10 pt-10 sm:pb-16 sm:pt-12')}>
        <div className="text-center">
          <p className="inline-flex items-center gap-2 text-sm font-medium text-accent">
            <ChartNoAxesCombined size={16} aria-hidden="true" />
            Trading journal and analytics
          </p>

          <div ref={copy} className="hero-loop mx-auto max-w-2xl" data-playing={inView}>
            <h1 id="landing-title" aria-label="See what shapes your trading results" className="mt-4 text-balance font-display text-2xl font-semibold tracking-[-0.045em] min-[360px]:text-3xl min-[390px]:text-4xl sm:text-6xl">
              <span aria-hidden="true" className="block">See what shapes</span>
              <span aria-hidden="true" className="mt-1 grid justify-items-center overflow-hidden px-1 pb-1 text-accent sm:pb-2">
                {topics.map(({ phrase }) => <span key={phrase} className="hero-loop-item col-start-1 row-start-1">{phrase}</span>)}
              </span>
            </h1>
            <p className="sr-only">Import your fills, review net P&amp;L after charges, compare setups, and check trades against your rules.</p>
            <div aria-hidden="true" className="mx-auto mt-3 grid max-w-xl overflow-hidden text-pretty text-base text-secondary sm:text-lg">
              {topics.map(({ phrase, message }) => <p key={phrase} className="hero-loop-item col-start-1 row-start-1">{message}</p>)}
            </div>
          </div>

          <div className="mt-6">
            <Link to="/signup" className={cn(btnPrimary, 'h-12 px-5 text-base')}>
              {journalSignupLabel}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <p className="mt-3 text-sm text-secondary">Free plan. No credit card needed.</p>
          <nav aria-label="Institute access" className="mt-3 flex flex-wrap items-center justify-center gap-x-4 text-sm font-semibold text-accent">
            <Link to="/org/login" className="inline-flex min-h-11 items-center rounded-lg hover:underline">Institute sign in</Link>
            <Link to="/org/signup" className="inline-flex min-h-11 items-center rounded-lg hover:underline">Register an institute</Link>
          </nav>
        </div>

        <div className="mt-8 sm:mt-10">
          <SessionReviewPreview />
        </div>
      </div>
    </section>
  );
}
