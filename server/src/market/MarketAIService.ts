/**
 * MarketAIService — AI-Powered Market Summary via AIRouter (Nemotron Deep + Fallback)
 *
 * Workflow:
 * 1. Collect live MarketQuotes from MarketDataService
 * 2. Collect recent NewsArticles from YahooNewsService
 * 3. Build structured context string
 * 4. Call routed AI provider (Nemotron deep tier)
 * 5. Stream or cache structured response to client
 *
 * Compliance: All responses include SEBI educational disclaimer.
 * AI NEVER fetches market data directly — all context is pre-built here.
 */

import { marketDataService } from './MarketDataService';
import { yahooNewsService } from './YahooNewsService';
import { logger } from '../lib/logger';
import { EDUCATIONAL_DISCLAIMER } from '../news-engine/config';
import { MarketQuote, NewsArticle, MarketSentiment } from './types';
import type { Response } from 'express';
import { cache } from '../lib/redis';
import { getAIProviderForTask, isAnyAIProviderConfigured } from '../lib/ai/providerFactory';
import { AIRouter } from '../lib/ai/AIRouter';

// Circuit breaker for repeated AI summary failures
let marketAiCbUntil = 0;
let lastMarketAiRateLimitWarnAt = 0;
let warnedMissingAiProvider = false;
const MARKET_AI_CB_MS = 10 * 60 * 1000; // 10-minute cooldown after 429

// ─── Context Builder ─────────────────────────────────────────────────────────

function buildMarketContext(quotes: MarketQuote[], news: NewsArticle[]): string {
  const now = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

  // Build index summary
  const indexLines = quotes
    .filter(q => ['nifty', 'sensex', 'banknifty', 'finnifty', 'vix'].includes(q.id))
    .map(q => {
      const sign = q.changePercent >= 0 ? '+' : '';
      return `- ${q.name}: ${q.price.toLocaleString('en-IN')} (${sign}${q.changePercent.toFixed(2)}%)  [${q.status}]`;
    }).join('\n');

  // Commodities and currencies
  const assetLines = quotes
    .filter(q => ['gold', 'silver', 'crude', 'usdinr'].includes(q.id))
    .map(q => {
      const sign = q.changePercent >= 0 ? '+' : '';
      return `- ${q.name}: ${q.price.toFixed(2)} (${sign}${q.changePercent.toFixed(2)}%)`;
    }).join('\n');

  // Top movers
  const sorted = [...quotes].sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent));
  const topGainer = sorted.find(q => q.changePercent > 0);
  const topLoser = sorted.find(q => q.changePercent < 0);

  // Recent news headlines (top 8)
  const newsLines = news
    .slice(0, 8)
    .map((n, i) => `${i + 1}. [${n.category?.toUpperCase() ?? 'NEWS'}] ${n.headline} — ${n.source}`)
    .join('\n');

  return `
=== MARKET DATA SNAPSHOT ===
Time (IST): ${now}

INDICES:
${indexLines || 'No index data available'}

COMMODITIES & CURRENCIES:
${assetLines || 'No commodity data available'}

MOVERS:
- Strongest: ${topGainer ? `${topGainer.name} (${topGainer.changePercent > 0 ? '+' : ''}${topGainer.changePercent.toFixed(2)}%)` : 'N/A'}
- Weakest: ${topLoser ? `${topLoser.name} (${topLoser.changePercent.toFixed(2)}%)` : 'N/A'}

=== LATEST NEWS HEADLINES ===
${newsLines || 'No news available at this time'}
===========================
`.trim();
}

