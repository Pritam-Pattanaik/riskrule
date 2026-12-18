import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { btnPrimary, container } from './MarketingBits';
import { HOME_HERO_CONTENT } from '../../lib/homeSeoContent';
import { cn } from '../../lib/cn';

export default function HeroSection() {
  return (
    <section aria-labelledby="landing-title">
      <div className={cn(container, 'py-14 sm:py-20 lg:py-24')}>
        <div className="mx-auto max-w-3xl text-center">
          <h1
            id="landing-title"
            className="text-balance font-display text-3xl font-bold leading-[1.1] tracking-[-0.035em] text-primary sm:text-5xl lg:text-[56px]"
          >
            {HOME_HERO_CONTENT.heading}
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-pretty text-base leading-7 text-secondary sm:text-lg sm:leading-8">
            RiskRule is an <strong className="font-semibold text-primary">AI-powered trading journal</strong> and{' '}
            <strong className="font-semibold text-primary">trading risk management software in India</strong> designed to
            help traders analyse performance, monitor trading behaviour and enforce predefined trading rules. With
            intelligent trade-blocking controls and Lunar AI coaching, RiskRule helps you stay accountable to your
            trading plan. Track every trade, analyse your trading patterns, set personal risk limits and prevent further
            trading when your predefined rules are breached.
          </p>

          <div className="mt-8 flex justify-center">
            <Link to="/signup" className={cn(btnPrimary, 'h-12 px-6 text-base')}>
              {HOME_HERO_CONTENT.cta}
              <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
