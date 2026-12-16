import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Plus } from 'lucide-react';
import { container, textLink, h2Class } from './MarketingBits';
import { cn } from '../../lib/cn';

const faqs = [
  {
    q: 'Which brokers can I connect to RiskRule?',
    a: 'RiskRule supports trade imports from Dhan, Angel One, and Delta Exchange.',
  },
  {
    q: 'Can I start without connecting a broker?',
    a: 'Yes. Add trades by hand to start your journal, then connect a supported broker when you’re ready.',
  },
  {
    q: 'Where can I see P&L after charges?',
    a: 'Open the trade ledger to see charges and net P&L alongside the entry and exit for each closed trade.',
  },
  {
    q: 'How does RiskRule track my daily loss limit?',
    a: 'Enter a daily loss limit under Trading rules. The dashboard compares it with realized P&L from the trades in your journal.',
  },
  {
    q: 'Can RiskRule place orders for me?',
    a: 'Broker connections bring trade history into your journal. Order placement stays in your broker’s trading platform.',
  },
  {
    q: 'What does Lunar AI use in a review?',
    a: 'Lunar AI can use your recorded trades, journal notes, and trading rules to help you examine a decision or pattern you ask about.',
  },
  {
    q: 'Is the trading session on this page real?',
    a: 'The session replay, workspace, and Lunar AI examples use sample trades so you can explore a review before adding your own.',
  },
  {
    q: 'Do I need a card to start?',
    a: 'No card is required for Starter. Pick a paid plan when you want a higher Lunar AI chat allowance.',
  },
];

export default function FAQSection() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  return (
    <section id="faq" className="scroll-mt-20 py-16 sm:py-24" aria-label="Frequently asked questions">
      <div className={container}>

        <header className="mx-auto mb-10 max-w-2xl text-center sm:mb-12">
          <h2 className={cn(h2Class, 'text-balance')}>Before you start your journal</h2>
          <p className="mt-4 text-pretty text-base text-secondary sm:text-lg">
            How imports, trading rules, and session reviews fit together.
          </p>
        </header>

        <div className="mx-auto max-w-3xl rounded-2xl border border-primary/10 bg-surface px-4 shadow-card sm:px-6">
          {faqs.map((item, idx) => {
            const isOpen = openIdx === idx;
            const answerId = `faq-answer-${idx}`;
            return (
              <div key={item.q} className="border-b border-primary/10 last:border-b-0">
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  aria-controls={answerId}
                  className="flex min-h-14 w-full items-center justify-between gap-6 py-5 text-left outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span className="text-[17px] font-medium leading-6 text-primary">{item.q}</span>
                  <Plus
                    size={18}
                    strokeWidth={2}
                    className={cn('shrink-0 text-tertiary transition-transform duration-200', isOpen && 'rotate-45 text-accent')}
                    aria-hidden="true"
                  />
                </button>
                <div
                  id={answerId}
                  hidden={!isOpen}
                >
                  <p className="max-w-2xl pb-6 text-pretty text-base text-secondary">{item.a}</p>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-6 text-center">
          <Link to="/faq" className={textLink}>
            Read the full FAQ
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}