const SYSTEM_PROMPT = `You are RiskRule Market Intelligence, an AI that generates concise, educational market summaries.

Your ONLY job is to analyze the provided market data and news context and produce a structured summary.

CRITICAL RULES:
1. ONLY use the data provided in the context block. NEVER hallucinate prices, percentages, or events.
2. Do NOT provide stock picks, buy/sell recommendations, or price targets.
3. Do NOT mention "Groq", "LLaMA", "AI model", or your underlying technology.
4. Do NOT use generic phrases like "it is important to note" or "it goes without saying".
5. Be concise, precise, and data-driven. Every statement must be backed by the provided data.
6. This is for EDUCATIONAL purposes only.

OUTPUT FORMAT (strict JSON — no markdown, no code fences):
{
  "sentiment": "BULLISH" | "BEARISH" | "NEUTRAL" | "MIXED",
  "highlights": ["string", "string", "string"],
  "risks": ["string", "string"],
  "eventsToWatch": ["string", "string"],
  "educationalInsight": "string (1-2 sentences)"
}

Respond ONLY with the JSON object. No other text.`;

// ─── MarketAIService ─────────────────────────────────────────────────────────

export interface MarketSummaryData {
  sentiment: MarketSentiment;
  highlights: string[];
  risks: string[];
  eventsToWatch: string[];
  educationalInsight: string;
  disclaimer: string;
  generatedAt: number;
  isStale?: boolean;         // true when served from stale cache
  staleAgeMinutes?: number;  // how old the stale data is
}

export class MarketAIService {
  private staleCache: MarketSummaryData | null = null;
  private staleTimestamp: number = 0;
  private readonly STALE_MAX_AGE_MS = 10 * 60 * 1000; // 10 minutes (was 30m)

  private timer: NodeJS.Timeout | null = null;
  private isGenerating = false;                    // Prevents concurrent AI summary runs
  private lastGeneratedAt = 0;                     // Tracks last generation time for debounce
  private readonly MIN_GENERATION_INTERVAL_MS = 2 * 60_000; // Min 2 min between generations

  public startBackgroundWorker() {
    if (this.timer) return;

    // Delay first generation by 30s to avoid startup Yahoo burst (C3 fix):
    // MarketWorker fast-boot and first fetchData() happen at t=0 and t=5s.
    // Waiting 30s ensures quotes are cached in Redis before AI context is built.
    setTimeout(() => {
      this.generateSummaryJSON();
    }, 30_000);

    // Regenerate every 5 minutes
    this.timer = setInterval(() => {
      this.generateSummaryJSON();
    }, 5 * 60_000);
    logger.info('[MarketAI] Background worker started — first generation in 30s, then every 5m');
  }

  public getStaleSummary(): MarketSummaryData | null {
    if (this.staleCache && (Date.now() - this.staleTimestamp < this.STALE_MAX_AGE_MS)) {
      // Annotate with staleness metadata before returning
      return {
        ...this.staleCache,
        isStale: true,
        staleAgeMinutes: Math.round((Date.now() - this.staleTimestamp) / 60_000),
      };
    }
    return null;
  }

