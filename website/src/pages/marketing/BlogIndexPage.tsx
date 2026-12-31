import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Calendar,
  Check,
  Clock,
  FileText,
  HelpCircle,
  ShieldCheck,
} from 'lucide-react';
import { btnPrimary, container } from '../../components/marketing/MarketingBits';
import { BLOG_POSTS } from '../../lib/blogPosts';
import { preloadRouteChunks } from '../../lib/prefetch';
import { cn } from '../../lib/cn';

const heroTopics = [
  { icon: BookOpen, line1: 'Trading Journaling', line2: 'Guides' },
  { icon: BarChart3, line1: 'Performance', line2: 'Analytics' },
  { icon: ShieldCheck, line1: 'Risk &', line2: 'Discipline' },
] as const;

const ctaHistogram = [36, 56, 48, 76, 94];

export default function BlogIndexPage() {
  const [featured, ...rest] = BLOG_POSTS;

  return (
    <div className="w-full bg-canvas text-primary">
      {/* Asymmetric Editorial Hero Band */}
      <section className="relative overflow-hidden border-b border-primary/[0.07] bg-gradient-to-br from-[#F9FCFA] via-[#F2FBF6] to-[#E6F8EE]">
        {/* Ambient pastel mint curves/glows */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="absolute -right-24 -top-24 h-[30rem] w-[36rem] rounded-full bg-[#4ADE80]/[0.20] blur-[110px]" />
          <div className="absolute bottom-[-8rem] right-[18%] h-[20rem] w-[26rem] rounded-full bg-[#22C55E]/[0.14] blur-[90px]" />
          <div className="absolute -left-24 top-10 h-[20rem] w-[22rem] rounded-full bg-white/70 blur-[80px]" />
        </div>

        <div
          className={cn(
            container,
            'relative grid items-center gap-10 pb-12 pt-10 sm:pb-16 sm:pt-14 lg:grid-cols-[1.05fr_0.95fr] lg:gap-8 lg:pb-14 lg:pt-12',
          )}
        >
          {/* Left Copy Column */}
          <div className="max-w-xl">
            <div
              className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/10 bg-white/95 px-3.5 py-1.5 shadow-xs backdrop-blur-sm"
              aria-hidden="true"
            >
              <span className="h-2 w-2 rounded-full bg-[var(--brand-green)] animate-live-pulse" />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.09em] text-secondary">
                RiskRule Editorial
              </span>
            </div>

            <h1 className="text-balance font-display text-[40px] font-bold leading-[1.03] tracking-[-0.036em] text-primary sm:text-[50px] lg:text-[56px]">
              Trading Journal &amp; Discipline Blog
            </h1>

            <p className="mt-5 max-w-[46ch] text-pretty text-[16.5px] leading-[1.68] text-secondary sm:text-[18px]">
              Practical guides on trade journaling, performance analytics, risk management, and building consistent
              trading habits.
            </p>

            {/* 3-Item Topic Strip */}
            <div
              className="mt-8 grid grid-cols-1 gap-4 sm:flex sm:items-center sm:gap-0 sm:divide-x sm:divide-primary/10"
              aria-hidden="true"
            >
              {heroTopics.map((topic, idx) => {
                const Icon = topic.icon;
                return (
                  <div
                    key={topic.line1}
                    className={cn(
                      'flex items-center gap-3',
                      idx > 0 && 'sm:pl-5',
                      idx < heroTopics.length - 1 && 'sm:pr-5',
                    )}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#22C55E]/20 bg-[#E5F8ED] text-[#0E9F6E] shadow-xs">
                      <Icon size={18} strokeWidth={1.85} />
                    </span>
                    <span className="text-[13px] font-medium leading-[1.3] text-primary/85">
                      <span className="block">{topic.line1}</span>
                      <span className="block">{topic.line2}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right 3D Laptop & Checklist Visual */}
          <div className="relative mx-auto w-full max-w-[560px] lg:mx-0 lg:max-w-none" aria-hidden="true">
            <img
              src="/blog/blog-hero-visual.png"
              alt=""
              width={960}
              height={640}
              loading="eager"
              decoding="async"
              className="aspect-[3/2] w-full rounded-3xl object-cover lg:scale-[1.06]"
              style={{
                maskImage:
                  'radial-gradient(ellipse 88% 88% at 50% 50%, black 66%, transparent 100%)',
                WebkitMaskImage:
                  'radial-gradient(ellipse 88% 88% at 50% 50%, black 66%, transparent 100%)',
              }}
            />
          </div>
        </div>
      </section>

      {/* Pillar Guide / Latest Articles Section */}
      <section className="py-14 sm:py-16 lg:py-20" aria-labelledby="latest-articles-heading">
        <div className={container}>
          <div className="mb-8 flex flex-col gap-4 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p
                className="font-mono text-[11.5px] font-bold uppercase tracking-[0.11em] text-[#047857]"
                aria-hidden="true"
              >
                Pillar Guide
              </p>
              <h2
                id="latest-articles-heading"
                className="mt-1.5 font-display text-[28px] font-bold leading-tight tracking-[-0.03em] text-primary sm:text-[34px]"
              >
                Latest Articles
              </h2>
            </div>

            <p className="max-w-sm text-[14.5px] leading-6 text-secondary sm:border-l sm:border-primary/15 sm:pl-5">
              In-depth guides written for traders who want clearer data and stronger discipline.
            </p>
          </div>

          {/* Luminous Featured Article Card */}
          {featured && (
            <article className="group relative grid overflow-hidden rounded-[28px] border border-primary/[0.08] bg-white shadow-[0_24px_60px_-24px_rgba(34,197,94,0.28),0_4px_20px_-6px_rgba(15,23,42,0.06)] transition-[box-shadow,border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-[#22C55E]/25 hover:shadow-[0_28px_70px_-22px_rgba(34,197,94,0.34),0_8px_28px_-8px_rgba(15,23,42,0.08)] lg:grid-cols-[1.06fr_1fr]">
              <Link
                to={featured.path}
                onMouseEnter={() => preloadRouteChunks(featured.path)}
                className="relative block overflow-hidden bg-gradient-to-br from-[#F2FBF5] via-[#E8F8EE] to-[#DBF4E5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent lg:h-full"
                aria-label={featured.headline}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-5 top-5 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#0B1C18]/92 px-3.5 py-1.5 font-mono text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[#86EFAC] shadow-sm backdrop-blur-sm"
                >
                  <BookOpen size={12} />
                  Featured Guide
                </span>
                <img
                  src={featured.image}
                  alt={featured.imageAlt}
                  width={featured.imageWidth}
                  height={featured.imageHeight}
                  loading="eager"
                  decoding="async"
                  className="aspect-[1200/630] w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.025] lg:aspect-auto lg:h-full"
                />
              </Link>

              <div className="flex flex-col justify-between p-6 sm:p-8 lg:p-10">
                <div>
                  <div className="flex flex-wrap items-center gap-x-3.5 gap-y-2 text-[13px] text-secondary">
                    <span className="rounded-full border border-[#22C55E]/25 bg-[#E6F9EE] px-3 py-0.5 text-[12px] font-semibold text-[#047857]">
                      {featured.category}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar size={14} className="text-tertiary" aria-hidden="true" />
                      <time dateTime={featured.publishedDate}>{featured.publishedLabel}</time>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock size={14} className="text-tertiary" aria-hidden="true" />
                      {featured.readTime}
                    </span>
                  </div>

                  <h2 className="mt-5 font-display text-[24px] font-bold leading-[1.15] tracking-[-0.025em] text-primary sm:text-[29px]">
                    <Link
                      to={featured.path}
                      onMouseEnter={() => preloadRouteChunks(featured.path)}
                      className="rounded-md outline-none transition-colors hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      {featured.headline}
                    </Link>
                  </h2>

                  <p className="mt-4 text-[15.5px] leading-[1.68] text-secondary">
                    {featured.excerpt}
                  </p>

                  {/* 3 Outlined Pill Chips */}
                  <div className="mt-6 flex flex-wrap gap-2.5" aria-hidden="true">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/10 bg-[#F8FBF9] px-3.5 py-1.5 text-[12.5px] font-medium text-primary/85">
                      <FileText size={14} className="text-secondary" />2 Reference Tables
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/10 bg-[#F8FBF9] px-3.5 py-1.5 text-[12.5px] font-medium text-primary/85">
                      <HelpCircle size={14} className="text-secondary" />7 FAQs
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/10 bg-[#F8FBF9] px-3.5 py-1.5 text-[12.5px] font-medium text-primary/85">
                      <ShieldCheck size={14} className="text-secondary" />
                      Risk Discipline
                    </span>
                  </div>
                </div>

                <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-primary/[0.08] pt-5">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-[#22C55E]/30 bg-[#0B1C18] font-mono text-[11px] font-bold text-[#86EFAC]"
                      aria-hidden="true"
                    >
                      RR
                    </span>
                    <span className="text-[13.5px] font-medium text-secondary">By {featured.author}</span>
                  </div>

                  <Link
                    to={featured.path}
                    onMouseEnter={() => preloadRouteChunks(featured.path)}
                    className={cn(btnPrimary, 'group/btn h-10 rounded-full px-5 text-[14px]')}
                  >
                    Read full guide
                    <ArrowRight
                      size={15}
                      aria-hidden="true"
                      className="transition-transform duration-150 group-hover/btn:translate-x-0.5"
                    />
                  </Link>
                </div>
              </div>
            </article>
          )}

          {rest.length > 0 && (
            <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {rest.map(post => (
                <article
                  key={post.slug}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-primary/10 bg-surface shadow-card transition-[box-shadow,border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-card-hover"
                >
                  <Link
                    to={post.path}
                    onMouseEnter={() => preloadRouteChunks(post.path)}
                    className="block overflow-hidden bg-surface-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
                    aria-label={post.headline}
                  >
                    <img
                      src={post.image}
                      alt={post.imageAlt}
                      width={post.imageWidth}
                      height={post.imageHeight}
                      loading="lazy"
                      decoding="async"
                      className="aspect-[1200/630] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                    />
                  </Link>
                  <div className="flex flex-1 flex-col justify-between p-6">
                    <div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px] text-tertiary">
                        <span className="rounded-full border border-[var(--brand-green)]/25 bg-[var(--brand-green)]/10 px-2.5 py-0.5 text-[11.5px] font-semibold text-accent">
                          {post.category}
                        </span>
                        <time dateTime={post.publishedDate}>{post.publishedLabel}</time>
                        <span>{post.readTime}</span>
                      </div>
                      <h2 className="mt-3.5 font-display text-[20px] font-bold leading-snug tracking-[-0.02em] text-primary">
                        <Link
                          to={post.path}
                          onMouseEnter={() => preloadRouteChunks(post.path)}
                          className="rounded-md outline-none transition-colors hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
                        >
                          {post.headline}
                        </Link>
                      </h2>
                      <p className="mt-2.5 text-[14.5px] leading-6 text-secondary">{post.excerpt}</p>
                    </div>
                    <div className="mt-5 flex items-center justify-between border-t border-primary/10 pt-4">
                      <span className="text-[13px] font-medium text-tertiary">By {post.author}</span>
                      <Link
                        to={post.path}
                        onMouseEnter={() => preloadRouteChunks(post.path)}
                        className="inline-flex items-center gap-1.5 rounded-md text-[14px] font-semibold text-accent outline-none transition-colors hover:text-accent-hover focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        Read article
                        <ArrowRight size={14} aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Dark-Emerald Glassmorphic CTA Banner */}
      <section className="pb-16 sm:pb-24" aria-label="Get started">
        <div className={container}>
          <div className="relative overflow-hidden rounded-[28px] border border-[#173634] bg-[#081920] shadow-[0_28px_65px_-22px_rgba(8,25,32,0.55)]">
            {/* Ambient emerald aurora glows */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
              <div className="absolute -bottom-24 right-[10%] h-[22rem] w-[30rem] rounded-full bg-[#22C55E]/[0.24] blur-[95px]" />
              <div className="absolute -top-20 right-[-6%] h-[18rem] w-[20rem] rounded-full bg-[#0E9F6E]/[0.20] blur-[80px]" />
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#4ADE80]/40 to-transparent" />
            </div>

            <div className="relative grid items-center gap-10 p-8 sm:p-12 lg:grid-cols-[1.05fr_0.95fr] lg:px-14 lg:py-14">
              {/* Left CTA Copy */}
              <div>
                <h2 className="max-w-lg text-balance font-display text-[30px] font-bold leading-[1.08] tracking-[-0.03em] text-white sm:text-[38px] lg:text-[42px]">
                  Turn every trading session into clearer insights
                </h2>
                <p className="mt-4 max-w-md text-[15.5px] leading-[1.68] text-slate-300 sm:text-[16.5px]">
                  Organise your trades, monitor your rules, and review your behaviour in one RiskRule workspace.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link to="/signup" className={cn(btnPrimary, 'h-11 rounded-full px-6 text-[15px]')}>
                    Start free
                  </Link>
                  <Link
                    to="/pricing"
                    className="inline-flex h-11 items-center justify-center rounded-full border border-white/25 bg-white/[0.04] px-6 text-[15px] font-semibold text-white transition-colors hover:border-white/40 hover:bg-white/10 outline-none focus-visible:ring-2 focus-visible:ring-[#4ADE80]"
                  >
                    See pricing
                  </Link>
                </div>
              </div>

              {/* Right 3D Glassmorphic UI Composition (purely decorative) */}
              <div
                aria-hidden="true"
                className="relative mx-auto flex w-full max-w-[440px] items-center justify-center py-2 lg:mx-0 lg:ml-auto"
              >
                <div
                  className="relative w-full"
                  style={{ perspective: '1000px' }}
                >
                  <div
                    className="grid grid-cols-[1.35fr_0.75fr] gap-3.5 sm:gap-4"
                    style={{ transform: 'rotateY(-12deg) rotateX(6deg) rotateZ(-2deg)' }}
                  >
                    {/* Main Checklist Glass Card */}
                    <div className="flex flex-col justify-center gap-3 rounded-2xl border border-[#4ADE80]/25 bg-gradient-to-br from-white/[0.11] to-white/[0.03] p-4 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-md sm:p-5">
                      <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#0B1C18]/55 px-3.5 py-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#22C55E] text-[#052e16] shadow-[0_0_16px_rgba(34,197,94,0.55)]">
                          <Check size={16} strokeWidth={3} />
                        </span>
                        <span className="text-[13.5px] font-medium text-white/95">Log trades</span>
                      </div>

                      <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#0B1C18]/55 px-3.5 py-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#22C55E] text-[#052e16] shadow-[0_0_16px_rgba(34,197,94,0.55)]">
                          <Check size={16} strokeWidth={3} />
                        </span>
                        <span className="text-[13.5px] font-medium text-white/95">Follow rules</span>
                      </div>

                      <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#0B1C18]/40 px-3.5 py-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-white/25 bg-white/[0.04]" />
                        <span className="text-[13.5px] font-medium text-white/80">Review performance</span>
                      </div>
                    </div>

                    {/* Right Column Mini Glass Cards */}
                    <div className="flex flex-col gap-3.5 sm:gap-4">
                      {/* Mini Histogram Card */}
                      <div className="flex flex-1 items-end justify-between gap-1.5 rounded-2xl border border-[#4ADE80]/25 bg-gradient-to-br from-white/[0.11] to-white/[0.03] p-4 shadow-[0_18px_40px_-15px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-md">
                        {ctaHistogram.map((h, i) => (
                          <span
                            key={i}
                            className="w-2.5 rounded-t-sm bg-gradient-to-t from-[#0E9F6E] to-[#4ADE80] shadow-[0_0_12px_rgba(74,222,128,0.4)]"
                            style={{ height: `${Math.round(h * 0.56)}px` }}
                          />
                        ))}
                      </div>

                      {/* Mini Donut Ring Card */}
                      <div className="flex items-center justify-center rounded-2xl border border-[#4ADE80]/25 bg-gradient-to-br from-white/[0.11] to-white/[0.03] p-4 shadow-[0_18px_40px_-15px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,255,255,0.18)] backdrop-blur-md">
                        <svg viewBox="0 0 80 80" className="h-16 w-16 sm:h-20 sm:w-20">
                          <defs>
                            <linearGradient id="ctaRingGrad" x1="0" y1="0" x2="1" y2="1">
                              <stop offset="0%" stopColor="#4ADE80" />
                              <stop offset="100%" stopColor="#16A34A" />
                            </linearGradient>
                          </defs>
                          <circle
                            cx="40"
                            cy="40"
                            r="28"
                            fill="none"
                            stroke="rgba(255,255,255,0.12)"
                            strokeWidth="10"
                          />
                          <circle
                            cx="40"
                            cy="40"
                            r="28"
                            fill="none"
                            stroke="url(#ctaRingGrad)"
                            strokeWidth="10"
                            strokeLinecap="round"
                            strokeDasharray="132 44"
                            transform="rotate(-90 40 40)"
                            style={{ filter: 'drop-shadow(0 0 8px rgba(74,222,128,0.45))' }}
                          />
                        </svg>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
