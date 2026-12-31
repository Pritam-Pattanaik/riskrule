import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Brain,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  FileText,
  HelpCircle,
  Link2,
  List,
  Plus,
  Scale,
  ShieldCheck,
  Target,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { btnPrimary, btnSecondary, container } from '../../components/marketing/MarketingBits';
import {
  WHAT_IS_TRADING_JOURNAL_CANONICAL,
  WHAT_IS_TRADING_JOURNAL_FAQS,
  WHAT_IS_TRADING_JOURNAL_IMAGE_ALT,
  WHAT_IS_TRADING_JOURNAL_IMAGE_PATH,
  WHAT_IS_TRADING_JOURNAL_META,
  WHAT_IS_TRADING_JOURNAL_SLUG,
} from '../../lib/blogPosts';
import { cn } from '../../lib/cn';

const tocItems = [
  { id: 'about-riskrule', label: 'About RiskRule' },
  { id: 'what-is-a-trading-journal', label: 'What Is a Trading Journal?' },
  { id: 'why-important', label: 'Why It Is Important' },
  { id: 'what-to-record', label: 'What to Record' },
  { id: 'how-to-track', label: 'How to Track Performance' },
  { id: 'trading-analytics-software', label: 'Trading Analytics Software' },
  { id: 'how-riskrule-helps', label: 'How RiskRule Helps' },
  { id: 'journal-vs-spreadsheet', label: 'Journal vs Spreadsheet' },
  { id: 'faq', label: 'Frequently Asked Questions' },
  { id: 'build-better-habits', label: 'Build Better Trading Habits' },
] as const;

const journalBenefits: readonly string[] = [
  'Recording and organising trading activity.',
  'Monitoring profit and loss over different periods.',
  'Evaluating strategies and trading setups.',
  'Identifying emotional and impulsive trading decisions.',
  'Understanding risk exposure and position sizing.',
  'Measuring consistency and trading discipline.',
];

const behaviourPitfalls: readonly string[] = [
  'Increasing position size after a loss.',
  'Taking trades without following a planned setup.',
  'Overtrading after a profitable session.',
  'Entering positions due to fear of missing out (FOMO).',
  'Moving stop-loss levels without a predefined reason.',
  'Continuing to trade when emotionally frustrated.',
];

const journalRecordRows: readonly [string, string][] = [
  ['Trade date and time', 'Helps identify performance patterns across sessions.'],
  ['Instrument or stock', 'Shows which instruments contribute to results.'],
  ['Entry and exit price', 'Records the actual execution levels.'],
  ['Position size', 'Helps evaluate exposure and sizing decisions.'],
  ['Stop-loss and target', 'Provides context for risk management.'],
  ['Trading strategy or setup', 'Helps compare different trading approaches.'],
  ['Profit or loss', 'Measures the financial outcome.'],
  ['Risk-to-reward ratio', 'Evaluates the relationship between potential risk and reward.'],
  ['Emotional state', 'Helps identify emotional or impulsive decisions.'],
  ['Trade notes and screenshots', 'Preserve the reasoning and context behind a trade.'],
];

const analyticsFunctions: readonly { label: string; description: string }[] = [
  {
    label: 'Performance dashboards:',
    description:
      'View important metrics such as profit and loss, win rate, drawdown and trading performance over selected periods.',
  },
  {
    label: 'Trade categorisation:',
    description:
      'Group trades by strategy, instrument, trading session or other relevant parameters to compare results.',
  },
  {
    label: 'Risk analysis:',
    description:
      'Review position sizing, risk-to-reward ratios and exposure to understand how risk affects overall performance.',
  },
  {
    label: 'Behavioural insights:',
    description:
      'Identify recurring patterns such as revenge trading, excessive trading and inconsistent rule-following.',
  },
  {
    label: 'Historical performance reviews:',
    description:
      'Compare results across different periods to understand whether trading habits and strategies are improving.',
  },
];

const comparisonRows: readonly [string, string, string][] = [
  ['Trade recording', 'Manual entry', 'Structured entry and supported imports'],
  ['Profit and loss tracking', 'Requires formulas', 'Can be calculated automatically'],
  ['Performance analysis', 'Manual calculations', 'Built-in analytics, depending on platform'],
  ['Mistake tracking', 'Manual notes', 'Structured tags and behavioural insights, depending on platform'],
  ['Historical review', 'Requires manual organisation', 'Searchable records and dashboards'],
  ['Risk management', 'Requires manual monitoring', 'May include configurable risk controls'],
];

const consecutiveLossSteps: readonly {
  lead: string;
  body: string;
  dotClass: string;
  labelClass: string;
}[] = [
  {
    lead: 'First losing trade:',
    body: 'The loss is recorded.',
    dotClass: 'border-[#4ADE80] bg-surface',
    labelClass: 'text-primary',
  },
  {
    lead: 'Second consecutive losing trade:',
    body: 'RiskRule issues a warning to make the trader aware of the losing streak.',
    dotClass: 'border-amber-500 bg-amber-500/20',
    labelClass: 'text-amber-800 dark:text-amber-300',
  },
  {
    lead: 'Third trade:',
    body: 'The trader is allowed to proceed.',
    dotClass: 'border-primary/35 bg-surface-1',
    labelClass: 'text-primary',
  },
  {
    lead: 'After the third trade closes at a loss:',
    body: 'The configured rule triggers a trading restriction for the remainder of that trading session.',
    dotClass: 'border-[var(--brand-red)] bg-[var(--brand-red)]/20',
    labelClass: 'text-danger',
  },
  {
    lead: 'Next eligible session:',
    body: 'Trading can resume according to the configured rules.',
    dotClass: 'border-[var(--brand-green)] bg-[var(--brand-green)]/20',
    labelClass: 'text-accent',
  },
];

const h2Style =
  'mt-2.5 font-display text-[26px] font-bold leading-[1.16] tracking-[-0.025em] text-primary sm:text-[31px]';
const h3Style =
  'font-display text-[19px] font-semibold leading-[1.3] tracking-[-0.015em] text-primary sm:text-[20.5px]';
const pStyle = 'text-[16.5px] leading-[1.82] text-secondary sm:text-[17px]';
const inlineLinkStyle =
  'font-medium text-accent underline decoration-[var(--brand-green)]/45 underline-offset-4 transition-colors hover:text-accent-hover hover:decoration-accent';
const sectionDividerStyle = 'scroll-mt-24 border-t border-primary/[0.08] pt-10 sm:pt-12';

