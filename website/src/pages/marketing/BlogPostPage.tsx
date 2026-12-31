import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Calendar, ChevronRight, Clock, Plus } from 'lucide-react';
import { btnOnInk, btnPrimary, btnSecondary, container } from '../../components/marketing/MarketingBits';
import {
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

const h2Style =
  'scroll-mt-24 font-display text-[26px] font-bold leading-[1.18] tracking-[-0.025em] text-primary sm:text-[32px]';
const h3Style =
  'mt-8 font-display text-[20px] font-semibold leading-[1.28] tracking-[-0.015em] text-primary sm:text-[22px]';
const pStyle = 'text-[16.5px] leading-[1.78] text-secondary sm:text-[17px]';
const bulletListStyle = 'my-4 space-y-2.5 pl-5 text-[16.5px] leading-[1.72] text-secondary list-disc marker:text-[var(--brand-green)] sm:text-[17px]';
const inlineLinkStyle =
  'font-medium text-accent underline decoration-[var(--brand-green)]/45 underline-offset-4 transition-colors hover:text-accent-hover hover:decoration-accent';

export default function BlogPostPage() {
  const { slug } = useParams<{ slug: string }>();
  const [openFaqIndices, setOpenFaqIndices] = useState<number[]>([0]);

  if (slug !== WHAT_IS_TRADING_JOURNAL_SLUG) {
    return <Navigate to="/blog" replace />;
  }

  const allFaqsExpanded = openFaqIndices.length === WHAT_IS_TRADING_JOURNAL_FAQS.length;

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

  return (
    <div className="w-full bg-canvas text-primary">
      <article className="pb-16 pt-8 sm:pb-24 sm:pt-12">
        {/* Article Hero Header */}
        <div className={container}>
          <div className="mx-auto max-w-[1060px]">
            <nav aria-label="Breadcrumb" className="mb-6 flex flex-wrap items-center gap-1.5 text-[13px] text-tertiary">
              <Link to="/" className="rounded transition-colors hover:text-accent">Home</Link>
              <ChevronRight size={14} aria-hidden="true" />
              <Link to="/blog" className="rounded transition-colors hover:text-accent">Blog</Link>
              <ChevronRight size={14} aria-hidden="true" />
              <span className="font-medium text-secondary">{WHAT_IS_TRADING_JOURNAL_META.articleSection}</span>
            </nav>

            <header className="max-w-[820px]">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13.5px] text-tertiary">
                <span className="rounded-full border border-[var(--brand-green)]/25 bg-[var(--brand-green)]/10 px-3 py-0.5 text-[12px] font-semibold text-accent">
                  {WHAT_IS_TRADING_JOURNAL_META.articleSection}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar size={14} aria-hidden="true" />
                  <time dateTime={WHAT_IS_TRADING_JOURNAL_META.publishedDate}>
                    {WHAT_IS_TRADING_JOURNAL_META.publishedLabel}
                  </time>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock size={14} aria-hidden="true" />
                  {WHAT_IS_TRADING_JOURNAL_META.readTime}
                </span>
                <span>By {WHAT_IS_TRADING_JOURNAL_META.author}</span>
              </div>

              <h1 className="mt-5 text-balance font-display text-[32px] font-bold leading-[1.1] tracking-[-0.032em] text-primary sm:text-[44px] lg:text-[50px]">
                {WHAT_IS_TRADING_JOURNAL_META.headline}
              </h1>
            </header>

            <figure className="mt-8 sm:mt-10">
              <img
                src={WHAT_IS_TRADING_JOURNAL_IMAGE_PATH}
                alt={WHAT_IS_TRADING_JOURNAL_IMAGE_ALT}
                width={1200}
                height={630}
                loading="eager"
                decoding="async"
                className="aspect-[1200/630] w-full rounded-2xl border border-primary/10 bg-surface-1 object-cover shadow-raised"
              />
            </figure>
          </div>
        </div>

        {/* Main Content + Sticky Table of Contents */}
        <div className={cn(container, 'mt-12 sm:mt-16')}>
          <div className="mx-auto grid max-w-[1060px] gap-12 lg:grid-cols-[minmax(0,1fr)_268px] lg:items-start">
            <div className="min-w-0 max-w-[740px] space-y-12">
              {/* Opening Introduction */}
              <section aria-label="Introduction" className="space-y-5">
                <p className={pStyle}>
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

              {/* About RiskRule */}
              <section
                id="about-riskrule"
                className="scroll-mt-24 rounded-2xl border border-primary/10 border-l-4 border-l-[var(--brand-green)] bg-surface p-6 shadow-card sm:p-8"
              >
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
              </section>

              {/* What Is a Trading Journal? */}
              <section id="what-is-a-trading-journal" className="scroll-mt-24 space-y-5">
                <h2 className={h2Style}>What Is a Trading Journal?</h2>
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
                <ul className={bulletListStyle}>
                  <li>Recording and organising trading activity.</li>
                  <li>Monitoring profit and loss over different periods.</li>
                  <li>Evaluating strategies and trading setups.</li>
                  <li>Identifying emotional and impulsive trading decisions.</li>
                  <li>Understanding risk exposure and position sizing.</li>
                  <li>Measuring consistency and trading discipline.</li>
                </ul>
                <p className={pStyle}>
                  In simple terms, a trading journal turns individual trading experiences into information that can
                  support better decision-making.
                </p>
              </section>

              {/* Why Is Maintaining a Trading Journal Important? */}
              <section id="why-important" className="scroll-mt-24 space-y-5">
                <h2 className={h2Style}>Why Is Maintaining a Trading Journal Important?</h2>
                <p className={pStyle}>
                  Trading successfully requires more than identifying market opportunities. Traders also need to
                  manage risk, follow a strategy and maintain consistency, particularly during losing periods.
                </p>
                <p className={pStyle}>
                  Without proper records, it becomes difficult to identify whether poor results are caused by an
                  ineffective strategy, excessive trading, incorrect position sizing or emotional decisions.
                </p>
                <p className={pStyle}>Here are some important reasons to maintain a trading journal.</p>

                <div>
                  <h3 className={h3Style}>1. Identify Repeated Trading Mistakes</h3>
                  <p className={cn(pStyle, 'mt-3')}>
                    Traders sometimes repeat the same mistakes without recognising them. These may include entering
                    trades without a clear setup, exiting positions too early, increasing position sizes after losses
                    or ignoring predefined stop-loss levels.
                  </p>
                  <p className={cn(pStyle, 'mt-4')}>
                    Recording these decisions makes recurring patterns easier to identify.
                  </p>
                </div>

                <div>
                  <h3 className={h3Style}>2. Improve Trading Discipline</h3>
                  <p className={cn(pStyle, 'mt-3')}>
                    A trading plan is useful only when it is followed consistently. A journal allows traders to
                    compare their actual behaviour with their predefined trading rules.
                  </p>
                  <p className={cn(pStyle, 'mt-4')}>
                    For example, if a trader plans to take a maximum of four trades per session but regularly exceeds
                    that limit, reviewing the journal can reveal the pattern.
                  </p>
                </div>

                <div>
                  <h3 className={h3Style}>3. Understand Risk and Reward</h3>
                  <p className={cn(pStyle, 'mt-3')}>
                    Tracking the risk taken on each trade alongside its outcome helps traders evaluate whether their
                    approach is consistent with their risk management plan.
                  </p>
                  <p className={cn(pStyle, 'mt-4')}>
                    Metrics such as average win, average loss, risk-to-reward ratio and maximum drawdown provide a
                    clearer picture than profit alone.
                  </p>
                </div>

                <div>
                  <h3 className={h3Style}>4. Evaluate Trading Strategies</h3>
                  <p className={cn(pStyle, 'mt-3')}>
                    A strategy may perform well under certain market conditions but poorly under others. Reviewing
                    trades by setup, instrument, time or market condition can help traders understand where their
                    approach is more effective.
                  </p>
                </div>

                <div>
                  <h3 className={h3Style}>5. Make Decisions Based on Data</h3>
                  <p className={cn(pStyle, 'mt-3')}>
                    Memory can be selective, especially after a profitable or losing session. A trading journal
                    provides a recorded history that traders can review instead of relying entirely on how they
                    remember their performance.
                  </p>
                </div>
              </section>

              {/* What Should You Record in a Trading Journal? */}
              <section id="what-to-record" className="scroll-mt-24 space-y-5">
                <h2 className={h2Style}>What Should You Record in a Trading Journal?</h2>
                <p className={pStyle}>
                  A useful trading journal should capture both numerical trade information and the reasoning behind
                  each decision.
                </p>
                <p className={pStyle}>The following details can help build a more meaningful trading record:</p>

                <div className="my-6 overflow-x-auto rounded-2xl border border-primary/10 bg-surface shadow-card">
                  <table className="w-full min-w-[520px] border-collapse text-left text-[15px] leading-6">
                    <thead className="border-b border-primary/10 bg-surface-1/80">
                      <tr>
                        <th scope="col" className="w-[38%] px-5 py-3.5 font-semibold text-primary">
                          Trading detail
                        </th>
                        <th scope="col" className="px-5 py-3.5 font-semibold text-primary">
                          Why it matters
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-primary/10">
                      {journalRecordRows.map(([detail, reason]) => (
                        <tr key={detail} className="transition-colors hover:bg-surface-1/40">
                          <td className="px-5 py-3.5 font-medium text-primary">{detail}</td>
                          <td className="px-5 py-3.5 text-secondary">{reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className={pStyle}>
                  A journal that captures both trade data and decision-making context can provide more useful
                  insights than a basic profit-and-loss spreadsheet.
                </p>
              </section>

              {/* How to Track Trading Performance Effectively */}
              <section id="how-to-track" className="scroll-mt-24 space-y-5">
                <h2 className={h2Style}>How to Track Trading Performance Effectively</h2>
                <p className={pStyle}>
                  Understanding how to track trading performance is an important part of developing a consistent
                  trading process. Simply checking daily profits or losses does not reveal the complete picture.
                </p>
                <p className={pStyle}>
                  Traders should monitor multiple performance indicators and review them regularly.
                </p>

                <div>
                  <h3 className={h3Style}>1. Monitor Your Profit and Loss</h3>
                  <p className={cn(pStyle, 'mt-3')}>
                    Start by recording the profit or loss from every completed trade. Review daily, weekly and
                    monthly results to understand how your trading account is performing over time.
                  </p>
                  <p className={cn(pStyle, 'mt-4')}>
                    Where applicable, consider brokerage and other transaction charges when calculating net results.
                  </p>
                </div>

                <div>
                  <h3 className={h3Style}>2. Track Your Win Rate</h3>
                  <p className={cn(pStyle, 'mt-3')}>
                    Win rate represents the percentage of completed trades that are profitable.
                  </p>
                  <p className={cn(pStyle, 'mt-4')}>
                    For example, if you execute 20 trades and 12 are profitable, your win rate is 60%.
                  </p>
                  <p className={cn(pStyle, 'mt-4')}>
                    However, a high win rate does not automatically indicate a profitable strategy. The average size
                    of winning and losing trades also matters.
                  </p>
                </div>

                <div>
                  <h3 className={h3Style}>3. Evaluate Your Risk-to-Reward Ratio</h3>
                  <p className={cn(pStyle, 'mt-3')}>
                    Risk-to-reward ratio compares the amount you are willing to risk with the potential reward you
                    are targeting.
                  </p>
                  <p className={cn(pStyle, 'mt-4')}>
                    For example, risking ₹500 to target ₹1,000 represents a 1:2 risk-to-reward ratio.
                  </p>
                  <p className={cn(pStyle, 'mt-4')}>
                    Reviewing this metric helps traders understand whether their trade management is aligned with
                    their risk plan.
                  </p>
                </div>

                <div>
                  <h3 className={h3Style}>4. Review Maximum Drawdown</h3>
                  <p className={cn(pStyle, 'mt-3')}>
                    Drawdown measures the decline in account value from a previous peak to a subsequent low.
                  </p>
                  <p className={cn(pStyle, 'mt-4')}>
                    Monitoring drawdown helps traders understand the extent of losses experienced during a particular
                    period and evaluate whether their risk limits are appropriate.
                  </p>
                </div>

                <div>
                  <h3 className={h3Style}>5. Analyse Your Trading Behaviour</h3>
                  <p className={cn(pStyle, 'mt-3')}>
                    Financial metrics alone cannot explain every trading mistake. Traders should also review
                    behaviours such as:
                  </p>
                  <ul className={bulletListStyle}>
                    <li>Increasing position size after a loss.</li>
                    <li>Taking trades without following a planned setup.</li>
                    <li>Overtrading after a profitable session.</li>
                    <li>Entering positions due to fear of missing out (FOMO).</li>
                    <li>Moving stop-loss levels without a predefined reason.</li>
                    <li>Continuing to trade when emotionally frustrated.</li>
                  </ul>
                  <p className={pStyle}>
                    These observations can help traders recognise habits that may negatively affect their
                    performance.
                  </p>
                </div>
              </section>

              {/* How Trading Analytics Software Helps Improve Performance */}
              <section id="trading-analytics-software" className="scroll-mt-24 space-y-5">
                <h2 className={h2Style}>How Trading Analytics Software Helps Improve Performance</h2>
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
                <ul className="my-5 space-y-3">
                  {analyticsFunctions.map(item => (
                    <li
                      key={item.label}
                      className="rounded-xl border border-primary/10 bg-surface px-5 py-4 text-[16px] leading-[1.7] text-secondary shadow-xs"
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

              {/* How RiskRule Helps Traders Maintain Discipline and Manage Risk */}
              <section id="how-riskrule-helps" className="scroll-mt-24 space-y-5">
                <h2 className={h2Style}>How RiskRule Helps Traders Maintain Discipline and Manage Risk</h2>
                <p className={pStyle}>
                  A trading journal becomes more useful when traders can connect performance tracking with practical
                  risk management.
                </p>
                <p className={pStyle}>
                  <strong className="font-semibold text-primary">
                    RiskRule is an AI-powered trading journal and risk management platform designed to help traders
                    understand their execution patterns, evaluate performance and maintain predefined trading rules.
                  </strong>
                </p>
                <p className={pStyle}>
                  Instead of depending entirely on manual spreadsheets and memory, traders can use RiskRule to
                  organise trading records, analyse results and gain insights into their trading behaviour.
                </p>
                <p className={pStyle}>Here is how RiskRule supports a more structured trading process.</p>

                <div>
                  <h3 className={h3Style}>1. Organised Trade Journaling and Performance Tracking</h3>
                  <p className={cn(pStyle, 'mt-3')}>
                    RiskRule helps traders maintain a structured view of their trading activity through its{' '}
                    <Link to="/workspace" className={inlineLinkStyle}>
                      trading workspace
                    </Link>
                    .
                  </p>
                  <p className={cn(pStyle, 'mt-4')}>
                    By reviewing recorded trades and performance information, traders can better understand their
                    trading history instead of evaluating decisions based only on individual wins or losses.
                  </p>
                </div>

                <div>
                  <h3 className={h3Style}>2. Trading Analytics and Expectancy Insights</h3>
                  <p className={cn(pStyle, 'mt-3')}>
                    Profit alone does not explain whether a trading strategy is performing consistently.
                  </p>
                  <p className={cn(pStyle, 'mt-4')}>
                    RiskRule provides performance and expectancy-focused analytics to help traders evaluate their
                    results, understand risk-to-reward relationships and review which trading approaches contribute
                    to their overall performance.
                  </p>
                  <p className={cn(pStyle, 'mt-4')}>
                    These insights can help traders make more informed decisions when reviewing their strategies.
                  </p>
                </div>

                <div>
                  <h3 className={h3Style}>3. AI-Powered Behavioural Coaching</h3>
                  <p className={cn(pStyle, 'mt-3')}>
                    Emotional decisions can affect trading discipline, particularly after consecutive losses or
                    unexpected market movements.
                  </p>
                  <p className={cn(pStyle, 'mt-4')}>
                    RiskRule&apos;s AI Behavioral Coach is designed to help traders recognise potentially harmful
                    execution patterns, such as revenge trading, position-sizing spikes and repeated risk-rule
                    violations.
                  </p>
                  <p className={cn(pStyle, 'mt-4')}>
                    By bringing attention to these behaviours, the platform helps traders review their decisions and
                    follow a more structured approach.
                  </p>
                </div>

                <div>
                  <h3 className={h3Style}>4. Configurable Trading Rules and Discipline Controls</h3>
                  <p className={cn(pStyle, 'mt-3')}>
                    One important part of risk management is deciding in advance when to stop trading.
                  </p>
                  <p className={cn(pStyle, 'mt-4')}>
                    RiskRule supports configurable discipline rules that can help traders respond to repeated losses
                    instead of continuing to trade emotionally.
                  </p>
                  <p className={cn(pStyle, 'mt-4')}>
                    For example, consider a trader who configures a rule around three consecutive losing trades:
                  </p>
                  <div className="my-5 rounded-2xl border border-primary/10 bg-surface p-5 shadow-xs sm:p-6">
                    <ul className="space-y-3 pl-5 text-[16px] leading-[1.7] text-secondary list-disc marker:text-[var(--brand-green)]">
                      <li>
                        <strong className="font-semibold text-primary">First losing trade:</strong> The loss is
                        recorded.
                      </li>
                      <li>
                        <strong className="font-semibold text-primary">Second consecutive losing trade:</strong>{' '}
                        RiskRule issues a warning to make the trader aware of the losing streak.
                      </li>
                      <li>
                        <strong className="font-semibold text-primary">Third trade:</strong> The trader is allowed to
                        proceed.
                      </li>
                      <li>
                        <strong className="font-semibold text-primary">
                          After the third trade closes at a loss:
                        </strong>{' '}
                        The configured rule triggers a trading restriction for the remainder of that trading session.
                      </li>
                      <li>
                        <strong className="font-semibold text-primary">Next eligible session:</strong> Trading can
                        resume according to the configured rules.
                      </li>
                    </ul>
                  </div>
                  <p className={pStyle}>
                    This approach gives traders an opportunity to recognise a losing streak while establishing a
                    predefined stopping point.
                  </p>
                  <p className={cn(pStyle, 'mt-4')}>
                    The availability and enforcement of trading restrictions depend on the connected platform and
                    supported integration. Traders should verify the applicable controls for their setup.
                  </p>
                </div>

                <div>
                  <h3 className={h3Style}>5. A More Structured Approach to Trading Decisions</h3>
                  <p className={cn(pStyle, 'mt-3')}>
                    RiskRule brings journaling, performance analysis, AI-based behavioural insights and risk
                    management controls into one platform.
                  </p>
                  <p className={cn(pStyle, 'mt-4')}>
                    This allows traders to focus not only on how much they made or lost, but also on whether they
                    followed their strategy and respected their risk limits.
                  </p>
                  <p className={cn(pStyle, 'mt-4')}>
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
              </section>

              {/* Trading Journal vs Spreadsheet */}
              <section id="journal-vs-spreadsheet" className="scroll-mt-24 space-y-5">
                <h2 className={h2Style}>Trading Journal vs Spreadsheet: Which Is Better?</h2>
                <p className={pStyle}>
                  Both spreadsheets and dedicated trading journal software can help traders maintain records. The
                  right choice depends on trading activity, analysis requirements and the level of automation needed.
                </p>

                <div className="my-6 overflow-x-auto rounded-2xl border border-primary/10 bg-surface shadow-card">
                  <table className="w-full min-w-[600px] border-collapse text-left text-[15px] leading-6">
                    <thead className="border-b border-primary/10 bg-surface-1/80">
                      <tr>
                        <th scope="col" className="w-[26%] px-5 py-3.5 font-semibold text-primary">
                          Feature
                        </th>
                        <th scope="col" className="w-[30%] px-5 py-3.5 font-semibold text-primary">
                          Spreadsheet journal
                        </th>
                        <th scope="col" className="px-5 py-3.5 font-semibold text-primary">
                          Dedicated trading journal software
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-primary/10">
                      {comparisonRows.map(([feature, spreadsheet, software]) => (
                        <tr key={feature} className="transition-colors hover:bg-surface-1/40">
                          <td className="px-5 py-3.5 font-medium text-primary">{feature}</td>
                          <td className="px-5 py-3.5 text-secondary">{spreadsheet}</td>
                          <td className="px-5 py-3.5 text-secondary">{software}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <p className={pStyle}>
                  For traders managing a small number of trades, a spreadsheet may be sufficient. However, traders
                  who want organised records, detailed performance analysis and integrated discipline tools may
                  benefit from dedicated trading journal software.
                </p>
              </section>

              {/* FAQ Section */}
              <section id="faq" className="scroll-mt-24 space-y-6">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <h2 className={h2Style}>Frequently Asked Questions About Trading Journals</h2>
                  <button
                    type="button"
                    onClick={toggleAllFaqs}
                    className="rounded-lg border border-primary/15 bg-surface px-3 py-1.5 text-[13px] font-medium text-secondary transition-colors hover:border-primary/30 hover:text-primary outline-none focus-visible:ring-2 focus-visible:ring-accent"
                  >
                    {allFaqsExpanded ? 'Collapse all' : 'Expand all'}
                  </button>
                </div>

                <div className="rounded-2xl border border-primary/10 bg-surface px-4 shadow-card sm:px-6">
                  {WHAT_IS_TRADING_JOURNAL_FAQS.map((item, idx) => {
                    const isOpen = openFaqIndices.includes(idx);
                    const answerId = `blog-faq-answer-${idx}`;
                    return (
                      <div key={item.question} className="border-b border-primary/10 last:border-b-0">
                        <h3>
                          <button
                            type="button"
                            onClick={() => toggleFaq(idx)}
                            aria-expanded={isOpen}
                            aria-controls={answerId}
                            className="flex min-h-14 w-full items-center justify-between gap-5 py-5 text-left outline-none focus-visible:ring-2 focus-visible:ring-accent"
                          >
                            <span className="font-display text-[17px] font-semibold leading-6 text-primary sm:text-[18px]">
                              {idx + 1}. {item.question}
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
                            <p className="pb-6 text-[16px] leading-[1.72] text-secondary">{item.answer}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* Closing Section + CTA */}
              <section id="build-better-habits" className="scroll-mt-24 space-y-5">
                <h2 className={h2Style}>Build Better Trading Habits with RiskRule</h2>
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
                <p className="text-[17px] font-semibold leading-[1.65] text-primary sm:text-[18px]">
                  Stop relying only on memory. Start understanding your trading behaviour with RiskRule.
                </p>
                <p className={pStyle}>
                  <Link to="/" className={inlineLinkStyle}>
                    Explore RiskRule
                  </Link>{' '}
                  and take a more structured approach to trading discipline.
                </p>

                {/* Styled Editorial CTA */}
                <div className="mt-8 overflow-hidden rounded-3xl border border-[#1E3A32] bg-[#0B1C18] p-7 text-white shadow-[0_24px_60px_-20px_rgba(11,28,24,0.45)] sm:p-9">
                  <p className="font-mono text-[11px] font-medium uppercase tracking-[0.09em] text-[#86EFAC]">
                    Start Free with RiskRule
                  </p>
                  <p className="mt-3 max-w-xl font-display text-[24px] font-bold leading-tight tracking-[-0.025em] text-white sm:text-[28px]">
                    Review every trade, spot recurring habits, and stay accountable to your trading plan.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <Link to="/signup" className={btnPrimary}>
                      Start your free journal
                      <ArrowRight size={16} aria-hidden="true" />
                    </Link>
                    <Link to="/features" className={btnOnInk}>
                      Explore features
                    </Link>
                  </div>
                </div>

                {/* Disclaimer */}
                <p className="mt-8 rounded-xl border border-primary/10 bg-surface-1/60 px-5 py-4 text-[14px] italic leading-6 text-secondary">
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
            <aside className="hidden space-y-6 lg:sticky lg:top-24 lg:block" aria-label="Article navigation">
              <nav
                aria-label="On this page"
                className="rounded-2xl border border-primary/10 bg-surface p-5 shadow-card"
              >
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-tertiary">
                  On this page
                </p>
                <ul className="mt-3.5 space-y-2 border-l border-primary/10 pl-3.5 text-[13.5px] leading-5">
                  {tocItems.map(item => (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        className="block py-0.5 text-secondary transition-colors hover:text-accent"
                      >
                        {item.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </nav>

              <div className="rounded-2xl border border-[#1E3A32] bg-[#0B1C18] p-5 text-white shadow-card">
                <p className="font-display text-[17px] font-semibold leading-snug text-white">
                  Build stronger trading discipline
                </p>
                <p className="mt-2 text-[13.5px] leading-5 text-emerald-50/75">
                  Track trades, review patterns, and configure rules in one workspace.
                </p>
                <div className="mt-4 flex flex-col gap-2">
                  <Link to="/signup" className={cn(btnPrimary, 'h-10 w-full text-[14px]')}>
                    Start free
                  </Link>
                  <Link to="/pricing" className={cn(btnOnInk, 'h-10 w-full text-[14px]')}>
                    See pricing
                  </Link>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </article>
    </div>
  );
}
