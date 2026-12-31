import { AIMessage, AIRequestOptions } from './AIProvider';
import { AIRouter, TaskType } from './AIRouter';
import { getAIProviderForTask } from './providerFactory';

export interface UnifiedCallOptions extends AIRequestOptions {
  taskType?: TaskType;
  mode?: string;
  messageText?: string;
}

export async function streamAIChat(
  messages: AIMessage[],
  onChunk: (chunk: string) => void,
  signal?: AbortSignal,
  options?: UnifiedCallOptions,
): Promise<void> {
  const { provider, tier, decision } = getAIProviderForTask({
    taskType: options?.taskType ?? 'unknown',
    mode: options?.mode,
    messageText: options?.messageText,
  });
  const start = Date.now();
  await provider.streamChat(messages, onChunk, signal, { ...options, tier });
  AIRouter.logDecision(decision, { latencyMs: Date.now() - start, success: true });
}

export async function generateAIJSON(
  messages: AIMessage[],
  options?: UnifiedCallOptions,
): Promise<any> {
  const { provider, tier, decision } = getAIProviderForTask({
    taskType: options?.taskType ?? 'unknown',
    mode: options?.mode,
    messageText: options?.messageText,
  });
  const start = Date.now();
  const result = await provider.generateJSON(messages, { ...options, tier });
  AIRouter.logDecision(decision, { latencyMs: Date.now() - start, success: true });
  return result;
}

export async function generateAIText(
  messages: AIMessage[],
  options?: UnifiedCallOptions,
): Promise<string> {
  const { provider, tier } = getAIProviderForTask({
    taskType: options?.taskType ?? 'title_generation',
    mode: options?.mode,
    messageText: options?.messageText,
  });
  return provider.generateText(messages, { ...options, tier });
}

// Legacy aliases retained so existing imports continue working while routed through AIRouter + Nemotron
export const streamGroqChat = streamAIChat;
export const generateGroqJSON = generateAIJSON;
export const generateGroqText = generateAIText;
