import { HOME_FAQS, HOME_SEO_METADATA } from './homeSeoContent';

const siteUrl = 'https://www.riskrule.in';
const previewImage = `${siteUrl}/og-image.png`;
const previewImageAlt = 'RiskRule — Trading Journal, Rule Tracker & Lunar AI Coach';

export const publicPages = {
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
} as const;

export function normalizePagePath(pathname: string) {
  return pathname.replace(/\/+$/, '') || '/';
}

function buildSocialMeta(title: string, description: string, url?: string) {
  return {
    description,
    'og:type': 'website',
    'og:site_name': 'RiskRule',
    'og:title': title,
    'og:description': description,
    ...(url ? { 'og:url': url } : {}),
    'og:image': previewImage,
    'og:image:secure_url': previewImage,
    'og:image:type': 'image/png',
    'og:image:width': '1200',
    'og:image:height': '630',
    'og:image:alt': previewImageAlt,
    'twitter:card': 'summary_large_image',
    'twitter:title': title,
    'twitter:description': description,
    'twitter:image': previewImage,
    'twitter:image:alt': previewImageAlt,
  };
}

export function getPageMetadata(pathname: string) {
  const path = normalizePagePath(pathname);
  const page = Object.hasOwn(publicPages, path) ? publicPages[path as keyof typeof publicPages] : undefined;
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
  const canonical = `${siteUrl}${path}`;
  return {
    title,
    canonical,
    meta: buildSocialMeta(title, description, canonical),
    structuredData: path === '/' ? [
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
    ] : undefined,
  };
}
