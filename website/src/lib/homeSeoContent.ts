export interface SeoFaqItem {
  question: string;
  answer: string;
}

export interface SeoLabeledItem {
  label: string;
  description: string;
}

export interface SeoPlanItem {
  heading: string;
  description: string;
  billingNote?: string;
  features: readonly string[];
  featured?: boolean;
}

export const HOME_SEO_METADATA = {
  title: 'Trading Journal & Risk Management Software in India | RiskRule',
  description:
    'RiskRule is an AI-powered trading journal and risk management software that track trades, analyse performance, prevent revenge trading and enforce trading rules for traders.',
} as const;

export const HOME_FAQS: readonly SeoFaqItem[] = [
  {
    question: 'What is RiskRule?',
    answer:
      'RiskRule is an AI-powered trading journal and risk management software that helps traders track their trades, analyse performance, monitor trading behaviour and follow predefined trading rules.',
  },
  {
    question: 'What is an AI Trading Journal?',
    answer:
      'An AI trading journal combines trade tracking and performance analysis with artificial intelligence to help traders understand their trading patterns, identify behavioural trends and review their decisions.',
  },
  {
    question: 'How does RiskRule help with Revenge Trading Prevention?',
    answer:
      'RiskRule helps traders identify patterns associated with revenge trading through trading analytics, behavioural insights and predefined trading rules. Its trade-blocking functionality can also help enforce specific limits when configured conditions are met.',
  },
  {
    question: 'How does the consecutive-loss trading rule work?',
    answer:
      'When a trader sets a rule to stop trading after two consecutive losses, RiskRule issues a warning after the second losing trade. If the trader continues and completes a third trade, the account is blocked for the remainder of that trading session. Trading can resume in the next eligible session.',
  },
  {
    question: 'Can RiskRule help with Overtrading Prevention?',
    answer:
      'Yes. RiskRule supports Overtrading Prevention through trade monitoring, predefined rules, behavioural analysis and available trade-blocking features. These tools help traders recognise excessive trading activity and follow their planned limits.',
  },
  {
    question: 'What is Trading Rule Enforcement?',
    answer:
      'Trading Rule Enforcement means monitoring predefined trading conditions and applying configured warnings or restrictions when those conditions are reached. RiskRule is designed to help traders follow their personal trading rules more consistently.',
  },
  {
    question: 'What is Lunar AI?',
    answer:
      "Lunar AI is RiskRule's AI-powered trading coach. It analyses available trading information to provide insights into trading performance, risk management and behavioural patterns.",
  },
  {
    question: 'Does RiskRule provide trading analytics?',
    answer:
      'Yes. RiskRule provides trading analytics to help users review important performance metrics such as profit and loss, win rate, risk-to-reward ratio, drawdown and trading expectancy, subject to the features available in their plan.',
  },
  {
    question: 'Is RiskRule suitable for traders in India?',
    answer:
      'RiskRule is designed for traders who want to organise their trading activity, analyse performance and improve risk management. Its suitability depends on the supported platforms, integrations and features available to each user.',
  },
  {
    question: 'Which brokers and trading platforms does RiskRule support?',
    answer:
      'RiskRule supports selected broker and trading platform integrations. Visit the integrations section or contact the team for the latest list of supported platforms and connection methods.',
  },
  {
    question: 'Can beginners use RiskRule?',
    answer:
      'Yes. Traders at different experience levels can use trading journal and risk management tools to organise trade records, review performance and develop more structured trading habits.',
  },
  {
    question: 'Does RiskRule provide buy or sell signals?',
    answer:
      'RiskRule is designed for trading journaling, analytics, behavioural insights and risk management. It is not intended to provide guaranteed trading signals or guaranteed returns.',
  },
  {
    question: 'Can I manually add trades to my trading journal?',
    answer:
      'Manual trade entry is available where supported, allowing traders to maintain records and review their trading activity.',
  },
  {
    question: 'Does RiskRule guarantee better trading results?',
    answer:
      "No. RiskRule provides tools for trade tracking, performance analysis, AI-powered insights and risk management. Trading outcomes depend on individual decisions, market conditions and the user's trading strategy.",
  },
  {
    question: 'What are the available RiskRule subscription plans?',
    answer:
      'RiskRule offers Starter, PRO and ELITE plans. Visit the pricing page for current subscription costs, feature access and plan limits.',
  },
] as const;

export const HOME_HERO_CONTENT = {
  heading: 'AI-Powered Trading Journal and Risk Management Platform',
  cta: 'Use RiskRule Free Now',
} as const;

