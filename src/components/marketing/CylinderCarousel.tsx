/**
 * Cylinder geometry adapted from VengeanceUI by Ashutoshx7.
 * https://github.com/Ashutoshx7/VengeanceUI/blob/main/src/components/ui/cylinder-carousel.tsx
 *
 * MIT License
 * Copyright (c) 2025-2026 Ashutoshx7
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '../../lib/cn';

interface Slide {
  label: string;
  icon: LucideIcon;
  content: ReactNode;
}

interface CylinderCarouselProps {
  label: string;
  slides: [Slide, Slide, Slide, ...Slide[]];
}

export default function CylinderCarousel({ label, slides }: CylinderCarouselProps) {
  const [scrolling, setScrolling] = useState(false);
  const [active, setActive] = useState(0);
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const count = slides.length;

  useEffect(() => {
    const deck = track.current;
    const sticky = stage.current;
    if (!deck || !sticky || !window.ResizeObserver || !CSS.supports('width', '1cqw')
      || !CSS.supports('width', 'calc(1px / tan(0.125turn))')) return;

    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
    const panels = Array.from(deck.children) as HTMLElement[];
    let frame = 0;

    function measure() {
      if (!deck || !sticky) return;
      const tallestPanel = Math.max(...panels.map(panel => panel.offsetHeight));
      const chrome = Math.max(40, sticky.offsetHeight - deck.offsetHeight);
      const inset = Number.parseFloat(getComputedStyle(sticky).top);
      setScrolling(motion.matches && tallestPanel + chrome + inset + 16 <= window.innerHeight);
    }

    function queueMeasure() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    }

    const observer = new ResizeObserver(queueMeasure);
    observer.observe(sticky);
    panels.forEach(panel => observer.observe(panel));
    window.addEventListener('resize', queueMeasure);
    motion.addEventListener('change', queueMeasure);
    measure();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', queueMeasure);
      motion.removeEventListener('change', queueMeasure);
    };
  }, []);

  useEffect(() => {
    const root = section.current;
    const sticky = stage.current;
    if (!scrolling || !root || !sticky) return;
    let frame = 0;
    let last = -1;

    const update = () => {
      frame = 0;
      const travel = root.offsetHeight - sticky.offsetHeight;
      if (travel <= 0) return;
      const top = Number.parseFloat(getComputedStyle(sticky).top);
      const progress = Math.min(1, Math.max(0, (top - root.getBoundingClientRect().top) / travel));
      const index = Math.round(progress * (count - 1));
      if (index === last) return;
      last = index;
      setActive(index);
    };
    const queueUpdate = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    window.addEventListener('scroll', queueUpdate, { passive: true });
    window.addEventListener('resize', queueUpdate);
    update();

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', queueUpdate);
      window.removeEventListener('resize', queueUpdate);
    };
  }, [count, scrolling]);

  const current = scrolling ? active : 0;
  const CurrentIcon = slides[current].icon;
  return (
    <section
      ref={section} aria-label={label} className="marketing-cylinder-story" data-scrolling={scrolling}
      style={{ '--cylinder-steps': count - 1 } as CSSProperties}
    >
      <div ref={stage} className="marketing-cylinder-stage">
        {scrolling && (
          <div className="mb-3 flex items-center justify-center gap-3 text-xs sm:text-sm" aria-hidden="true">
            <span className="flex items-center gap-1.5 font-medium text-primary">
              <CurrentIcon size={15} className="text-accent" />{slides[current].label}
            </span>
            <div className="flex gap-1.5">
              {slides.map(({ label: step }, index) => (
                <span key={step} className={cn('h-1 w-3 rounded-full', current === index ? 'bg-accent' : 'bg-primary/15')} />
              ))}
            </div>
          </div>
        )}
        <div className="marketing-cylinder min-w-0" style={{ '--cylinder-step': `${1 / count}turn`, '--cylinder-spin': `${-current / count}turn` } as CSSProperties}>
          <div ref={track} className="marketing-cylinder-track">
            {slides.map(({ label: slideLabel, content }, index) => {
              const inactive = scrolling && current !== index;
              return (
                <div
                  key={slideLabel} role="group" aria-label={slideLabel} aria-hidden={inactive || undefined}
                  {...{ inert: inactive ? '' : undefined }}
                  data-active={!inactive}
                  className="marketing-cylinder-panel min-w-0"
                  style={{ '--cylinder-face': `${index / count}turn` } as CSSProperties}
                >
                  {content}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
