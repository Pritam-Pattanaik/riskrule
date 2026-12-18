import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { btnPrimary } from './MarketingBits';
import { HOME_FINAL_CTA_CONTENT } from '../../lib/homeSeoContent';
import { cn } from '../../lib/cn';

export default function FinalCTASection() {
  return (
    <section className="bg-surface px-5 pb-16 sm:px-8 sm:pb-24" aria-label="Get started">
      <div className="landing-close mx-auto max-w-[1200px] rounded-2xl border border-primary/10 px-6 py-12 text-center sm:px-14 sm:py-20">
        <h2 className="mx-auto max-w-2xl text-balance font-display text-3xl font-semibold tracking-tight text-white sm:text-5xl">
          {HOME_FINAL_CTA_CONTENT.heading}
        </h2>
        <div className="mx-auto mt-5 max-w-2xl space-y-4 text-pretty text-base text-slate-300 sm:text-lg">
          {HOME_FINAL_CTA_CONTENT.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
        <p className="mx-auto mt-6 max-w-2xl text-pretty text-base font-semibold text-white sm:text-lg">
          {HOME_FINAL_CTA_CONTENT.tagline}
        </p>
        <div className="mt-8">
          <Link to="/signup" className={cn(btnPrimary, 'h-12 px-6 text-base')}>
            {HOME_FINAL_CTA_CONTENT.cta}
            <ArrowRight size={17} strokeWidth={2} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