export const HOME_WORKSPACE_CONTENT = {
  heading: 'Take Control of Your Trading with One Intelligent Workspace',
  body: 'Bring your trading activity, performance insights and risk management tools together in one place. RiskRule goes beyond a basic trade tracker by helping you understand your trading decisions, recognise behavioural patterns and review your performance.',
  listHeading: 'Explore the key features:',
  features: [
    {
      label: 'Automated Trade Tracking:',
      description: 'Sync supported trading accounts and organise your trade history.',
    },
    {
      label: 'Trading Journal:',
      description: 'Record and review individual trades, trading sessions and performance patterns.',
    },
    {
      label: 'AI Trading Coach:',
      description: 'Understand your behavioural patterns and receive AI-powered insights through Lunar AI.',
    },
    {
      label: 'Risk Management:',
      description: 'Set trading rules and monitor your predefined risk limits.',
    },
    {
      label: 'Trading Analytics:',
      description: 'Analyse P&L, win rate, risk-to-reward ratio, drawdowns and trading expectancy.',
    },
    {
      label: 'Trading Discipline:',
      description: 'Identify emotional trading patterns and work towards more consistent execution.',
    },
  ] satisfies readonly SeoLabeledItem[],
} as const;

export const HOME_HOW_IT_WORKS_CONTENT = {
  heading: 'How RiskRule Works',
  lead: 'Getting started with RiskRule is designed to be straightforward.',
  steps: [
    {
      title: 'Step 1: Connect Your Trading Account',
      body: 'Connect a supported trading account or platform to bring your trading activity into your RiskRule workspace.',
    },
    {
      title: 'Step 2: Review Your Trading Activity',
      body: 'Access your trade history and performance dashboard in one AI powered trading journal platform in India.',
    },
    {
      title: 'Step 3: Set Your Trading Rules',
      body: 'Define your trading limits and discipline rules based on the supported RiskRule features.',
    },
    {
      title: 'Step 4: Monitor and Manage Risk',
      body: 'Track your trading behaviour, receive relevant warnings and use available trade-blocking controls to help enforce your predefined rules.',
    },
    {
      title: 'Step 5: Analyse and Improve',
      body: 'Use trading analytics and Lunar AI insights to review your performance, understand recurring patterns and identify areas that need attention.',
    },
  ] as const,
} as const;

export const HOME_INTEGRATIONS_CONTENT = {
  heading: 'Connect Your Trading Accounts and Track Trades Automatically',
  paragraphs: [
    'Spend less time maintaining spreadsheets and more time understanding your trading performance.',
    'RiskRule helps organise your trading activity through supported broker and trading platform integrations. Bring your trade history into a central workspace and review your trading performance without manually managing multiple records.',
  ] as const,
  listHeading: 'Key capabilities:',
  capabilities: [
    'Automated trade synchronisation through supported integrations.',
    'Centralised trade history and performance records.',
    'Organised trading activity across supported accounts.',
    'Easier trade review and performance tracking.',
    'Manual trade entry where supported.',
  ] as const,
  cta: 'Explore Supported Integrations',
} as const;

export const HOME_ANALYTICS_CONTENT = {
  heading: 'Trading Analytics Software to Understand Your Performance',
  paragraphs: [
    'Knowing whether a trade was profitable is only one part of trading. Understanding why a trade worked or failed can help you evaluate your strategy, identify recurring patterns and improve your decision-making process.',
    'RiskRule provides Trading Analytics Software in India to help traders review their performance beyond basic profit and loss figures. Analyse your trading activity, identify areas that need attention and understand how your trading decisions affect overall performance.',
  ] as const,
  listHeading: 'Analyse important trading metrics:',
  metrics: [
    'Net Profit and Loss (P&L)',
    'Win Rate and Loss Rate',
    'Risk-to-Reward Ratio',
    'Trading Expectancy',
    'Drawdown Analysis',
    'Trade and Session Performance',
    'Trading Setup and Strategy Analysis',
    'Performance Trends and Behavioural Patterns',
  ] as const,
  closing:
    'Use these insights for Trading Performance Analysis, Trading Expectancy Analysis and a more structured review of your trading strategy.',
} as const;

