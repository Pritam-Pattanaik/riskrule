import { useState } from 'react';
import { Plus } from 'lucide-react';
import { container, h2Class } from './MarketingBits';
import { HOME_FAQ_HEADING, HOME_FAQS } from '../../lib/homeSeoContent';
import { Reveal } from '../ui/Motion';
import { cn } from '../../lib/cn';

export default function FAQSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section
      id="faq"
      className="scroll-mt-20 border-t border-primary/10 bg-surface py-16 sm:py-24"
      aria-label="Frequently asked questions"
    >
      <div className={container}>
        <Reveal>
          <header className="mx-auto mb-10 max-w-2xl text-center sm:mb-12">
            <h2 className={cn(h2Class, 'text-balance')}>{HOME_FAQ_HEADING}</h2>
          </header>
        </Reveal>

        <Reveal delay={0.08}>
          <div className="mx-auto max-w-3xl rounded-2xl border border-primary/10 bg-surface px-4 shadow-card sm:px-6">
            {HOME_FAQS.map((item, idx) => {
              const isOpen = openIdx === idx;
              const answerId = `faq-answer-${idx}`;
              return (
                <div key={item.question} className="border-b border-primary/10 last:border-b-0">
                  <button
                    type="button"
                    onClick={() => setOpenIdx(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    aria-controls={answerId}
                    className="flex min-h-14 w-full items-center justify-between gap-6 py-5 text-left outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <span className="text-[17px] font-medium leading-6 text-primary">{item.question}</span>
                    <Plus
                      size={18}
                      strokeWidth={2}
                      className={cn(
                        'shrink-0 text-tertiary transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
                        isOpen && 'rotate-45 text-accent',
                      )}
                      aria-hidden="true"
                    />
                  </button>
                  <div
                    id={answerId}
                    aria-hidden={!isOpen}
                    className={cn(
                      'grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
                      isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
                    )}
                  >
                    <div className="overflow-hidden">
                      <p className="max-w-2xl pb-6 text-pretty text-base text-secondary">{item.answer}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