  async generateSummaryJSON(): Promise<MarketSummaryData | null> {
    if (!isAnyAIProviderConfigured()) {
      if (!warnedMissingAiProvider) {
        warnedMissingAiProvider = true;
        logger.warn('[MarketAI] No AI provider key set — AI summary unavailable');
      }
      return null;
    }

    // Prevent concurrent generations (isGenerating guard)
    // Also respect debounce interval (H7 fix)
    if (this.isGenerating || (Date.now() - this.lastGeneratedAt < this.MIN_GENERATION_INTERVAL_MS)) {
      logger.debug('[MarketAI] Generation already in progress or debouncing — skipping');
      return null;
    }

    // Circuit breaker: skip AI call when cooling down
    if (Date.now() < marketAiCbUntil) {
      logger.debug('[MarketAI] Circuit breaker active — serving rule-based fallback');
      const quotes = await marketDataService.getQuotes();
      return quotes.length > 0 ? this.generateRuleBasedFallback(quotes) : null;
    }

    this.isGenerating = true;

    const [quotes, news] = await Promise.all([
      marketDataService.getQuotes(),
      yahooNewsService.getMarketNews(10),
    ]);

    if (quotes.length === 0) {
      logger.warn('[MarketAI] No market data available for AI summary');
      this.isGenerating = false;
      return null;
    }

    const context = buildMarketContext(quotes, news);
    const { provider, tier, decision } = getAIProviderForTask({ taskType: 'market_summary' });
    const maxRetries = 2;
    let attempt = 0;
    let delay = 1000;

    while (attempt < maxRetries) {
      try {
        const start = Date.now();
        const parsed = await provider.generateJSON(
          [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: `Analyze this market data and generate the summary JSON:\n\n${context}` },
          ],
          { tier, temperature: 0.2, maxTokens: 1200, timeoutMs: 18_000, taskType: 'market_summary' },
        );

        AIRouter.logDecision(decision, { latencyMs: Date.now() - start, success: true });

        const summaryData: MarketSummaryData = {
          sentiment: parsed.sentiment ?? 'NEUTRAL',
          highlights: Array.isArray(parsed.highlights) ? parsed.highlights.slice(0, 4) : [],
          risks: Array.isArray(parsed.risks) ? parsed.risks.slice(0, 3) : [],
          eventsToWatch: Array.isArray(parsed.eventsToWatch) ? parsed.eventsToWatch.slice(0, 3) : [],
          educationalInsight: parsed.educationalInsight ?? '',
          disclaimer: EDUCATIONAL_DISCLAIMER,
          generatedAt: Date.now(),
        };

        this.staleCache = summaryData;
        this.staleTimestamp = Date.now();
        this.lastGeneratedAt = Date.now();

        // Save to Redis
        try {
          await cache.setex('market:ai-summary:v2', 900, JSON.stringify(summaryData));
        } catch (err) {
          logger.warn(`[MarketAI] Failed to save summary to Redis: ${err}`);
        }

        this.isGenerating = false;
        return summaryData;

      } catch (err: any) {
        attempt++;
        const rawMsg = String(err?.message || 'Unknown error');
        const is429 = err?.status === 429 || rawMsg.includes('429') || rawMsg.includes('Rate limit');
        if (is429) {
          marketAiCbUntil = Date.now() + MARKET_AI_CB_MS;
          const now = Date.now();
          if (now - lastMarketAiRateLimitWarnAt >= MARKET_AI_CB_MS) {
            lastMarketAiRateLimitWarnAt = now;
            logger.warn('[MarketAI] AI rate-limited (429) — serving rule-based fallback for 10m.');
          }
          this.isGenerating = false;
          return this.generateRuleBasedFallback(quotes);
        }
        const shortErr = rawMsg.split(/\r?\n/)[0].slice(0, 140);
        logger.warn(`[MarketAI] AI attempt ${attempt} failed: ${shortErr}`);
        if (attempt >= maxRetries) {
          logger.error(`[MarketAI] AI failed after ${maxRetries} attempts — serving rule-based fallback`);
          this.isGenerating = false;
          return this.generateRuleBasedFallback(quotes);
        }
        await new Promise(resolve => setTimeout(resolve, delay));
        delay *= 2;
      }
    }

