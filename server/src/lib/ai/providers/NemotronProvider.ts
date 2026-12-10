import { AIProvider, AIMessage, AIRequestOptions } from '../AIProvider';
import { logger } from '../../logger';

const DEFAULT_FAST_MODEL = 'nvidia/nemotron-3.5-lightning-30b-a3b';
const DEFAULT_DEEP_MODEL = 'nvidia/nemotron-3.5-super-vl-120b-a12b';
const DEFAULT_BASE_URL = 'https://integrate.api.nvidia.com/v1';

const CIRCUIT_COOLDOWN_MS = 60_000; // 1 minute cooldown after repeated 429/5xx failures
const FAILURE_THRESHOLD = 3;

function stripThinking(text: string): string {
  return String(text || '')
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .trim();
}

function parseJsonResponse(raw: string): any {
  const cleaned = stripThinking(raw)
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();

  try {
    return JSON.parse(cleaned || '{}');
  } catch {
    const objStart = cleaned.indexOf('{');
    const objEnd = cleaned.lastIndexOf('}');
    if (objStart !== -1 && objEnd > objStart) {
      return JSON.parse(cleaned.slice(objStart, objEnd + 1));
    }
    throw new Error('Could not parse JSON from Nemotron output');
  }
}

function createCombinedSignal(externalSignal?: AbortSignal, timeoutMs = 45_000): {
  signal: AbortSignal;
  cleanup: () => void;
} {
  const controller = new AbortController();
  const onAbort = () => controller.abort(externalSignal?.reason);

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener('abort', onAbort, { once: true });
    }
  }

  const timer = setTimeout(() => {
    controller.abort(new Error(`Nemotron request timed out after ${timeoutMs}ms`));
  }, timeoutMs);

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timer);
      externalSignal?.removeEventListener('abort', onAbort);
    },
  };
}

/**
 * NVIDIA NIM Nemotron provider supporting fast and deep MoE tiers,
 * line-buffered SSE streaming, reasoning-token suppression, and circuit breaking.
 */
export class NemotronProvider implements AIProvider {
  private readonly baseUrl: string;
  private consecutiveFailures = 0;
  private circuitOpenUntil = 0;

  constructor() {
    this.baseUrl = process.env.NEMOTRON_BASE_URL || DEFAULT_BASE_URL;
  }

  private getApiKey(): string {
    return process.env.NEMOTRON_API_KEY || '';
  }

  private getModelsForTier(tier: 'fast' | 'deep' = 'fast'): string[] {
    const fastModel = process.env.NEMOTRON_FAST_MODEL || DEFAULT_FAST_MODEL;
    const deepModel = process.env.NEMOTRON_DEEP_MODEL || DEFAULT_DEEP_MODEL;

    if (tier === 'deep') {
      return deepModel === fastModel ? [deepModel] : [deepModel, fastModel];
    }
    return fastModel === deepModel ? [fastModel] : [fastModel, deepModel];
  }

  isAvailable(): boolean {
    return Boolean(this.getApiKey()) && Date.now() >= this.circuitOpenUntil;
  }

  private recordSuccess(): void {
    this.consecutiveFailures = 0;
    this.circuitOpenUntil = 0;
  }

  private recordFailure(status?: number): void {
    if (status === 429) {
      this.consecutiveFailures = FAILURE_THRESHOLD;
      this.circuitOpenUntil = Date.now() + CIRCUIT_COOLDOWN_MS;
      logger.warn('[NemotronProvider] Rate limit (429) hit — circuit open for 60s');
      return;
    }

    this.consecutiveFailures += 1;
    if (this.consecutiveFailures >= FAILURE_THRESHOLD) {
      this.circuitOpenUntil = Date.now() + CIRCUIT_COOLDOWN_MS;
      logger.warn(`[NemotronProvider] ${this.consecutiveFailures} consecutive failures — circuit open for 60s`);
    }
  }

