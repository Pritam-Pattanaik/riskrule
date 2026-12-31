import { Link } from 'react-router-dom';
import { ArrowRight, Calendar, Clock } from 'lucide-react';
import { PageHero, Section, CtaBand, card } from '../../components/marketing/MarketingBits';
import { BLOG_POSTS } from '../../lib/blogPosts';
import { preloadRouteChunks } from '../../lib/prefetch';
import { cn } from '../../lib/cn';

export default function BlogIndexPage() {
  return (
    <div className="w-full bg-canvas text-primary">
      <PageHero
        title="Trading Journal & Discipline Blog"
        lead="Practical guides on trade journaling, performance analytics, risk management, and building consistent trading habits."
      />

      <Section
        title="Latest Articles"
        lead="In-depth guides written for traders who want clearer data and stronger discipline."
      >
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {BLOG_POSTS.map((post, index) => (
            <article
              key={post.slug}
              className={cn(
                card,
                'group flex flex-col overflow-hidden transition-[box-shadow,border-color,transform] duration-200 hover:-translate-y-0.5 hover:border-primary/20 hover:shadow-card-hover',
                index === 0 && 'md:col-span-2 lg:grid lg:grid-cols-[1.15fr_1fr]',
              )}
            >
              <Link
                to={post.path}
                onMouseEnter={() => preloadRouteChunks(post.path)}
                className={cn(
                  'block overflow-hidden bg-surface-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent',
                  index === 0 && 'lg:h-full',
                )}
                aria-label={post.headline}
              >
                <img
                  src={post.image}
                  alt={post.imageAlt}
                  width={post.imageWidth}
                  height={post.imageHeight}
                  loading={index === 0 ? 'eager' : 'lazy'}
                  decoding="async"
                  className={cn(
                    'aspect-[1200/630] w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]',
                    index === 0 && 'lg:h-full lg:aspect-auto',
                  )}
                />
              </Link>

              <div className="flex flex-1 flex-col justify-between p-6 sm:p-7">
                <div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-tertiary">
                    <span className="rounded-full border border-[var(--brand-green)]/25 bg-[var(--brand-green)]/10 px-2.5 py-0.5 text-[12px] font-semibold text-accent">
                      {post.category}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar size={14} aria-hidden="true" />
                      <time dateTime={post.publishedDate}>{post.publishedLabel}</time>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock size={14} aria-hidden="true" />
                      {post.readTime}
                    </span>
                  </div>

                  <h2 className="mt-4 font-display text-[22px] font-bold leading-tight tracking-[-0.02em] text-primary sm:text-[26px]">
                    <Link
                      to={post.path}
                      onMouseEnter={() => preloadRouteChunks(post.path)}
                      className="rounded-md outline-none transition-colors hover:text-accent focus-visible:ring-2 focus-visible:ring-accent"
                    >
                      {post.headline}
                    </Link>
                  </h2>

                  <p className="mt-3 text-[15px] leading-6 text-secondary">
                    {post.excerpt}
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between border-t border-primary/10 pt-4">
                  <span className="text-[13px] font-medium text-tertiary">By {post.author}</span>
                  <Link
                    to={post.path}
                    onMouseEnter={() => preloadRouteChunks(post.path)}
                    className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-accent outline-none transition-colors hover:text-accent-hover focus-visible:ring-2 focus-visible:ring-accent rounded-md"
                  >
                    Read article
                    <ArrowRight
                      size={15}
                      aria-hidden="true"
                      className="transition-transform duration-150 group-hover:translate-x-0.5"
                    />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </Section>

      <CtaBand
        title="Turn every trading session into clearer insights"
        lead="Organise your trades, monitor your rules, and review your behaviour in one RiskRule workspace."
      />
    </div>
  );
}