function SectionEyebrow({ number }: { number: string }) {
  return (
    <span
      aria-hidden="true"
      className="inline-flex h-6 items-center gap-1.5 rounded-full border border-[#22C55E]/25 bg-[#E6F9EE] px-2.5 font-mono text-[11px] font-bold tracking-[0.08em] text-[#047857]"
    >
      {number}
    </span>
  );
}

function MetricHeading({
  icon: Icon,
  children,
}: {
  icon: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3.5">
      <span
        aria-hidden="true"
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#22C55E]/25 bg-[#E6F9EE] text-[#0E9F6E] shadow-xs"
      >
        <Icon size={18} strokeWidth={1.85} />
      </span>
      <h3 className={h3Style}>{children}</h3>
    </div>
  );
}

export default function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const [openFaqIndices, setOpenFaqIndices] = useState<number[]>([0]);
  const [activeSection, setActiveSection] = useState<string>(tocItems[0].id);
  const [readingProgress, setReadingProgress] = useState(0);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const isTargetPost = slug === WHAT_IS_TRADING_JOURNAL_SLUG;

  // Reading progress indicator
  useEffect(() => {
    if (!isTargetPost || typeof window === 'undefined') return;
    let rafId = 0;
    const updateProgress = () => {
      rafId = 0;
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const next = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
      setReadingProgress(next);
    };
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateProgress);
    };
    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [isTargetPost]);

  // Active Table of Contents highlighting via IntersectionObserver
  useEffect(() => {
    if (!isTargetPost || typeof window === 'undefined' || !('IntersectionObserver' in window)) return;
    const sections = tocItems
      .map(item => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));
    if (sections.length === 0) return;

    const observer = new IntersectionObserver(
      entries => {
        const visible = entries
          .filter(entry => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: '-96px 0px -65% 0px', threshold: 0 },
    );

    sections.forEach(section => observer.observe(section));
    return () => observer.disconnect();
  }, [isTargetPost]);

  // Reset copied state after brief confirmation
  useEffect(() => {
    if (!copiedLink || typeof window === 'undefined') return;
    const timer = window.setTimeout(() => setCopiedLink(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedLink]);

  if (!isTargetPost) {
    return <Navigate to="/blog" replace />;
  }

  const allFaqsExpanded = openFaqIndices.length === WHAT_IS_TRADING_JOURNAL_FAQS.length;
  const roundedProgress = Math.round(readingProgress);

  const toggleFaq = (idx: number) => {
    setOpenFaqIndices(prev =>
      prev.includes(idx) ? prev.filter(item => item !== idx) : [...prev, idx],
    );
  };

  const toggleAllFaqs = () => {
    setOpenFaqIndices(
      allFaqsExpanded ? [] : WHAT_IS_TRADING_JOURNAL_FAQS.map((_, idx) => idx),
    );
  };

  const handleCopyLink = async () => {
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(WHAT_IS_TRADING_JOURNAL_CANONICAL);
        setCopiedLink(true);
      }
    } catch {
      // Ignore clipboard permission errors cleanly
    }
  };

  const scrollToTop = () => {
    if (typeof window === 'undefined') return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  };

  return (
    <div className="w-full bg-canvas text-primary">
      {/* Subtle fixed reading progress bar below h-16 marketing header */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-16 z-40 h-[2.5px] bg-transparent"
      >
        <div
          className="h-full origin-left bg-gradient-to-r from-[#047857] via-[#0E9F6E] to-[#22C55E] transition-[width] duration-75 motion-reduce:transition-none"
          style={{ width: `${readingProgress}%` }}
        />
      </div>

      <article className="pb-16 sm:pb-24">
        {/* Compact Above-the-Fold 2-Column Editorial Hero */}
        <div className="relative overflow-hidden border-b border-primary/[0.08] bg-gradient-to-br from-[#F9FCFA] via-[#F2FBF6] to-[#E6F8EE]">
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
            <div className="absolute -right-24 -top-24 h-[26rem] w-[34rem] rounded-full bg-[#4ADE80]/[0.18] blur-[110px]" />
            <div className="absolute bottom-[-6rem] left-[10%] h-[18rem] w-[24rem] rounded-full bg-white/75 blur-[90px]" />
          </div>

          <div className={cn(container, 'relative pb-10 pt-7 sm:pb-12 sm:pt-9 lg:pb-12 lg:pt-10')}>
            <div className="mx-auto max-w-[1120px]">
              <nav
                aria-label="Breadcrumb"
                className="mb-5 flex flex-wrap items-center gap-1.5 text-[13px] text-tertiary"
              >
                <Link to="/" className="rounded transition-colors hover:text-accent">
                  Home
                </Link>
                <ChevronRight size={14} aria-hidden="true" />
                <Link to="/blog" className="rounded transition-colors hover:text-accent">
                  Blog
                </Link>
                <ChevronRight size={14} aria-hidden="true" />
                <span className="font-medium text-secondary">
                  {WHAT_IS_TRADING_JOURNAL_META.articleSection}
                </span>
              </nav>

              <div className="grid items-center gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10">
                <header>
                  {/* Clean single-line metadata row */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13.5px] text-secondary">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#22C55E]/25 bg-[#E6F9EE] px-3 py-0.5 text-[12px] font-semibold text-[#047857]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand-green)]" aria-hidden="true" />
                      {WHAT_IS_TRADING_JOURNAL_META.articleSection}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar size={14} className="text-tertiary" aria-hidden="true" />
                      <time dateTime={WHAT_IS_TRADING_JOURNAL_META.publishedDate}>
                        {WHAT_IS_TRADING_JOURNAL_META.publishedLabel}
                      </time>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock size={14} className="text-tertiary" aria-hidden="true" />
                      {WHAT_IS_TRADING_JOURNAL_META.readTime}
                    </span>
                    <span className="inline-flex items-center gap-2">
                      <span
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#22C55E]/30 bg-[#0B1C18] font-mono text-[9.5px] font-bold text-[#86EFAC]"
                        aria-hidden="true"
                      >
                        RR
                      </span>
                      <span className="font-medium text-primary/85">By {WHAT_IS_TRADING_JOURNAL_META.author}</span>
                    </span>
                  </div>

                  <h1 className="mt-4 text-balance font-display text-[30px] font-bold leading-[1.09] tracking-[-0.032em] text-primary sm:text-[38px] lg:text-[44px]">
                    {WHAT_IS_TRADING_JOURNAL_META.headline}
                  </h1>

                  {/* Guide highlights + quick jump */}
                  <div className="mt-6 flex flex-wrap items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className="inline-flex items-center gap-1.5 rounded-full border border-primary/10 bg-white/90 px-3 py-1 text-[12px] font-medium text-primary/80 shadow-xs"
                    >
                      <FileText size={13} className="text-[#0E9F6E]" />2 Reference Tables
                    </span>
                    <span
                      aria-hidden="true"
                      className="inline-flex items-center gap-1.5 rounded-full border border-primary/10 bg-white/90 px-3 py-1 text-[12px] font-medium text-primary/80 shadow-xs"
                    >
                      <HelpCircle size={13} className="text-[#0E9F6E]" />7 FAQs
                    </span>
                    <span
                      aria-hidden="true"
                      className="inline-flex items-center gap-1.5 rounded-full border border-primary/10 bg-white/90 px-3 py-1 text-[12px] font-medium text-primary/80 shadow-xs"
                    >
                      <ShieldCheck size={13} className="text-[#0E9F6E]" />
                      Risk Discipline
                    </span>
                    <a
                      href="#faq"
                      className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[12.5px] font-semibold text-[#047857] transition-colors hover:text-[#065f46]"
                    >
                      Jump to FAQs
                      <ArrowDown size={13} aria-hidden="true" />
                    </a>
                  </div>
                </header>

                <figure className="relative mx-auto w-full max-w-[520px] lg:max-w-none">
                  <div className="overflow-hidden rounded-[22px] border border-primary/10 bg-white p-2 shadow-[0_24px_60px_-20px_rgba(34,197,94,0.28),0_4px_20px_-6px_rgba(15,23,42,0.08)]">
                    <img
                      src={WHAT_IS_TRADING_JOURNAL_IMAGE_PATH}
                      alt={WHAT_IS_TRADING_JOURNAL_IMAGE_ALT}
                      width={1200}
                      height={630}
                      loading="eager"
                      decoding="async"
                      className="aspect-[1200/630] w-full rounded-[15px] bg-surface-1 object-cover"
                    />
                  </div>
                </figure>
              </div>
            </div>
          </div>
        </div>

        {/* Main Reading View + Sticky Desktop Sidebar */}
        <div className={cn(container, 'mt-10 sm:mt-14')}>
          <div className="mx-auto grid max-w-[1120px] gap-10 lg:grid-cols-[minmax(0,1fr)_272px] lg:items-start lg:gap-12">
            <div className="min-w-0 max-w-[720px] space-y-11 sm:space-y-12">
              {/* Mobile / Tablet Quick Jump Card */}
              <div className="rounded-2xl border border-primary/10 bg-white shadow-xs lg:hidden">
                <button
                  type="button"
                  onClick={() => setMobileTocOpen(prev => !prev)}
                  aria-expanded={mobileTocOpen}
                  aria-controls="mobile-blog-toc"
                  className="flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left text-[14px] font-semibold text-primary outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span className="inline-flex items-center gap-2">
                    <List size={16} className="text-accent" aria-hidden="true" />
                    On this page
                  </span>
                  <ChevronDown
                    size={16}
                    aria-hidden="true"
                    className={cn(
                      'text-tertiary transition-transform duration-200',
                      mobileTocOpen && 'rotate-180 text-accent',
                    )}
                  />
                </button>
                <div
                  id="mobile-blog-toc"
                  className={cn(
                    'grid transition-[grid-template-rows,opacity] duration-250 ease-out',
                    mobileTocOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
                  )}
                >
                  <div className="overflow-hidden">
                    <ul className="space-y-1 border-t border-primary/10 px-4 py-3 text-[14px]">
                      {tocItems.map(item => (
                        <li key={item.id}>
                          <a
                            href={`#${item.id}`}
                            onClick={() => setMobileTocOpen(false)}
                            className="block rounded-lg px-2 py-1.5 text-secondary transition-colors hover:bg-surface-1 hover:text-accent"
                          >
                            {item.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>

              {/* Opening Introduction */}
              <section aria-label="Introduction" className="space-y-5">
                <p className="border-l-[3px] border-[var(--brand-green)]/65 pl-5 text-[18px] leading-[1.74] text-primary/95 sm:text-[19px]">
                  Every trade tells a story. It shows what a trader expected from the market, why they entered a
                  position, how they managed risk and what happened when the trade closed. However, many traders
                  focus only on the final profit or loss and overlook the decisions that led to that result. This is
                  where a trading journal becomes valuable.
                </p>
                <p className={pStyle}>
                  A <strong className="font-semibold text-primary">trading journal software in India</strong> helps
                  traders record their trades, review their strategies, identify recurring mistakes and understand
                  their trading behaviour over time. Instead of relying on memory or emotions, traders can use actual
                  trading data to evaluate their decisions and improve their discipline.
                </p>
                <p className={pStyle}>
                  With the development of AI-powered tools, traders can now go beyond basic spreadsheets and use
                  platforms that combine trade tracking, performance analytics and behavioural insights.{' '}
                  <strong className="font-semibold text-primary">RiskRule</strong> is designed to bring these
                  capabilities together in an{' '}
                  <strong className="font-semibold text-primary">
                    AI-powered trading journal platform in India
                  </strong>
                  .
                </p>
              </section>

              {/* About RiskRule — Executive Overview Card */}
              <section
                id="about-riskrule"
                className="scroll-mt-24 overflow-hidden rounded-2xl border border-[#22C55E]/25 bg-gradient-to-br from-white via-[#F9FDFA] to-[#EEFBF3] shadow-card"
              >
                <div
                  aria-hidden="true"
                  className="flex items-center gap-2.5 border-b border-[#22C55E]/15 bg-[#E6F9EE]/60 px-6 py-3 sm:px-8"
                >
                  <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-[#0B1C18] font-mono text-[9px] font-bold text-[#86EFAC]">
                    RR
                  </span>
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[0.1em] text-[#047857]">
                    Platform Overview
                  </span>
                </div>
                <div className="p-6 sm:p-8">
                  <h2 className="font-display text-[22px] font-bold leading-tight tracking-[-0.02em] text-primary sm:text-[26px]">
                    About RiskRule
                  </h2>
                  <p className={cn(pStyle, 'mt-4')}>
                    <strong className="font-semibold text-primary">RiskRule</strong> is an AI-powered trading journal
                    and risk management platform in India designed to help traders track their trades, analyse
                    performance and develop better trading discipline. It combines structured trade journaling, trading
                    analytics, AI-powered behavioural coaching through Lunar AI and configurable trading discipline
                    controls in one platform. Traders can review important performance metrics, identify recurring
                    mistakes such as revenge trading and overtrading, and understand how their decisions affect overall
                    trading performance. RiskRule also supports predefined trading rules that help traders recognise
                    losing streaks and establish limits to avoid continuing to trade impulsively. By bringing trade
                    tracking, performance analysis and risk management together, it helps traders take a more informed
                    and disciplined approach to their trading activities.
                  </p>
                </div>
              </section>

              {/* 01 · What Is a Trading Journal? */}
              <section id="what-is-a-trading-journal" className={cn(sectionDividerStyle, 'space-y-5')}>
                <div>
                  <SectionEyebrow number="01" />
                  <h2 className={h2Style}>What Is a Trading Journal?</h2>
                </div>
                <p className={pStyle}>
                  A trading journal is a structured record of the trades you execute in the stock market or other
                  financial markets. It helps you document important trade information, including entry and exit
                  prices, position size, profit or loss, trading strategy and the reasoning behind each decision.
                </p>
                <p className={pStyle}>
                  Rather than simply recording whether a trade was profitable, a trading journal helps you understand{' '}
                  <em className="italic text-primary">why</em> it succeeded or failed.
                </p>
                <p className={pStyle}>
                  For example, imagine a trader makes several profitable trades but consistently increases position
                  sizes after experiencing losses. Although the overall trading results may appear positive initially,
                  this behaviour can expose the trader to unnecessary risk.
                </p>
                <p className={pStyle}>
                  By reviewing these patterns in a trading journal, the trader can recognise the habit and take steps
                  to correct it.
                </p>
                <p className={pStyle}>A well-maintained trading journal can help with:</p>
                <ul className="my-5 grid gap-3 rounded-2xl border border-primary/[0.08] bg-white p-5 shadow-xs sm:grid-cols-2 sm:gap-3.5 sm:p-6">
                  {journalBenefits.map(item => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-[15.5px] leading-[1.6] text-secondary"
                    >
                      <CheckCircle2
                        size={18}
                        className="mt-0.5 shrink-0 text-[var(--brand-green)]"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <p className={pStyle}>
                  In simple terms, a trading journal turns individual trading experiences into information that can
                  support better decision-making.
                </p>
              </section>

              {/* 02 · Why Is Maintaining a Trading Journal Important? */}
              <section id="why-important" className={cn(sectionDividerStyle, 'space-y-5')}>
                <div>
                  <SectionEyebrow number="02" />
                  <h2 className={h2Style}>Why Is Maintaining a Trading Journal Important?</h2>
                </div>
                <p className={pStyle}>
                  Trading successfully requires more than identifying market opportunities. Traders also need to
                  manage risk, follow a strategy and maintain consistency, particularly during losing periods.
                </p>
                <p className={pStyle}>
                  Without proper records, it becomes difficult to identify whether poor results are caused by an
                  ineffective strategy, excessive trading, incorrect position sizing or emotional decisions.
                </p>
                <p className={pStyle}>Here are some important reasons to maintain a trading journal.</p>

                <div className="space-y-4 pt-2">
                  {[
                    {
                      num: '01',
                      heading: '1. Identify Repeated Trading Mistakes',
                      paragraphs: [
                        'Traders sometimes repeat the same mistakes without recognising them. These may include entering trades without a clear setup, exiting positions too early, increasing position sizes after losses or ignoring predefined stop-loss levels.',
                        'Recording these decisions makes recurring patterns easier to identify.',
                      ],
                    },
                    {
                      num: '02',
                      heading: '2. Improve Trading Discipline',
                      paragraphs: [
                        'A trading plan is useful only when it is followed consistently. A journal allows traders to compare their actual behaviour with their predefined trading rules.',
                        'For example, if a trader plans to take a maximum of four trades per session but regularly exceeds that limit, reviewing the journal can reveal the pattern.',
                      ],
                    },
                    {
                      num: '03',
                      heading: '3. Understand Risk and Reward',
                      paragraphs: [
                        'Tracking the risk taken on each trade alongside its outcome helps traders evaluate whether their approach is consistent with their risk management plan.',
                        'Metrics such as average win, average loss, risk-to-reward ratio and maximum drawdown provide a clearer picture than profit alone.',
                      ],
                    },
                    {
                      num: '04',
                      heading: '4. Evaluate Trading Strategies',
                      paragraphs: [
                        'A strategy may perform well under certain market conditions but poorly under others. Reviewing trades by setup, instrument, time or market condition can help traders understand where their approach is more effective.',
                      ],
                    },
                    {
                      num: '05',
                      heading: '5. Make Decisions Based on Data',
                      paragraphs: [
                        'Memory can be selective, especially after a profitable or losing session. A trading journal provides a recorded history that traders can review instead of relying entirely on how they remember their performance.',
                      ],
                    },
                  ].map(item => (
                    <div
                      key={item.num}
                      className="rounded-2xl border border-primary/[0.08] bg-white p-5 shadow-xs transition-colors hover:border-[#22C55E]/30 sm:p-6"
                    >
                      <div className="flex items-start justify-between gap-4">
                        <h3 className={h3Style}>{item.heading}</h3>
                        <span
                          aria-hidden="true"
                          className="shrink-0 font-mono text-[11.5px] font-semibold text-tertiary"
                        >
                          {item.num}
                        </span>
                      </div>
                      {item.paragraphs.map((text, idx) => (
                        <p key={idx} className={cn(pStyle, idx === 0 ? 'mt-2.5' : 'mt-3')}>
                          {text}
                        </p>
                      ))}
                    </div>
                  ))}
                </div>
              </section>

              {/* 03 · What Should You Record in a Trading Journal? */}
              <section id="what-to-record" className={cn(sectionDividerStyle, 'space-y-5')}>
                <div>
                  <SectionEyebrow number="03" />
                  <h2 className={h2Style}>What Should You Record in a Trading Journal?</h2>
                </div>
                <p className={pStyle}>
                  A useful trading journal should capture both numerical trade information and the reasoning behind
                  each decision.
                </p>
                <p className={pStyle}>The following details can help build a more meaningful trading record:</p>

                <div className="my-6">
                  <p
                    aria-hidden="true"
                    className="mb-2 flex items-center justify-end gap-1 font-mono text-[11px] font-medium text-tertiary sm:hidden"
                  >
                    Swipe to view table <ArrowRight size={12} />
                  </p>
                  <div className="overflow-x-auto rounded-2xl border border-primary/10 bg-white shadow-card">
                    <table className="w-full min-w-[520px] border-collapse text-left text-[15px] leading-6">
                      <thead className="bg-[#081920] text-white">
                        <tr>
                          <th scope="col" className="w-[38%] px-5 py-4 text-[13.5px] font-semibold tracking-wide">
                            Trading detail
                          </th>
                          <th scope="col" className="px-5 py-4 text-[13.5px] font-semibold tracking-wide">
                            Why it matters
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-primary/[0.08]">
                        {journalRecordRows.map(([detail, reason]) => (
                          <tr
                            key={detail}
                            className="even:bg-surface-1/35 transition-colors hover:bg-[var(--brand-green)]/[0.04]"
                          >
                            <td className="px-5 py-3.5 font-semibold text-primary">{detail}</td>
                            <td className="px-5 py-3.5 text-secondary">{reason}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <p className={pStyle}>
                  A journal that captures both trade data and decision-making context can provide more useful
                  insights than a basic profit-and-loss spreadsheet.
                </p>
              </section>

              {/* 04 · How to Track Trading Performance Effectively */}
              <section id="how-to-track" className={cn(sectionDividerStyle, 'space-y-5')}>
                <div>
                  <SectionEyebrow number="04" />
                  <h2 className={h2Style}>How to Track Trading Performance Effectively</h2>
                </div>
                <p className={pStyle}>
                  Understanding how to track trading performance is an important part of developing a consistent
                  trading process. Simply checking daily profits or losses does not reveal the complete picture.
                </p>
                <p className={pStyle}>
                  Traders should monitor multiple performance indicators and review them regularly.
                </p>

                <div className="space-y-5 pt-2">
                  <div className="space-y-3 rounded-2xl border border-primary/[0.08] bg-white p-5 shadow-xs sm:p-6">
                    <MetricHeading icon={TrendingUp}>1. Monitor Your Profit and Loss</MetricHeading>
                    <p className={pStyle}>
                      Start by recording the profit or loss from every completed trade. Review daily, weekly and
                      monthly results to understand how your trading account is performing over time.
                    </p>
                    <p className={pStyle}>
                      Where applicable, consider brokerage and other transaction charges when calculating net results.
                    </p>
                  </div>

                  <div className="space-y-3 rounded-2xl border border-primary/[0.08] bg-white p-5 shadow-xs sm:p-6">
                    <MetricHeading icon={Target}>2. Track Your Win Rate</MetricHeading>
                    <p className={pStyle}>
                      Win rate represents the percentage of completed trades that are profitable.
                    </p>
                    <p className={pStyle}>
                      For example, if you execute 20 trades and 12 are profitable, your win rate is 60%.
                    </p>
                    <p className={pStyle}>
                      However, a high win rate does not automatically indicate a profitable strategy. The average size
                      of winning and losing trades also matters.
                    </p>
                  </div>

                  <div className="space-y-3 rounded-2xl border border-primary/[0.08] bg-white p-5 shadow-xs sm:p-6">
                    <MetricHeading icon={Scale}>3. Evaluate Your Risk-to-Reward Ratio</MetricHeading>
                    <p className={pStyle}>
                      Risk-to-reward ratio compares the amount you are willing to risk with the potential reward you
                      are targeting.
                    </p>
                    <p className={pStyle}>
                      For example, risking ₹500 to target ₹1,000 represents a 1:2 risk-to-reward ratio.
                    </p>
                    <p className={pStyle}>
                      Reviewing this metric helps traders understand whether their trade management is aligned with
                      their risk plan.
                    </p>
                  </div>

                  <div className="space-y-3 rounded-2xl border border-primary/[0.08] bg-white p-5 shadow-xs sm:p-6">
                    <MetricHeading icon={TrendingDown}>4. Review Maximum Drawdown</MetricHeading>
                    <p className={pStyle}>
                      Drawdown measures the decline in account value from a previous peak to a subsequent low.
                    </p>
                    <p className={pStyle}>
                      Monitoring drawdown helps traders understand the extent of losses experienced during a particular
                      period and evaluate whether their risk limits are appropriate.
                    </p>
                  </div>

                  <div className="space-y-3 rounded-2xl border border-primary/[0.08] bg-white p-5 shadow-xs sm:p-6">
                    <MetricHeading icon={Brain}>5. Analyse Your Trading Behaviour</MetricHeading>
                    <p className={pStyle}>
                      Financial metrics alone cannot explain every trading mistake. Traders should also review
                      behaviours such as:
                    </p>
                    <ul className="my-4 space-y-2.5 rounded-xl border border-amber-500/25 bg-amber-50/55 p-4 dark:border-amber-400/20 dark:bg-amber-950/20 sm:p-5">
                      {behaviourPitfalls.map(item => (
                        <li
                          key={item}
                          className="flex items-start gap-2.5 text-[15.5px] leading-[1.65] text-secondary"
                        >
                          <AlertTriangle
                            size={17}
                            className="mt-1 shrink-0 text-amber-600 dark:text-amber-400"
                            aria-hidden="true"
                          />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                    <p className={pStyle}>
                      These observations can help traders recognise habits that may negatively affect their
                      performance.
                    </p>
                  </div>
                </div>
              </section>

              {/* 05 · How Trading Analytics Software Helps Improve Performance */}
              <section id="trading-analytics-software" className={cn(sectionDividerStyle, 'space-y-5')}>
                <div>
                  <SectionEyebrow number="05" />
                  <h2 className={h2Style}>How Trading Analytics Software Helps Improve Performance</h2>
                </div>
                <p className={pStyle}>
                  Manually maintaining a trading journal using spreadsheets can work for traders with a small number
                  of trades. However, as trading activity increases, organising records, calculating metrics and
                  identifying patterns can become time-consuming.
                </p>
                <p className={pStyle}>
                  This is where trading analytics software in India can help traders organise their trading data and
                  evaluate performance more efficiently.
                </p>
                <p className={pStyle}>
                  A trading analytics platform can bring several important functions together:
                </p>
                <ul className="my-5 grid gap-3.5 sm:grid-cols-2">
                  {analyticsFunctions.map((item, idx) => (
                    <li
                      key={item.label}
                      className={cn(
                        'rounded-2xl border border-primary/10 border-t-[3px] border-t-[var(--brand-green)]/70 bg-white p-5 text-[15.5px] leading-[1.68] text-secondary shadow-xs',
                        idx === analyticsFunctions.length - 1 && 'sm:col-span-2',
                      )}
                    >
                      <strong className="font-semibold text-primary">{item.label}</strong> {item.description}
                    </li>
                  ))}
                </ul>
                <p className={pStyle}>
                  Trading Performance Analysis software can make this review process more organised by bringing
                  relevant information into a single workspace.
                </p>
                <p className={pStyle}>
                  The objective is not simply to collect more data. It is to help traders understand what the data
                  reveals about their decisions.
                </p>
              </section>

              {/* 06 · How RiskRule Helps Traders Maintain Discipline and Manage Risk */}
              <section id="how-riskrule-helps" className={cn(sectionDividerStyle, 'space-y-5')}>
                <div>
                  <SectionEyebrow number="06" />
                  <h2 className={h2Style}>How RiskRule Helps Traders Maintain Discipline and Manage Risk</h2>
                </div>
                <p className={pStyle}>
                  A trading journal becomes more useful when traders can connect performance tracking with practical
                  risk management.
                </p>
                <p className="rounded-2xl border border-[#22C55E]/25 bg-[#EEFBF3] px-5 py-4 text-[16.5px] font-semibold leading-[1.7] text-primary sm:px-6 sm:text-[17px]">
                  RiskRule is an AI-powered trading journal and risk management platform designed to help traders
                  understand their execution patterns, evaluate performance and maintain predefined trading rules.
                </p>
                <p className={pStyle}>
                  Instead of depending entirely on manual spreadsheets and memory, traders can use RiskRule to
                  organise trading records, analyse results and gain insights into their trading behaviour.
                </p>
                <p className={pStyle}>Here is how RiskRule supports a more structured trading process.</p>

                <div className="space-y-5 pt-2">
                  <div className="rounded-2xl border border-primary/[0.08] bg-white p-5 shadow-xs sm:p-6">
                    <h3 className={h3Style}>1. Organised Trade Journaling and Performance Tracking</h3>
                    <p className={cn(pStyle, 'mt-3')}>
                      RiskRule helps traders maintain a structured view of their trading activity through its{' '}
                      <Link to="/workspace" className={inlineLinkStyle}>
                        trading workspace
                      </Link>
                      .
                    </p>
                    <p className={cn(pStyle, 'mt-3')}>
                      By reviewing recorded trades and performance information, traders can better understand their
                      trading history instead of evaluating decisions based only on individual wins or losses.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-primary/[0.08] bg-white p-5 shadow-xs sm:p-6">
                    <h3 className={h3Style}>2. Trading Analytics and Expectancy Insights</h3>
                    <p className={cn(pStyle, 'mt-3')}>
                      Profit alone does not explain whether a trading strategy is performing consistently.
                    </p>
                    <p className={cn(pStyle, 'mt-3')}>
                      RiskRule provides performance and expectancy-focused analytics to help traders evaluate their
                      results, understand risk-to-reward relationships and review which trading approaches contribute
                      to their overall performance.
                    </p>
                    <p className={cn(pStyle, 'mt-3')}>
                      These insights can help traders make more informed decisions when reviewing their strategies.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-primary/[0.08] bg-white p-5 shadow-xs sm:p-6">
                    <h3 className={h3Style}>3. AI-Powered Behavioural Coaching</h3>
                    <p className={cn(pStyle, 'mt-3')}>
                      Emotional decisions can affect trading discipline, particularly after consecutive losses or
                      unexpected market movements.
                    </p>
                    <p className={cn(pStyle, 'mt-3')}>
                      RiskRule&apos;s AI Behavioral Coach is designed to help traders recognise potentially harmful
                      execution patterns, such as revenge trading, position-sizing spikes and repeated risk-rule
                      violations.
                    </p>
                    <p className={cn(pStyle, 'mt-3')}>
                      By bringing attention to these behaviours, the platform helps traders review their decisions and
                      follow a more structured approach.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-primary/[0.08] bg-white p-5 shadow-xs sm:p-6">
                    <h3 className={h3Style}>4. Configurable Trading Rules and Discipline Controls</h3>
                    <p className={cn(pStyle, 'mt-3')}>
                      One important part of risk management is deciding in advance when to stop trading.
                    </p>
                    <p className={cn(pStyle, 'mt-3')}>
                      RiskRule supports configurable discipline rules that can help traders respond to repeated losses
                      instead of continuing to trade emotionally.
                    </p>
                    <p className={cn(pStyle, 'mt-3')}>
                      For example, consider a trader who configures a rule around three consecutive losing trades:
                    </p>

                    {/* Clean Vertical Rule-Enforcement Timeline */}
                    <div className="my-5 rounded-2xl border border-primary/[0.08] bg-gradient-to-br from-[#F9FCFA] to-[#F1FAF5] p-5 sm:p-6">
                      <ul className="relative space-y-4">
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute bottom-3 left-[7px] top-3 w-px bg-primary/15"
                        />
                        {consecutiveLossSteps.map(step => (
                          <li key={step.lead} className="relative flex items-start gap-4">
                            <span
                              aria-hidden="true"
                              className={cn(
                                'relative z-10 mt-1.5 h-[15px] w-[15px] shrink-0 rounded-full border-2',
                                step.dotClass,
                              )}
                            />
                            <span className="text-[15.5px] leading-[1.68] text-secondary">
                              <strong className={cn('font-semibold', step.labelClass)}>{step.lead}</strong>{' '}
                              {step.body}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <p className={pStyle}>
                      This approach gives traders an opportunity to recognise a losing streak while establishing a
                      predefined stopping point.
                    </p>
                    <p className={cn(pStyle, 'mt-3')}>
                      The availability and enforcement of trading restrictions depend on the connected platform and
                      supported integration. Traders should verify the applicable controls for their setup.
                    </p>
                  </div>

                  <div className="rounded-2xl border border-primary/[0.08] bg-white p-5 shadow-xs sm:p-6">
                    <h3 className={h3Style}>5. A More Structured Approach to Trading Decisions</h3>
                    <p className={cn(pStyle, 'mt-3')}>
                      RiskRule brings journaling, performance analysis, AI-based behavioural insights and risk
                      management controls into one platform.
                    </p>
                    <p className={cn(pStyle, 'mt-3')}>
                      This allows traders to focus not only on how much they made or lost, but also on whether they
                      followed their strategy and respected their risk limits.
                    </p>
                    <p className={cn(pStyle, 'mt-3')}>
                      Explore the{' '}
                      <Link to="/features" className={inlineLinkStyle}>
                        RiskRule Features
                      </Link>{' '}
                      and{' '}
                      <Link to="/ai-coach" className={inlineLinkStyle}>
                        AI Coach
                      </Link>{' '}
                      to understand how the platform supports a more disciplined trading workflow.
                    </p>
                  </div>
                </div>
              </section>

              {/* 07 · Trading Journal vs Spreadsheet */}
              <section id="journal-vs-spreadsheet" className={cn(sectionDividerStyle, 'space-y-5')}>
                <div>
                  <SectionEyebrow number="07" />
                  <h2 className={h2Style}>Trading Journal vs Spreadsheet: Which Is Better?</h2>
                </div>
                <p className={pStyle}>
                  Both spreadsheets and dedicated trading journal software can help traders maintain records. The
                  right choice depends on trading activity, analysis requirements and the level of automation needed.
                </p>

                <div className="my-6">
                  <p
                    aria-hidden="true"
                    className="mb-2 flex items-center justify-end gap-1 font-mono text-[11px] font-medium text-tertiary sm:hidden"
                  >
                    Swipe to view table <ArrowRight size={12} />
                  </p>
                  <div className="overflow-x-auto rounded-2xl border border-primary/10 bg-white shadow-card">
                    <table className="w-full min-w-[600px] border-collapse text-left text-[15px] leading-6">
                      <thead className="bg-[#081920] text-white">
                        <tr>
                          <th scope="col" className="w-[26%] px-5 py-4 text-[13.5px] font-semibold tracking-wide">
                            Feature
                          </th>
                          <th scope="col" className="w-[30%] px-5 py-4 text-[13.5px] font-semibold tracking-wide">
                            Spreadsheet journal
                          </th>
                          <th
                            scope="col"
                            className="px-5 py-4 text-[13.5px] font-semibold tracking-wide text-[#86EFAC]"
                          >
                            Dedicated trading journal software
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-primary/[0.08]">
                        {comparisonRows.map(([feature, spreadsheet, software]) => (
                          <tr key={feature} className="even:bg-surface-1/25">
                            <td className="px-5 py-4 font-semibold text-primary">{feature}</td>
                            <td className="px-5 py-4 text-secondary">{spreadsheet}</td>
                            <td className="bg-[var(--brand-green)]/[0.05] px-5 py-4 font-medium text-primary/90">
                              {software}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <p className={pStyle}>
                  For traders managing a small number of trades, a spreadsheet may be sufficient. However, traders
                  who want organised records, detailed performance analysis and integrated discipline tools may
                  benefit from dedicated trading journal software.
                </p>
              </section>

              {/* 08 · FAQ Section */}
              <section id="faq" className={cn(sectionDividerStyle, 'space-y-6')}>
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <SectionEyebrow number="08" />
                    <h2 className={h2Style}>Frequently Asked Questions About Trading Journals</h2>
                  </div>
                  <button
                    type="button"
                    onClick={toggleAllFaqs}
                    className="rounded-full border border-primary/15 bg-white px-4 py-1.5 text-[13px] font-medium text-secondary shadow-xs transition-colors hover:border-primary/30 hover:text-primary outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    {allFaqsExpanded ? 'Collapse all' : 'Expand all'}
                  </button>
                </div>

                <div className="space-y-3">
                  {WHAT_IS_TRADING_JOURNAL_FAQS.map((item, idx) => {
                    const isOpen = openFaqIndices.includes(idx);
                    const answerId = `blog-faq-answer-${idx}`;
                    return (
                      <div
                        key={item.question}
                        className={cn(
                          'rounded-2xl border bg-white transition-[border-color,background-color,box-shadow] duration-200',
                          isOpen
                            ? 'border-[#22C55E]/40 bg-[#F9FDFA] shadow-card'
                            : 'border-primary/10 shadow-xs hover:border-primary/20',
                        )}
                      >
                        <h3>
                          <button
                            type="button"
                            onClick={() => toggleFaq(idx)}
                            aria-expanded={isOpen}
                            aria-controls={answerId}
                            className="flex min-h-14 w-full items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-accent sm:px-6 sm:py-5"
                          >
                            <span className="flex items-start gap-3.5">
                              <span
                                aria-hidden="true"
                                className={cn(
                                  'mt-0.5 inline-flex h-6 min-w-7 shrink-0 items-center justify-center rounded-md font-mono text-[11px] font-semibold',
                                  isOpen
                                    ? 'bg-[#E6F9EE] text-[#047857]'
                                    : 'bg-surface-1 text-tertiary',
                                )}
                              >
                                {String(idx + 1).padStart(2, '0')}
                              </span>
                              <span className="font-display text-[17px] font-semibold leading-6 text-primary sm:text-[18px]">
                                {idx + 1}. {item.question}
                              </span>
                            </span>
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
                        </h3>
                        <div
                          id={answerId}
                          className={cn(
                            'grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
                            isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
                          )}
                        >
                          <div className="overflow-hidden">
                            <p className="px-5 pb-5 text-[16px] leading-[1.72] text-secondary sm:px-6 sm:pb-6 sm:pl-[62px]">
                              {item.answer}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Closing Section + Flagship Dark #081920 CTA Card */}
              <section id="build-better-habits" className={cn(sectionDividerStyle, 'space-y-5')}>
                <h2 className="font-display text-[26px] font-bold leading-[1.16] tracking-[-0.025em] text-primary sm:text-[31px]">
                  Build Better Trading Habits with RiskRule
                </h2>
                <p className={pStyle}>
                  Consistent trading requires more than finding profitable opportunities. It also involves
                  understanding your mistakes, managing risk and following a disciplined approach during both winning
                  and losing periods.
                </p>
                <p className={pStyle}>
                  A structured trading journal helps turn trading history into meaningful insights. With performance
                  analytics, AI-powered behavioural coaching and configurable discipline controls, RiskRule helps
                  traders take a more organised approach to reviewing trades and managing risk.
                </p>
                <p className="text-[17.5px] font-semibold leading-[1.65] text-primary sm:text-[18.5px]">
                  Stop relying only on memory. Start understanding your trading behaviour with RiskRule.
                </p>
                <p className={pStyle}>
                  <Link to="/" className={inlineLinkStyle}>
                    Explore RiskRule
                  </Link>{' '}
                  and take a more structured approach to trading discipline.
                </p>

                {/* Dark-Emerald Aurora CTA Card matching BlogIndexPage */}
                <div className="relative mt-8 overflow-hidden rounded-[28px] border border-[#173634] bg-[#081920] p-7 text-white shadow-[0_28px_65px_-22px_rgba(8,25,32,0.55)] sm:p-10">
                  <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
                    <div className="absolute -bottom-24 right-[6%] h-[18rem] w-[26rem] rounded-full bg-[#22C55E]/[0.22] blur-[90px]" />
                    <div className="absolute -top-16 right-[-8%] h-[14rem] w-[16rem] rounded-full bg-[#0E9F6E]/[0.18] blur-[70px]" />
                    <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#4ADE80]/45 to-transparent" />
                  </div>

                  <div className="relative">
                    <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.1em] text-[#86EFAC]">
                      Start Free with RiskRule
                    </p>
                    <p className="mt-3 max-w-xl font-display text-[24px] font-bold leading-tight tracking-[-0.025em] text-white sm:text-[30px]">
                      Review every trade, spot recurring habits, and stay accountable to your trading plan.
                    </p>
                    <div className="mt-7 flex flex-wrap items-center gap-3">
                      <Link to="/signup" className={cn(btnPrimary, 'h-11 rounded-full px-6')}>
                        Start your free journal
                        <ArrowRight size={16} aria-hidden="true" />
                      </Link>
                      <Link
                        to="/features"
                        className="inline-flex h-11 items-center justify-center rounded-full border border-white/25 bg-white/[0.04] px-6 text-[15px] font-semibold text-white transition-colors hover:border-white/40 hover:bg-white/10 outline-none focus-visible:ring-2 focus-visible:ring-[#4ADE80]"
                      >
                        Explore features
                      </Link>
                    </div>
                  </div>
                </div>

                {/* Disclaimer */}
                <p className="mt-8 rounded-2xl border border-primary/10 bg-surface-1/60 px-5 py-4 text-[14px] italic leading-6 text-secondary">
                  Disclaimer: Trading involves market risk, and losses are possible. RiskRule is a trading journal
                  and risk management platform, not a guarantee of profits or loss prevention. Its analytics and
                  behavioural insights are intended to support trading reviews and risk awareness, not provide
                  personalised investment advice.
                </p>

                <div className="pt-4">
                  <Link
                    to="/blog"
                    className={cn(btnSecondary, 'h-10 gap-2 rounded-full px-4 text-[14px]')}
                  >
                    <ArrowLeft size={15} aria-hidden="true" />
                    Back to all articles
                  </Link>
                </div>
              </section>
            </div>

            {/* Sticky Desktop Sidebar */}
            <aside className="hidden space-y-5 lg:sticky lg:top-24 lg:block" aria-label="Article navigation">
              <nav
                aria-label="On this page"
                className="rounded-2xl border border-primary/10 bg-white p-5 shadow-card"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-[11px] font-bold uppercase tracking-[0.09em] text-tertiary">
                    On this page
                  </p>
                  <span
                    aria-hidden="true"
                    className="font-mono text-[11px] font-semibold text-[#047857]"
                  >
                    {roundedProgress}% read
                  </span>
                </div>
                <div
                  aria-hidden="true"
                  className="mt-2.5 h-1 overflow-hidden rounded-full bg-primary/[0.07]"
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#0E9F6E] to-[#22C55E] transition-[width] duration-75 motion-reduce:transition-none"
                    style={{ width: `${readingProgress}%` }}
                  />
                </div>

                <ul className="mt-4 space-y-1 border-l border-primary/10 text-[13.5px] leading-5">
                  {tocItems.map(item => {
                    const isActive = activeSection === item.id;
                    return (
                      <li key={item.id}>
                        <a
                          href={`#${item.id}`}
                          className={cn(
                            '-ml-px block border-l-2 py-1 pl-3.5 transition-colors',
                            isActive
                              ? 'border-[var(--brand-green)] font-semibold text-[#047857]'
                              : 'border-transparent text-secondary hover:border-primary/25 hover:text-primary',
                          )}
                        >
                          {item.label}
                        </a>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-4 grid grid-cols-2 gap-2 border-t border-primary/[0.08] pt-3.5">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-primary/10 bg-canvas/70 px-2.5 text-[12.5px] font-medium text-secondary transition-colors hover:border-primary/25 hover:text-primary outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    {copiedLink ? (
                      <>
                        <Check size={13} className="text-[var(--brand-green)]" aria-hidden="true" />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Link2 size={13} aria-hidden="true" />
                        Copy link
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={scrollToTop}
                    className="flex h-9 items-center justify-center gap-1.5 rounded-xl border border-primary/10 bg-canvas/70 px-2.5 text-[12.5px] font-medium text-secondary transition-colors hover:border-primary/25 hover:text-primary outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    <ArrowUp size={13} aria-hidden="true" />
                    Top
                  </button>
                </div>
              </nav>

              <div className="relative overflow-hidden rounded-2xl border border-[#173634] bg-[#081920] p-5 text-white shadow-card">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-10 -right-10 h-32 w-32 rounded-full bg-[#22C55E]/20 blur-2xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#4ADE80]/55 to-transparent"
                />
                <div className="relative">
                  <p className="font-mono text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[#86EFAC]">
                    RiskRule Workspace
                  </p>
                  <p className="mt-2 font-display text-[17.5px] font-semibold leading-snug text-white">
                    Build stronger trading discipline
                  </p>
                  <p className="mt-2 text-[13.5px] leading-5 text-slate-300">
                    Track trades, review patterns, and configure rules in one workspace.
                  </p>
                  <div className="mt-4 flex flex-col gap-2">
                    <Link to="/signup" className={cn(btnPrimary, 'h-10 w-full rounded-full text-[14px]')}>
                      Start free
                    </Link>
                    <Link
                      to="/pricing"
                      className="inline-flex h-10 w-full items-center justify-center rounded-full border border-white/25 bg-white/[0.04] text-[14px] font-semibold text-white transition-colors hover:border-white/40 hover:bg-white/10 outline-none focus-visible:ring-2 focus-visible:ring-[#4ADE80]"
                    >
                      See pricing
                    </Link>
                  </div>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </article>
    </div>
  );
}
