import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { btnPrimary } from './MarketingBits';
import { HOME_FINAL_CTA_CONTENT } from '../../lib/homeSeoContent';
import { Reveal } from '../ui/Motion';
import { cn } from '../../lib/cn';

const taglineWords = HOME_FINAL_CTA_CONTENT.tagline.split(' ');

export default function FinalCTASection() {
  const taglineRef = useRef<HTMLParagraphElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const el = taglineRef.current;
    if (!el) return;
    const words = Array.from(el.querySelectorAll<HTMLElement>('[data-tagline-word]'));
    if (!words.length) return;

    if (reducedMotion || !('IntersectionObserver' in window)) {
      words.forEach((word) => {
        word.dataset.lit = 'true';
      });
      return;
    }

    let litCount = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && litCount === 0) {
          words.forEach((word, index) => {
            window.setTimeout(() => {
              word.dataset.lit = 'true';
            }, index * 45);
          });
          litCount = words.length;
          observer.disconnect();
        }
      },
      { threshold: 0.35 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [reducedMotion]);

  return (
    <section className="bg-surface px-5 pb-16 sm:px-8 sm:pb-24" aria-label="Get started">
      <Reveal>
        <div className="landing-close relative mx-auto max-w-[1200px] overflow-hidden rounded-2xl border border-primary/10 px-6 py-12 text-center sm:px-14 sm:py-20">
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <div className="floor-grid floor-grid-ink opacity-50" />
            <div className="absolute left-1/2 top-0 h-56 w-96 -translate-x-1/2 rounded-full bg-[var(--brand-green)]/15 blur-[90px]" />
          </div>

          <div className="relative">
            <h2 className="mx-auto max-w-2xl text-balance font-display text-3xl font-semibold tracking-tight text-white sm:text-5xl">
              {HOME_FINAL_CTA_CONTENT.heading}
            </h2>
            <div className="mx-auto mt-5 max-w-2xl space-y-4 text-pretty text-base text-slate-300 sm:text-lg">
              {HOME_FINAL_CTA_CONTENT.paragraphs.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>
            <p
              ref={taglineRef}
              className="mx-auto mt-6 max-w-2xl text-pretty text-base font-semibold text-white sm:text-lg"
            >
              <span className="sr-only">{HOME_FINAL_CTA_CONTENT.tagline}</span>
              <span aria-hidden="true">
                {taglineWords.map((word, index) => (
                  <span key={`${index}-${word}`} className="inline-block whitespace-pre">
                    {index > 0 && ' '}
                    <span
                      data-tagline-word
                      data-lit={reducedMotion ? 'true' : undefined}
                      className="tagline-word"
                    >
                      {word}
                    </span>
                  </span>
                ))}
              </span>
            </p>
            <div className="mt-8">
              <Link to="/signup" className={cn(btnPrimary, 'group h-12 px-6 text-base')}>
                {HOME_FINAL_CTA_CONTENT.cta}
                <ArrowRight
                  size={17}
                  strokeWidth={2}
                  aria-hidden="true"
                  className="transition-transform duration-200 group-hover:translate-x-0.5"
                />
              </Link>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