export const HOME_TRADE_BLOCKING_CONTENT = {
  heading: 'Intelligent Trade Blocking and Risk Control',
  paragraphs: [
    'One of the biggest challenges in trading is following your own rules after a losing trade. A trader may plan to stop after two consecutive losses but continue trading in an attempt to recover the money.',
    "This is where RiskRule's intelligent trade-blocking feature makes a difference.",
    'RiskRule allows you to define personal trading rules and risk limits. When a configured condition is breached, its trade-blocking mechanism activates to restrict further trading for the remainder of the trading day.',
    'Instead of depending entirely on willpower, you can use automated trading rule enforcement to help maintain discipline and avoid impulsive decisions.',
  ] as const,
  subheading: 'How Does Trading Rule Enforcement Work?',
  exampleIntro: 'For example, suppose you configure a rule to stop trading after two consecutive losses.',
  steps: [
    {
      label: 'First Trade:',
      description: 'You place your first trade, and it ends in a loss.',
    },
    {
      label: 'Second Trade:',
      description:
        'You place another trade, which also ends in a loss. RiskRule gives you a warning that you have reached your two-consecutive-loss limit.',
    },
    {
      label: 'Third Trade:',
      description: 'If you choose to continue trading despite the warning, you can proceed with your third trade.',
    },
    {
      label: 'Session Lockout:',
      description:
        'Once the third trade is completed, RiskRule blocks further trading for the remainder of that trading session.',
    },
  ] satisfies readonly SeoLabeledItem[],
  afterStepParagraphs: [
    'You can resume trading in the next eligible trading session.',
    'This approach helps traders recognise consecutive losses, become more aware of emotional decisions and reduce the tendency to continue trading after repeated losses.',
  ] as const,
  benefitsHeading: 'Key risk management benefits:',
  benefits: [
    'Trading Rule Enforcement',
    'Consecutive Loss Monitoring',
    'Revenge Trading Prevention',
    'Overtrading Prevention',
    'Better Trading Risk Control',
    'Structured Trading Discipline',
  ] as const,
} as const;

export const HOME_DISCIPLINE_CONTENT = {
  heading: 'Improve Trading Discipline and Prevent Emotional Decisions',
  paragraphs: [
    'Emotional trading can affect even experienced traders. Revenge trading, fear of missing out, impulsive entries and increasing position sizes after losses can lead to decisions that do not follow a planned strategy.',
    'RiskRule helps you identify and review these behavioural patterns through trading analytics, rule monitoring and AI-powered insights.',
    'As Trading Discipline Software in India, RiskRule brings together trading journal features, behavioural analysis and risk management tools to help traders recognise habits that may affect their performance.',
  ] as const,
  listHeading: 'Understand common trading behaviour patterns such as:',
  patterns: [
    'Revenge trading after consecutive losses.',
    'Overtrading beyond your planned limits.',
    'Increasing position sizes after losing trades.',
    'Trading outside your planned strategy.',
    'Repeatedly ignoring predefined risk rules.',
    'Emotional decisions during volatile market conditions.',
    'Taking trades without following a structured trading plan.',
  ] as const,
  closing:
    'Build greater awareness of your trading behaviour with tools designed to support trading discipline and more structured risk management.',
} as const;

export const HOME_LUNAR_AI_CONTENT = {
  heading: 'Meet Lunar AI – Your AI-Powered Trading Coach',
  paragraphs: [
    'Your trading history contains more than profit and loss figures. It can reveal patterns in your decisions, risk-taking and trading behaviour.',
    "Lunar AI is RiskRule's AI trading coach, designed to help you understand your trading activity through intelligent analysis and personalised insights.",
  ] as const,
  listHeading: 'With Lunar AI, you can explore:',
  capabilities: [
    {
      label: 'Trading Behaviour Analysis:',
      description: 'Identify recurring behavioural patterns in your trading activity.',
    },
    {
      label: 'Performance Insights:',
      description: 'Understand strengths, weaknesses and areas that need improvement.',
    },
    {
      label: 'Risk Analysis:',
      description: 'Review how consistently you follow your predefined risk limits.',
    },
    {
      label: 'Trading Psychology Analysis:',
      description: 'Recognise patterns associated with revenge trading, overtrading and emotional decisions.',
    },
    {
      label: 'Performance Reviews:',
      description: 'Get a clearer picture of your trading activity and progress.',
    },
    {
      label: 'Personalised Guidance:',
      description: 'Use AI-powered insights to reflect on your trading decisions and trading discipline.',
    },
  ] satisfies readonly SeoLabeledItem[],
  closing:
    'Lunar AI helps turn your trading records into meaningful insights so you can review your decisions with greater clarity and develop a more structured approach to trading.',
} as const;

