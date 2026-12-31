export interface BlogFaqItem {
  question: string;
  answer: string;
}

export interface BlogPostSummary {
  slug: string;
  path: string;
  canonical: string;
  title: string;
  headline: string;
  description: string;
  excerpt: string;
  category: string;
  publishedDate: string;
  publishedLabel: string;
  readTime: string;
  author: string;
  image: string;
  imageUrl: string;
  imageAlt: string;
  imageWidth: number;
  imageHeight: number;
}

export const WHAT_IS_TRADING_JOURNAL_SLUG = 'what-is-a-trading-journal';
export const WHAT_IS_TRADING_JOURNAL_CANONICAL =
  'https://riskrule.in/blog/what-is-a-trading-journal/';
export const WHAT_IS_TRADING_JOURNAL_IMAGE_PATH = '/blog/what-is-a-trading-journal.png';
export const WHAT_IS_TRADING_JOURNAL_IMAGE_URL =
  'https://riskrule.in/blog/what-is-a-trading-journal.png';
export const WHAT_IS_TRADING_JOURNAL_IMAGE_ALT =
  'RiskRule AI-powered trading journal and trading performance analytics workspace overview';

export const WHAT_IS_TRADING_JOURNAL_META = {
  title: 'Best Trading Journal Software in India | RiskRule',
  description:
    'Learn what a trading journal is, how to track trading performance and improve discipline. Explore RiskRule an AI-powered trading journal software in India.',
  canonical: WHAT_IS_TRADING_JOURNAL_CANONICAL,
  publishedDate: '2026-12-31',
  publishedLabel: '31 December 2026',
  articleSection: 'Trading Education',
  readTime: '7 min read',
  author: 'RiskRule',
  headline:
    'What Is a Trading Journal? How to Track, Analyse and Improve Your Trading Performance',
  schemaDescription:
    'Learn what a trading journal is, how to track trading performance, analyse trades and improve trading discipline with AI-powered trading journal software.',
} as const;

export const WHAT_IS_TRADING_JOURNAL_FAQS: readonly BlogFaqItem[] = [
  {
    question: 'What is the purpose of a trading journal?',
    answer:
      'The purpose of a trading journal is to record and analyse trading activity. It helps traders evaluate their strategies, monitor performance, identify repeated mistakes and improve trading discipline through historical data.',
  },
  {
    question: 'How do I maintain a trading journal?',
    answer:
      'Record every trade with details such as entry and exit prices, position size, strategy, stop-loss, profit or loss and the reason for entering the trade. Review the records regularly to identify patterns and evaluate whether you are following your trading plan.',
  },
  {
    question: 'What is the best trading journal software in India?',
    answer:
      "The best trading journal software depends on a trader's requirements. Important features to evaluate include trade tracking, broker integration, performance analytics, risk management tools, behavioural insights, data security and pricing. Traders should choose a platform that supports their trading style and workflow.",
  },
  {
    question: 'Can a trading journal help reduce trading losses?',
    answer:
      'A trading journal cannot guarantee fewer losses or profitable trades. However, it can help traders identify repeated mistakes, understand risk exposure and recognise behaviours such as revenge trading and overtrading. Acting on these insights may help traders avoid repeating preventable mistakes.',
  },
  {
    question: 'What is AI-powered trading journal software?',
    answer:
      'AI-powered trading journal software uses artificial intelligence to analyse trading information and provide insights into performance or behavioural patterns. Depending on the platform, it may help identify recurring mistakes, evaluate trading habits and support more structured performance reviews.',
  },
  {
    question: 'How often should I review my trading journal?',
    answer:
      'Traders should ideally review their journal after each trading session and conduct a more detailed weekly or monthly performance review. Regular reviews help identify patterns early and evaluate progress over time.',
  },
  {
    question: 'Does RiskRule provide trading signals?',
    answer:
      'RiskRule is designed around trading journaling, performance analytics, behavioural coaching and risk management rather than promising guaranteed trading signals or profits. Its purpose is to help traders understand their decisions and follow predefined discipline rules.',
  },
] as const;

export const WHAT_IS_TRADING_JOURNAL_SCHEMAS = [
  {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    '@id': 'https://riskrule.in/blog/what-is-a-trading-journal/#article',
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': 'https://riskrule.in/blog/what-is-a-trading-journal/',
    },
    headline: WHAT_IS_TRADING_JOURNAL_META.headline,
    description: WHAT_IS_TRADING_JOURNAL_META.schemaDescription,
    image: [WHAT_IS_TRADING_JOURNAL_IMAGE_URL],
    author: {
      '@type': 'Organization',
      name: 'RiskRule',
      url: 'https://riskrule.in/',
    },
    publisher: {
      '@type': 'Organization',
      '@id': 'https://riskrule.in/#organization',
      name: 'RiskRule',
      url: 'https://riskrule.in/',
    },
    datePublished: '2026-12-31',
    dateModified: '2026-12-31',
    articleSection: 'Trading Education',
    keywords: [
      'best Trading Journal software in India',
      'AI-Powered Trading Journal Platform in India',
      'Trading analytics software in India',
      'Trading Performance Analysis software',
      'How to Track Trading Performance',
    ],
    about: [
      {
        '@type': 'Thing',
        name: 'Trading Journal',
      },
      {
        '@type': 'Thing',
        name: 'Trading Performance Analysis',
      },
      {
        '@type': 'Thing',
        name: 'Trading Risk Management',
      },
      {
        '@type': 'Thing',
        name: 'Trading Discipline',
      },
    ],
    mentions: {
      '@type': 'SoftwareApplication',
      '@id': 'https://riskrule.in/#software',
      name: 'RiskRule',
      url: 'https://riskrule.in/',
    },
    inLanguage: 'en-IN',
  },
  {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': 'https://riskrule.in/blog/what-is-a-trading-journal/#faq',
    mainEntity: WHAT_IS_TRADING_JOURNAL_FAQS.map(({ question, answer }) => ({
      '@type': 'Question',
      name: question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: answer,
      },
    })),
  },
] as const;

export const BLOG_POSTS: readonly BlogPostSummary[] = [
  {
    slug: WHAT_IS_TRADING_JOURNAL_SLUG,
    path: `/blog/${WHAT_IS_TRADING_JOURNAL_SLUG}/`,
    canonical: WHAT_IS_TRADING_JOURNAL_CANONICAL,
    title: WHAT_IS_TRADING_JOURNAL_META.title,
    headline: WHAT_IS_TRADING_JOURNAL_META.headline,
    description: WHAT_IS_TRADING_JOURNAL_META.description,
    excerpt:
      'Every trade tells a story. Learn what a trading journal is, what details to record, how to track performance metrics, and how RiskRule brings analytics and discipline controls together.',
    category: WHAT_IS_TRADING_JOURNAL_META.articleSection,
    publishedDate: WHAT_IS_TRADING_JOURNAL_META.publishedDate,
    publishedLabel: WHAT_IS_TRADING_JOURNAL_META.publishedLabel,
    readTime: WHAT_IS_TRADING_JOURNAL_META.readTime,
    author: WHAT_IS_TRADING_JOURNAL_META.author,
    image: WHAT_IS_TRADING_JOURNAL_IMAGE_PATH,
    imageUrl: WHAT_IS_TRADING_JOURNAL_IMAGE_URL,
    imageAlt: WHAT_IS_TRADING_JOURNAL_IMAGE_ALT,
    imageWidth: 1200,
    imageHeight: 630,
  },
] as const;
