import { AIProvider, AIMessage, AIRequestOptions } from './AIProvider';
import { AIRouter, ProviderKey, TaskDescriptor } from './AIRouter';
import { GroqProvider } from './providers/GroqProvider';
import { NemotronProvider } from './providers/NemotronProvider';
import { logger } from '../logger';

let nemotronInstance: NemotronProvider | null = null;
let groqInstance: GroqProvider | null = null;

function getNemotronProvider(): NemotronProvider {
  if (!nemotronInstance) nemotronInstance = new NemotronProvider();
  return nemotronInstance;
}

function getGroqProvider(): GroqProvider {
  if (!groqInstance) groqInstance = new GroqProvider();
  return groqInstance;
}

function resolveProviderName(tier: ProviderKey): 'nemotron' | 'groq' {
  const tierEnv = tier === 'deep' ? process.env.DEEP_PROVIDER : process.env.FAST_PROVIDER;
  const configured = (tierEnv || process.env.AI_PROVIDER || '').toLowerCase().trim();

  if (configured === 'groq') return 'groq';
  if (configured === 'nemotron') return 'nemotron';

  // Auto-select Nemotron whenever its key is present; otherwise fall back to Groq
  return process.env.NEMOTRON_API_KEY ? 'nemotron' : 'groq';
}

class ResilientAIProvider implements AIProvider {
  constructor(
    private readonly primaryName: 'nemotron' | 'groq',
    private readonly defaultTier: ProviderKey = 'fast',
  ) {}

  private getProviderByName(name: 'nemotron' | 'groq'): AIProvider & { isAvailable(): boolean } {
    return name === 'nemotron' ? getNemotronProvider() : getGroqProvider();
  }

  private getBackupName(): 'nemotron' | 'groq' {
    return this.primaryName === 'nemotron' ? 'groq' : 'nemotron';
  }

  private withTier(options?: AIRequestOptions): AIRequestOptions {
    return { ...options, tier: options?.tier ?? this.defaultTier };
  }

  async streamChat(
    messages: AIMessage[],
    onChunk: (chunk: string) => void,
    signal?: AbortSignal,
    options?: AIRequestOptions,
  ): Promise<void> {
    const opts = this.withTier(options);
    const primary = this.getProviderByName(this.primaryName);
    const backupName = this.getBackupName();
    const backup = this.getProviderByName(backupName);

    if (primary.isAvailable()) {
      let emittedAnyChunk = false;
      try {
        await primary.streamChat(
          messages,
          (chunk) => {
            emittedAnyChunk = true;
            onChunk(chunk);
          },
          signal,
          opts,
        );
        return;
      } catch (err: any) {
        if (signal?.aborted || err?.name === 'AbortError' || emittedAnyChunk || !backup.isAvailable()) {
          throw err;
        }
        logger.warn(`[providerFactory] ${this.primaryName} streamChat failed (${err?.message}); falling back to ${backupName}`);
      }
    } else if (!backup.isAvailable()) {
      throw new Error(`Primary AI provider (${this.primaryName}) is unavailable and no backup provider is configured.`);
    }

    await backup.streamChat(messages, onChunk, signal, opts);
  }

  async generateText(messages: AIMessage[], options?: AIRequestOptions): Promise<string> {
    const opts = this.withTier(options);
    const primary = this.getProviderByName(this.primaryName);
    const backupName = this.getBackupName();
    const backup = this.getProviderByName(backupName);

    if (primary.isAvailable()) {
      try {
        return await primary.generateText(messages, { ...opts, fallbackText: undefined });
      } catch (err: any) {
        if (!backup.isAvailable()) {
          if (opts.fallbackText !== undefined) return opts.fallbackText;
          throw err;
        }
        logger.warn(`[providerFactory] ${this.primaryName} generateText failed (${err?.message}); falling back to ${backupName}`);
      }
    } else if (!backup.isAvailable()) {
      if (opts.fallbackText !== undefined) return opts.fallbackText;
      throw new Error(`Primary AI provider (${this.primaryName}) is unavailable.`);
    }

    return backup.generateText(messages, opts);
  }

  async generateJSON(messages: AIMessage[], options?: AIRequestOptions): Promise<any> {
    const opts = this.withTier(options);
    const primary = this.getProviderByName(this.primaryName);
    const backupName = this.getBackupName();
    const backup = this.getProviderByName(backupName);

    if (primary.isAvailable()) {
      try {
        return await primary.generateJSON(messages, opts);
      } catch (err: any) {
        if (!backup.isAvailable()) {
          throw err;
        }
        logger.warn(`[providerFactory] ${this.primaryName} generateJSON failed (${err?.message}); falling back to ${backupName}`);
      }
    } else if (!backup.isAvailable()) {
      throw new Error(`Primary AI provider (${this.primaryName}) is unavailable.`);
    }

    return backup.generateJSON(messages, opts);
  }
}

export function isAnyAIProviderConfigured(): boolean {
  return Boolean(process.env.NEMOTRON_API_KEY || process.env.GROQ_API_KEY);
}

export function getAIProvider(): AIProvider {
  const providerName = resolveProviderName('fast');
  return new ResilientAIProvider(providerName, 'fast');
}

export function getAIProviderForTask(task: TaskDescriptor): {
  provider: AIProvider;
  tier: ProviderKey;
  providerName: 'nemotron' | 'groq';
  decision: ReturnType<typeof AIRouter.route>;
} {
  const decision = AIRouter.route(task);
  const providerName = resolveProviderName(decision.provider);
  return {
    provider: new ResilientAIProvider(providerName, decision.provider),
    tier: decision.provider,
    providerName,
    decision,
  };
}