export const HOME_MARKET_EVENTS_CONTENT = {
  heading: 'Stay Aware of Market Events and Trading Risks',
  paragraphs: [
    'Market volatility and scheduled economic events can influence trading conditions. Having a structured approach to risk management can help traders prepare for such situations.',
    "RiskRule's market-event awareness and related risk-management capabilities help traders review potential event-related risks and stay mindful of their predefined trading rules.",
    'Use market-event insights alongside your trading plan to make more deliberate trading decisions and remain aware of changing market conditions.',
  ] as const,
} as const;

export const HOME_CALCULATORS_CONTENT = {
  heading: 'Trading Calculators and Performance Tools',
  intro:
    'Accurate calculations are an important part of planning and reviewing trades. RiskRule brings useful trading calculators together to support your trading workflow.',
  listHeading: 'Explore tools such as:',
  tools: [
    {
      label: 'Position Size Calculator:',
      description: 'Estimate an appropriate position size based on your planned risk.',
    },
    {
      label: 'Risk-to-Reward Calculator:',
      description: 'Evaluate the potential risk and reward of a trading setup.',
    },
    {
      label: 'Profitability Matrix:',
      description: 'Review different trading outcome scenarios.',
    },
    {
      label: 'Trading Expectancy Analysis:',
      description: 'Understand the expected outcome of your trading approach based on historical performance.',
    },
  ] satisfies readonly SeoLabeledItem[],
  cta: 'Explore Trading Calculators',
  closing: 'Use these tools to support structured trade planning, position sizing and risk evaluation.',
} as const;

export const HOME_DISCIPLINE_CHECK_CONTENT = {
  heading: 'Is Your Trading Discipline Holding You Back?',
  intro: 'Sometimes, trading performance is affected by habits that are difficult to recognise while trading.',
  listHeading: 'Ask yourself:',
  questions: [
    'Do you continue trading after consecutive losses?',
    'Do you increase your position size to recover losses?',
    'Do you enter trades without following your trading plan?',
    'Do you take more trades than originally planned?',
    'Do you struggle to maintain consistent risk management?',
    'Do you find it difficult to review and organise your trading history?',
  ] as const,
  paragraphs: [
    'If these situations sound familiar, RiskRule can help you understand your trading behaviour, review your performance and follow a more structured approach to trading discipline.',
    'From Revenge Trading Prevention to Overtrading Prevention, RiskRule brings together trading analytics, AI-powered insights and rule-based risk management to help you become more aware of your trading decisions.',
  ] as const,
  cta: 'Start Building Better Trading Habits',
} as const;

export const HOME_PRICING_CONTENT = {
  heading: 'Right RiskRule Plan for Your Trading Needs',
  lead: 'Whether you are starting your trading journey or looking for more advanced trading analytics and risk management tools, RiskRule offers plans to suit different requirements.',
  plans: [
    {
      heading: 'Starter – ₹0',
      description: 'Use RiskRule absolutely free and get started with essential trading journal features today.',
      features: [
        'Broker imports and manual trade entry',
        'Net P&L and setup analytics',
        '1 Lunar AI chat message in a month',
      ],
    },
    {
      heading: 'PRO – ₹1,199/month',
      description: 'For traders who want more advanced trading insights, analytics and tools.',
      billingNote: '₹14,388 billed yearly',
      featured: true,
      features: [
        'Trade journal and session analytics',
        '3 Lunar AI chat messages a day',
      ],
    },
    {
      heading: 'ELITE – ₹3,199/month',
      description: 'For traders looking for an expanded set of trading analytics, AI coaching and risk management capabilities.',
      billingNote: '₹38,388 billed yearly',
      features: [
        'Trade journal and session analytics',
        '5 Lunar AI chat messages a day',
      ],
    },
  ] satisfies readonly SeoPlanItem[],
  note: 'Plans are billed annually. Please refer to the pricing page for the latest feature availability, limits and subscription details.',
  cta: 'View Pricing Plans',
} as const;

export const HOME_FAQ_HEADING = 'Frequently Asked Questions About RiskRule';

export const HOME_FINAL_CTA_CONTENT = {
  heading: 'Take the Next Step Towards Disciplined Trading',
  paragraphs: [
    'With AI-powered trading journal features, advanced analytics, intelligent trading rule enforcement and Lunar AI coaching, RiskRule brings the tools you need to review and manage your trading activity.',
    'Whether you want to improve trading performance analysis, strengthen risk management or become more aware of emotional trading patterns, RiskRule helps you take a more structured approach to your trading journey.',
  ] as const,
  tagline: 'Start tracking. Understand your behaviour. Take control of your trading discipline.',
  cta: 'Get Started with RiskRule',
} as const;
