import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'framer-motion';
import { cn } from '../../lib/cn';
import { container } from './MarketingBits';

const lines = ['See what worked.', 'Know what to review.'].map(line => line.split(' '));

export default function LandingTagline() {
  const heading = useRef<HTMLHeadingElement>(null);
  const reducedMotion = useReducedMotion();
  const [highlighted, setHighlighted] = useState<number | null>(null);

  useEffect(() => {
    if (reducedMotion || !heading.current || !('IntersectionObserver' in window)) return;

    const words = Array.from(heading.current.querySelectorAll('[data-tagline-word]'));
    const observer = new IntersectionObserver(entries => {
      let lastVisible = -1;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        lastVisible = Math.max(lastVisible, words.indexOf(entry.target));
        observer.unobserve(entry.target);
      }
      setHighlighted(previous => Math.max(previous ?? 0, lastVisible + 1));
    }, { rootMargin: '0px 0px -4%', threshold: 0.5 });

    words.forEach(word => observer.observe(word));
    return () => observer.disconnect();
  }, [reducedMotion]);

  return (
    <section className="border-y border-primary/10 bg-surface py-16 text-center sm:py-24">
      <div className={container}>
        <h2 ref={heading} className="mx-auto max-w-2xl font-display text-3xl font-semibold tracking-tight text-primary sm:text-5xl">
          <span className="sr-only">{lines.flat().join(' ')}</span>
          {lines.map((line, lineIndex) => (
            <span key={line[0]} aria-hidden="true" className="block text-balance">
              {line.map((word, index) => {
                const position = lineIndex === 0 ? index : lines[0].length + index;
                return (
                  <span key={word} className="inline-block whitespace-pre">
                    {index > 0 && ' '}
                    <span
                      data-tagline-word
                      className={cn(
                        'motion-safe:transition-opacity motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.22,1,0.36,1)]',
                        highlighted !== null && position >= highlighted && 'motion-safe:opacity-40',
                      )}
                      style={{ transitionDelay: `${position * 35}ms` }}
                    >
                      {word}
                    </span>
                  </span>
                );
              })}
            </span>
          ))}
        </h2>
      </div>
    </section>
  );
}
