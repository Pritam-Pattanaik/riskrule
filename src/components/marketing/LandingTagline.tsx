import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'framer-motion';
import { container } from './MarketingBits';

const lines = ['See what worked.', 'Know what to review.'].map(line => line.split(' '));

export default function LandingTagline() {
  const heading = useRef<HTMLHeadingElement>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const el = heading.current;
    if (!el) return;

    const words = Array.from(el.querySelectorAll<HTMLElement>('[data-tagline-word]'));
    if (!words.length) return;

    if (reducedMotion || !('IntersectionObserver' in window)) {
      words.forEach(word => {
        word.dataset.lit = 'true';
      });
      return;
    }

    let maxLit = 0;
    let frame = 0;
    let inView = false;

    const evaluate = () => {
      frame = 0;
      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const startY = vh * 0.86;
      const endY = vh * 0.44;
      const progress = Math.min(1, Math.max(0, (startY - rect.top) / Math.max(1, startY - endY)));
      const targetLit = progress >= 0.96 ? words.length : Math.floor(progress * (words.length + 0.35));

      if (targetLit > maxLit) {
        for (let i = maxLit; i < targetLit; i++) {
          words[i].dataset.lit = 'true';
        }
        maxLit = targetLit;
      }

      if (maxLit >= words.length) {
        teardownScroll();
      }
    };

    const queueEvaluate = () => {
      if (!frame && maxLit < words.length) {
        frame = requestAnimationFrame(evaluate);
      }
    };

    const teardownScroll = () => {
      window.removeEventListener('scroll', queueEvaluate);
      window.removeEventListener('resize', queueEvaluate);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        if (inView && maxLit < words.length) {
          window.addEventListener('scroll', queueEvaluate, { passive: true });
          window.addEventListener('resize', queueEvaluate, { passive: true });
          queueEvaluate();
        } else {
          teardownScroll();
        }
      },
      { rootMargin: '120px 0px 120px 0px' },
    );

    observer.observe(el);
    evaluate();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      teardownScroll();
    };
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
                  <span key={`${lineIndex}-${word}`} className="inline-block whitespace-pre">
                    {index > 0 && ' '}
                    <span
                      data-tagline-word
                      data-lit={reducedMotion ? 'true' : undefined}
                      className="tagline-word"
                      style={{ transitionDelay: `${Math.min(position * 22, 110)}ms` }}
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
