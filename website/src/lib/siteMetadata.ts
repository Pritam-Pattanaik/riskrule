import { HOME_FAQS, HOME_SEO_METADATA } from './homeSeoContent';
import {
  WHAT_IS_TRADING_JOURNAL_CANONICAL,
  WHAT_IS_TRADING_JOURNAL_IMAGE_ALT,
  WHAT_IS_TRADING_JOURNAL_IMAGE_URL,
  WHAT_IS_TRADING_JOURNAL_META,
  WHAT_IS_TRADING_JOURNAL_SCHEMAS,
} from './blogPosts';

const siteUrl = 'https://riskrule.in';
const previewImage = `${siteUrl}/og-image.png`;
const previewImageAlt = 'RiskRule — Trading Journal, Rule Tracker & Lunar AI Coach';

interface PageSeoConfig {
  title: string;
  description: string;
  canonical?: string;
  ogType?: 'website' | 'article';
  image?: string;
  imageAlt?: string;
  imageWidth?: string;
  imageHeight?: string;
  articleMeta?: {
    publishedTime: string;
    modifiedTime: string;
    section: string;
  };
  structuredData?: readonly Record<string, unknown>[];
}

export const publicPages: Record<string, PageSeoConfig> = {
  '/': HOME_SEO_METADATA,
  '/workspace': {
    title: 'Trading Journal Workspace | RiskRule',
    description: 'Explore how RiskRule brings trade history, performance charts, and trading reviews into one workspace.',
  },
  '/features': {
    title: 'Trading Journal Features | RiskRule',
    description: 'Explore broker imports, trade journaling, P&L analytics, and tools for reviewing your trading discipline.',
  },
  '/ai-coach': {
    title: 'Lunar AI Trading Coach | RiskRule',
    description: 'See how Lunar AI helps you review trades, identify recurring habits, and reflect on your trading decisions.',
  },
  '/prop-traders': {
    title: 'Trading Journal for Prop Traders | RiskRule',
    description: 'Use RiskRule to journal your trades, review drawdowns, and track how closely you follow your trading rules.',
  },
  '/pricing': {
    title: 'Trading Journal Plans and Pricing | RiskRule',
    description: 'Compare RiskRule plans and see which trade journaling, analytics, and coaching tools suit your workflow.',
  },
  '/faq': {
    title: 'Trading Journal FAQ | RiskRule',
    description: 'Find answers to common questions about RiskRule, broker connections, trade analytics, and account settings.',
  },
  '/blog': {
    title: 'Trading Journal & Risk Management Blog | RiskRule',
    description: 'Guides on trading journals, performance tracking, trading analytics, and discipline for traders in India.',
  },
  '/blog/what-is-a-trading-journal': {
    title: WHAT_IS_TRADING_JOURNAL_META.title,
    description: WHAT_IS_TRADING_JOURNAL_META.description,
    canonical: WHAT_IS_TRADING_JOURNAL_CANONICAL,
    ogType: 'article',
    image: WHAT_IS_TRADING_JOURNAL_IMAGE_URL,
    imageAlt: WHAT_IS_TRADING_JOURNAL_IMAGE_ALT,
    imageWidth: '1200',
    imageHeight: '630',
    articleMeta: {
      publishedTime: WHAT_IS_TRADING_JOURNAL_META.publishedDate,
      modifiedTime: WHAT_IS_TRADING_JOURNAL_META.publishedDate,
      section: WHAT_IS_TRADING_JOURNAL_META.articleSection,
    },
    structuredData: WHAT_IS_TRADING_JOURNAL_SCHEMAS,
  },
  '/changelog': {
    title: 'Product Changelog | RiskRule',
    description: 'Browse RiskRule product updates and changes to the trading journal, analytics, and coaching tools.',
  },
  '/about': {
    title: 'About RiskRule | Trading Journal and Analytics',
    description: 'Learn about RiskRule and its approach to trade journaling, performance tracking, and trading discipline.',
  },
  '/privacy': {
    title: 'Privacy Policy | RiskRule',
    description: 'Read how RiskRule handles personal information, account data, and trading records.',
  },
  '/cookie-policy': {
    title: 'Cookie Policy | RiskRule',
    description: 'Learn how RiskRule uses essential cookies, optional Google Analytics 4, and how to manage or withdraw your consent.',
  },
  '/terms': {
    title: 'Terms of Service | RiskRule',
    description: 'Read the terms that apply to RiskRule accounts and use of the trading journal.',
  },
};

export function normalizePagePath(pathname: string) {
  return pathname.replace(/\/+$/, '') || '/';
}

function buildSocialMeta(
  title: string,
  description: string,
  url?: string,
  options?: Pick<PageSeoConfig, 'ogType' | 'image' | 'imageAlt' | 'imageWidth' | 'imageHeight' | 'articleMeta'>,
) {
  const image = options?.image ?? previewImage;
  const imageAlt = options?.imageAlt ?? previewImageAlt;
  const imageWidth = options?.imageWidth ?? '1200';
  const imageHeight = options?.imageHeight ?? '630';
  const ogType = options?.ogType ?? 'website';

  return {
    description,
    'og:type': ogType,
    'og:site_name': 'RiskRule',
    'og:title': title,
    'og:description': description,
    ...(url ? { 'og:url': url } : {}),
    'og:image': image,
    'og:image:secure_url': image,
    'og:image:type': 'image/png',
    'og:image:width': imageWidth,
    'og:image:height': imageHeight,
    'og:image:alt': imageAlt,
    ...(options?.articleMeta
      ? {
          'article:published_time': options.articleMeta.publishedTime,
          'article:modified_time': options.articleMeta.modifiedTime,
          'article:section': options.articleMeta.section,
        }
      : {}),
    'twitter:card': 'summary_large_image',
    'twitter:title': title,
    'twitter:description': description,
    'twitter:image': image,
    'twitter:image:alt': imageAlt,
  };
}

export function getPageMetadata(pathname: string) {
  const path = normalizePagePath(pathname);
  const page = Object.hasOwn(publicPages, path) ? publicPages[path] : undefined;
  if (!page) {
    const fallback = publicPages['/'];
    return {
      title: 'RiskRule',
      meta: {
        robots: 'noindex',
        ...buildSocialMeta(fallback.title, fallback.description),
      },
    };
  }

  const { title, description } = page;
  const canonical = page.canonical ?? `${siteUrl}${path}`;
  return {
    title,
    canonical,
    meta: buildSocialMeta(title, description, canonical, page),
    structuredData:
      page.structuredData ??
      (path === '/'
        ? [
            {
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name: 'RiskRule',
              url: canonical,
              description,
            },
            {
              '@context': 'https://schema.org',
              '@type': 'FAQPage',
              mainEntity: HOME_FAQS.map(({ question, answer }) => ({
                '@type': 'Question',
                name: question,
                acceptedAnswer: {
                  '@type': 'Answer',
                  text: answer,
                },
              })),
            },
          ]
        : undefined),
  };
}