    this.isGenerating = false;
    return this.generateRuleBasedFallback(quotes);
  }

  private generateRuleBasedFallback(quotes: MarketQuote[]): MarketSummaryData {
    const advances = quotes.filter(q => q.changePercent > 0);
    const declines = quotes.filter(q => q.changePercent < 0);
    const total = quotes.length || 1;
    const bullRatio = advances.length / total;

    const sentiment: MarketSentiment =
      bullRatio >= 0.6 ? 'BULLISH' : bullRatio <= 0.35 ? 'BEARISH' : 'MIXED';

    const vix = quotes.find(q => q.id === 'vix');
    const crude = quotes.find(q => q.id === 'crude');
    const gold = quotes.find(q => q.id === 'gold');

    return {
      sentiment,
      highlights: [
        vix
          ? `India VIX standing at ${vix.price.toFixed(2)} (${vix.changePercent >= 0 ? '+' : ''}${vix.changePercent.toFixed(2)}%) indicates ${vix.price < 15 ? 'stable low-volatility environment' : 'elevated option premium risk'}.`
          : 'Market volatility indices operating within baseline risk bands.',
        `Market breadth displaying ${advances.length} advancing vs ${declines.length} declining instruments across major indices.`,
        crude
          ? `Crude Oil holding at $${crude.price.toFixed(2)} (${crude.changePercent >= 0 ? '+' : ''}${crude.changePercent.toFixed(2)}%) shaping energy sector outlook.`
          : 'Energy commodities consolidating around key support zones.',
        gold
          ? `Gold price at $${gold.price.toFixed(2)} providing baseline safe-haven sentiment.`
          : 'Precious metals maintaining structural support levels.',
      ],
      risks: [
        'Global macro rate expectations and treasury yield movements impacting capital flows.',
        'Overnight derivative positioning and sector-specific open interest concentration.',
        'Crude oil price fluctuations and currency exchange rate volatility.',
      ],
      eventsToWatch: [
        'RBI Monetary Policy Committee Announcements & Banking System Liquidity',
        'US Federal Reserve Macro Economic Data Releases & Interest Rate Guidance',
        'NSE/BSE Corporate Earnings Disclosures & Monthly Derivative Expiries',
      ],
      educationalInsight: 'During periods of market consolidation, maintaining strict position sizing and predefined stop-loss rules is key to preserving capital for trending moves.',
      disclaimer: EDUCATIONAL_DISCLAIMER,
      generatedAt: Date.now(),
    };
  }

  async streamSummary(res: Response): Promise<void> {
    if (!isAnyAIProviderConfigured()) {
      res.write(`data: ${JSON.stringify({ error: 'AI service unavailable — no AI provider configured' })}\n\n`);
      res.end();
      return;
    }

    const [quotes, news] = await Promise.all([
      marketDataService.getQuotes(),
      yahooNewsService.getMarketNews(10),
    ]);

    const context = buildMarketContext(quotes, news);
    const { provider, tier } = getAIProviderForTask({ taskType: 'market_summary' });

    try {
      res.write(`data: ${JSON.stringify({ type: 'start' })}\n\n`);

      let accumulated = '';
      await provider.streamChat(
        [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: `Analyze this market data and generate the summary JSON:\n\n${context}` },
        ],
        (delta) => {
          accumulated += delta;
          if (!res.writableEnded) {
            res.write(`data: ${JSON.stringify({ type: 'delta', content: delta })}\n\n`);
          }
        },
        undefined,
        { tier, temperature: 0.2, maxTokens: 1200, timeoutMs: 25_000, taskType: 'market_summary' },
      );

      // Strip any accidental markdown fences before parsing
      const cleaned = accumulated
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();

      try {
        const parsed = JSON.parse(cleaned);
        const summary = {
          sentiment: parsed.sentiment ?? 'NEUTRAL',
          highlights: Array.isArray(parsed.highlights) ? parsed.highlights.slice(0, 4) : [],
          risks: Array.isArray(parsed.risks) ? parsed.risks.slice(0, 3) : [],
          eventsToWatch: Array.isArray(parsed.eventsToWatch) ? parsed.eventsToWatch.slice(0, 3) : [],
          educationalInsight: parsed.educationalInsight ?? '',
          disclaimer: EDUCATIONAL_DISCLAIMER,
          generatedAt: Date.now(),
        };
        res.write(`data: ${JSON.stringify({ type: 'complete', summary })}\n\n`);
      } catch {
        res.write(`data: ${JSON.stringify({ type: 'error', message: 'Failed to parse AI response' })}\n\n`);
      }

    } catch (err: any) {
      logger.error(`[MarketAI] Stream error: ${err.message}`);
      res.write(`data: ${JSON.stringify({ type: 'error', message: 'AI service temporarily unavailable' })}\n\n`);
    }

    if (!res.writableEnded) {
      res.end();
    }
  }
}

export const marketAIService = new MarketAIService();