  private async postChatCompletions(
    body: Record<string, unknown>,
    externalSignal?: AbortSignal,
    timeoutMs = 45_000,
  ): Promise<Response> {
    const apiKey = this.getApiKey();
    if (!apiKey) {
      throw new Error('NEMOTRON_API_KEY is missing. Cannot call Nemotron API.');
    }
    if (Date.now() < this.circuitOpenUntil) {
      throw new Error('Nemotron circuit breaker open — cooling down');
    }

    const { signal, cleanup } = createCombinedSignal(externalSignal, timeoutMs);
    try {
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify(body),
        signal,
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        logger.error(`[NemotronProvider] NVIDIA API Error ${response.status}: ${errorText.slice(0, 300)}`);
        if (response.status === 429 || response.status >= 500) {
          this.recordFailure(response.status);
        }
        const err: any = new Error(`NVIDIA API Error: ${response.status} ${response.statusText}`);
        err.status = response.status;
        throw err;
      }

      this.recordSuccess();
      return response;
    } catch (err: any) {
      if (err?.name !== 'AbortError' && !err?.status) {
        this.recordFailure();
      }
      throw err;
    } finally {
      cleanup();
    }
  }

  private async withModelFallback<T>(
    tier: 'fast' | 'deep',
    externalSignal: AbortSignal | undefined,
    runner: (model: string) => Promise<T>,
  ): Promise<T> {
    const models = this.getModelsForTier(tier);
    let lastError: any;

    for (let i = 0; i < models.length; i += 1) {
      const model = models[i];
      try {
        return await runner(model);
      } catch (err: any) {
        lastError = err;
        const isLast = i === models.length - 1;
        if (isLast || externalSignal?.aborted || err?.name === 'AbortError') {
          throw err;
        }
        // Reset circuit temporarily only when falling back from deep -> fast if non-429
        if (err?.status !== 429 && Date.now() < this.circuitOpenUntil) {
          this.circuitOpenUntil = 0;
        }
        logger.warn(`[NemotronProvider] Model ${model} failed (${err?.message}). Trying fallback ${models[i + 1]}`);
      }
    }

    throw lastError;
  }

  async streamChat(
    messages: AIMessage[],
    onChunk: (chunk: string) => void,
    signal?: AbortSignal,
    options?: AIRequestOptions,
  ): Promise<void> {
    const tier = options?.tier ?? 'fast';
    const maxTokens = options?.maxTokens ?? (tier === 'deep' ? 1400 : 900);
    const temperature = options?.temperature ?? 0.2;
    const timeoutMs = options?.timeoutMs ?? 45_000;

    await this.withModelFallback(tier, signal, async (model) => {
      const response = await this.postChatCompletions(
        {
          model,
          messages,
          temperature,
          top_p: 0.95,
          max_tokens: maxTokens,
          stream: true,
          chat_template_kwargs: { enable_thinking: false },
        },
        signal,
        timeoutMs,
      );

      if (!response.body) {
        throw new Error('No response body from NVIDIA API');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let lineBuffer = '';
      let insideThink = false;

      const emitFiltered = (deltaText: string) => {
        if (!deltaText) return;
        let text = deltaText;
        if (insideThink) {
          const endIdx = text.indexOf('</think>');
          if (endIdx === -1) return;
          insideThink = false;
          text = text.slice(endIdx + '</think>'.length);
        }
        while (text.includes('<think>')) {
          const startIdx = text.indexOf('<think>');
          const before = text.slice(0, startIdx);
          if (before) onChunk(before);
          const endIdx = text.indexOf('</think>', startIdx);
          if (endIdx === -1) {
            insideThink = true;
            return;
          }
          text = text.slice(endIdx + '</think>'.length);
        }
        if (text) onChunk(text);
      };

      const processLine = (rawLine: string): boolean => {
        const line = rawLine.trim();
        if (!line || line.startsWith(':')) return false;
        if (line === 'data: [DONE]') return true;
        if (!line.startsWith('data: ')) return false;

        try {
          const data = JSON.parse(line.slice(6));
          const delta = data.choices?.[0]?.delta?.content;
          if (typeof delta === 'string' && delta.length > 0) {
            emitFiltered(delta);
          }
        } catch {
          // Ignore malformed SSE event payload
        }
        return false;
      };

      while (true) {
        const { done, value } = await reader.read();
        if (value) {
          lineBuffer += decoder.decode(value, { stream: !done });
          const lines = lineBuffer.split('\n');
          lineBuffer = lines.pop() ?? '';
          for (const line of lines) {
            if (processLine(line)) return;
          }
        }
        if (done) {
          if (lineBuffer.trim()) {
            processLine(lineBuffer);
          }
          break;
        }
      }
    });
  }

  async generateText(messages: AIMessage[], options?: AIRequestOptions): Promise<string> {
    const tier = options?.tier ?? 'fast';
    const maxTokens = options?.maxTokens ?? 80;
    const temperature = options?.temperature ?? 0.3;
    const timeoutMs = options?.timeoutMs ?? 20_000;

    try {
      return await this.withModelFallback(tier, undefined, async (model) => {
        const response = await this.postChatCompletions(
          {
            model,
            messages,
            temperature,
            top_p: 0.95,
            max_tokens: maxTokens,
            chat_template_kwargs: { enable_thinking: false },
          },
          undefined,
          timeoutMs,
        );
        const data = await response.json();
        const content = stripThinking(data.choices?.[0]?.message?.content || '');
        if (!content) throw new Error('Empty Nemotron text response');
        return content;
      });
    } catch (error) {
      if (options?.fallbackText !== undefined) {
        logger.warn('[NemotronProvider] generateText failed, returning fallbackText');
        return options.fallbackText;
      }
      logger.error('[NemotronProvider] generateText failed:', error);
      throw error;
    }
  }

  async generateJSON(messages: AIMessage[], options?: AIRequestOptions): Promise<any> {
    const tier = options?.tier ?? 'fast';
    const maxTokens = options?.maxTokens ?? 1200;
    const temperature = options?.temperature ?? 0.1;
    const timeoutMs = options?.timeoutMs ?? 30_000;

    const systemMessage: AIMessage = {
      role: 'system',
      content:
        'You are an AI assistant that only responds in valid JSON format. Do not include markdown formatting like ```json. Do not include any explanations outside of the JSON object.',
    };

    try {
      return await this.withModelFallback(tier, undefined, async (model) => {
        const response = await this.postChatCompletions(
          {
            model,
            messages: [systemMessage, ...messages],
            temperature,
            top_p: 0.95,
            max_tokens: maxTokens,
            response_format: { type: 'json_object' },
            chat_template_kwargs: { enable_thinking: false },
          },
          undefined,
          timeoutMs,
        );

        const data = await response.json();
        const content = data.choices?.[0]?.message?.content || '';
        if (!content) {
          throw new Error('Empty JSON content from Nemotron');
        }
        return parseJsonResponse(content);
      });
    } catch (error) {
      logger.error('[NemotronProvider] generateJSON failed:', error);
      throw error instanceof Error ? error : new Error('AI returned invalid JSON');
    }
  }
}
