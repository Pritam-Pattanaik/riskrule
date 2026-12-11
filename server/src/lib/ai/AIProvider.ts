export interface AIMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AIRequestOptions {
  tier?: 'fast' | 'deep';
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  fallbackText?: string;
  taskType?: string;
}

export interface AIProvider {
  /**
   * Streams a chat completion response token-by-token.
   */
  streamChat(
    messages: AIMessage[],
    onChunk: (chunk: string) => void,
    signal?: AbortSignal,
    options?: AIRequestOptions,
  ): Promise<void>;

  /**
   * Generates a single text response (e.g., for title generation).
   */
  generateText(messages: AIMessage[], options?: AIRequestOptions): Promise<string>;

  /**
   * Generates a strictly formatted JSON response.
   */
  generateJSON(messages: AIMessage[], options?: AIRequestOptions): Promise<any>;
}
