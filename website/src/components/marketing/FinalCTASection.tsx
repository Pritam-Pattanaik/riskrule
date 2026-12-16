import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { btnPrimary, journalSignupLabel } from './MarketingBits';
import { cn } from '../../lib/cn';

export default function FinalCTASection() {
  return (
    <section className="px-5 pb-16 sm:px-8 sm:pb-24" aria-label="Get started">
      <div className="landing-close mx-auto max-w-[1200px] rounded-2xl border border-primary/10 px-6 py-12 text-center sm:px-14 sm:py-20">
          <h2 className="mx-auto max-w-2xl text-balance font-display text-4xl font-semibold tracking-tight text-white sm:text-5xl">
            Give your next trading session a starting point
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-pretty text-base text-slate-300 sm:text-lg">
            Bring in your last session. Check the fills against your plan and decide what you want to review before the next open.
          </p>
          <div className="mt-8">
            <Link to="/signup" className={cn(btnPrimary, 'h-12 px-6 text-base')}>
              {journalSignupLabel}
              <ArrowRight size={17} strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
          <p className="mt-3 text-sm text-slate-300">Free plan. No credit card needed.</p>
      </div>
    </section>
  );
}
