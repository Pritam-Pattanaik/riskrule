/**
 * Scroll-linked vertical depth carousel with damped rAF interpolation.
 * Geometry concept adapted from VengeanceUI (MIT License, Ashutoshx7).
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
  header?: ReactNode;
  footer?: ReactNode;
  slides: [Slide, Slide, Slide, ...Slide[]];
}

const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));

/** Quintic smootherstep with a centered dwell plateau around each integer slide index. */
function applyDwell(progress: number, maxIndex: number): number {
  const clamped = clamp(progress, 0, maxIndex);
  const index = Math.floor(clamped);
  if (index >= maxIndex) return maxIndex;
  const frac = clamped - index;
  const t = clamp((frac - 0.18) / 0.64, 0, 1);
  const eased = t * t * t * (t * (t * 6 - 15) + 10);
  return index + eased;
}

export default function CylinderCarousel({ label, header, footer, slides }: CylinderCarouselProps) {
  const [scrolling, setScrolling] = useState(false);
  const [active, setActive] = useState(0);
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const headerBox = useRef<HTMLDivElement>(null);
  const tabsBox = useRef<HTMLDivElement>(null);
  const footerBox = useRef<HTMLDivElement>(null);
  const progressBar = useRef<HTMLSpanElement>(null);
  const topInsetRef = useRef(84);
  const travelRef = useRef(0);
  const count = slides.length;

  useEffect(() => {
    const deck = track.current;
    const sticky = stage.current;
    const root = section.current;
    if (!deck || !sticky || !root || !window.ResizeObserver) return;

    const motion = window.matchMedia('(prefers-reduced-motion: no-preference)');
    const panels = Array.from(deck.children) as HTMLElement[];
    let frame = 0;

    function measure() {
      if (!deck || !sticky || !root) return;
      const tallestPanel = Math.max(...panels.map(panel => panel.offsetHeight));
      const headerHeight = headerBox.current?.offsetHeight ?? 0;
      const footerHeight = footerBox.current?.offsetHeight ?? 0;
      // Reserve fixed upper-bound space for the tab bar so enabling it never flips measure() back to false.
      const tabsHeight = Math.max(tabsBox.current ? tabsBox.current.offsetHeight + 20 : 0, 108);
      const chrome = Math.max(40, headerHeight + footerHeight + tabsHeight);
      const inset = Number.parseFloat(getComputedStyle(sticky).top) || 84;
      topInsetRef.current = inset;
      travelRef.current = Math.max(0, root.offsetHeight - sticky.offsetHeight);
      setScrolling(
        motion.matches &&
          window.innerWidth >= 640 &&
          tallestPanel + chrome + inset + 24 <= window.innerHeight,
      );
    }

    function queueMeasure() {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    }

    const observer = new ResizeObserver(queueMeasure);
    if (headerBox.current) observer.observe(headerBox.current);
    if (footerBox.current) observer.observe(footerBox.current);
    panels.forEach(panel => observer.observe(panel));
    window.addEventListener('resize', queueMeasure, { passive: true });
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
    const deck = track.current;
    if (!scrolling || !root || !sticky || !deck) return;

    const panels = Array.from(deck.children) as HTMLElement[];
    const maxIndex = count - 1;
    let frame = 0;
    let lastTime = performance.now();
    let lastActive = -1;

    const readRawProgress = () => {
      const travel = Math.max(1, root.offsetHeight - sticky.offsetHeight);
      travelRef.current = travel;
      const raw = clamp((topInsetRef.current - root.getBoundingClientRect().top) / travel, 0, 1);
      return raw * maxIndex;
    };

    let smoothed = readRawProgress();

    const applyVisuals = (visualProgress: number) => {
      for (let i = 0; i < panels.length; i++) {
        const offset = i - visualProgress;
        const abs = Math.abs(offset);
        panels[i].style.setProperty('--panel-offset', offset.toFixed(4));
        panels[i].style.setProperty('--panel-abs', abs.toFixed(4));
      }
      if (progressBar.current) {
        const ratio = clamp(visualProgress / Math.max(1, maxIndex), 0, 1);
        progressBar.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
      }
    };

    const tick = (now: number) => {
      frame = 0;
      const raw = readRawProgress();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Frame-rate-independent exponential smoothing for silky wheel/trackpad response
      const alpha = 1 - Math.exp(-15 * dt);
      smoothed += (raw - smoothed) * alpha;

      const settled = Math.abs(raw - smoothed) < 0.0005;
      if (settled) smoothed = raw;

      const visual = applyDwell(smoothed, maxIndex);
      applyVisuals(visual);

      const nearest = Math.round(raw);
      if (nearest !== lastActive) {
        lastActive = nearest;
        setActive(nearest);
      }

      if (!settled) {
        frame = requestAnimationFrame(tick);
      }
    };

    const queueTick = () => {
      if (!frame) {
        lastTime = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };

    // Sync initial state immediately so panels never flash stacked
    applyVisuals(applyDwell(smoothed, maxIndex));
    const initialNearest = Math.round(smoothed);
    lastActive = initialNearest;
    setActive(initialNearest);

    window.addEventListener('scroll', queueTick, { passive: true });
    window.addEventListener('resize', queueTick, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', queueTick);
      window.removeEventListener('resize', queueTick);
    };
  }, [count, scrolling]);

  const scrollToSlide = (index: number) => {
    const root = section.current;
    const sticky = stage.current;
    if (!root || !sticky) return;
    const travel = Math.max(0, root.offsetHeight - sticky.offsetHeight);
    if (travel <= 0) return;
    const rootDocTop = window.scrollY + root.getBoundingClientRect().top;
    const targetY = rootDocTop - topInsetRef.current + (index / Math.max(1, count - 1)) * travel;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({
      top: Math.max(0, targetY),
      behavior: reduce ? 'auto' : 'smooth',
    });
  };

  const current = scrolling ? active : 0;

  return (
    <section
      ref={section}
      aria-label={label}
      className="marketing-cylinder-story"
      data-scrolling={scrolling}
      style={{ '--cylinder-steps': count - 1 } as CSSProperties}
    >
      <div ref={stage} className="marketing-cylinder-stage">
        {header && <div ref={headerBox}>{header}</div>}

        {scrolling && (
          <div ref={tabsBox} className="mx-auto mb-5 max-w-3xl">
            <div
              role="tablist"
              aria-label={`${label} features`}
              className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2"
            >
              {slides.map(({ label: step, icon: Icon }, index) => {
                const isCurrent = current === index;
                return (
                  <button
                    key={step}
                    type="button"
                    role="tab"
                    aria-selected={isCurrent}
                    onClick={() => scrollToSlide(index)}
                    onKeyDown={(e) => {
                      if (e.key === 'ArrowRight') {
                        e.preventDefault();
                        scrollToSlide((index + 1) % count);
                      } else if (e.key === 'ArrowLeft') {
                        e.preventDefault();
                        scrollToSlide((index - 1 + count) % count);
                      }
                    }}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium outline-none transition-[background-color,border-color,color,box-shadow] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] focus-visible:ring-2 focus-visible:ring-accent sm:text-[13px]',
                      isCurrent
                        ? 'border-primary/15 bg-surface text-primary shadow-xs'
                        : 'border-transparent bg-transparent text-secondary hover:bg-surface/75 hover:text-primary',
                    )}
                  >
                    <Icon
                      size={14}
                      className={cn('transition-colors duration-200', isCurrent ? 'text-accent' : 'text-tertiary')}
                      aria-hidden="true"
                    />
                    <span>{step}</span>
                  </button>
                );
              })}
            </div>

            <div className="mx-auto mt-3 h-[2px] w-48 overflow-hidden rounded-full bg-primary/10" aria-hidden="true">
              <span
                ref={progressBar}
                className="block h-full w-full origin-left bg-accent will-change-transform"
                style={{ transform: 'scaleX(0)' }}
              />
            </div>
          </div>
        )}

        <div className="marketing-cylinder min-w-0">
          <div ref={track} className="marketing-cylinder-track">
            {slides.map(({ label: slideLabel, content }, index) => {
              const inactive = scrolling && current !== index;
              return (
                <div
                  key={slideLabel}
                  role="group"
                  aria-label={slideLabel}
                  aria-hidden={inactive || undefined}
                  {...{ inert: inactive ? '' : undefined }}
                  data-active={!inactive}
                  className="marketing-cylinder-panel min-w-0"
                >
                  {content}
                </div>
              );
            })}
          </div>
        </div>

        {footer && <div ref={footerBox}>{footer}</div>}
      </div>
    </section>
  );
}
