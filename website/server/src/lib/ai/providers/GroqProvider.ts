import Groq from 'groq-sdk';
import { AIProvider, AIMessage, AIRequestOptions } from '../AIProvider';
import { logger } from '../../logger';

export class GroqProvider implements AIProvider {
  private groq: Groq | null = null;
  private primaryModel = 'openai/gpt-oss-20b';
  private fallbackModel = 'qwen/qwen3.8-27b';

  private getClient(): Groq {
    if (this.groq) return this.groq;
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      throw new Error('GROQ_API_KEY is missing from environment variables.');
    }
    this.groq = new Groq({ apiKey });
    return this.groq;
  }

  isAvailable(): boolean {
    return Boolean(process.env.GROQ_API_KEY);
  }

  async streamChat(
    messages: AIMessage[],
    onChunk: (chunk: string) => void,
    signal?: AbortSignal,
    options?: AIRequestOptions,
  ): Promise<void> {
    signal?.throwIfAborted();
    const groq = this.getClient();
    const modelsToTry = [this.primaryModel, this.fallbackModel];
    const maxTokens = options?.maxTokens ?? 900;
    const temperature = options?.temperature ?? 0.1;
    let emittedContent = false;

    for (let mIndex = 0; mIndex < modelsToTry.length; mIndex++) {
      const model = modelsToTry[mIndex];
      try {
        const completion = await groq.chat.completions.create(
          {
            model,
            messages,
            temperature,
            top_p: 0.95,
            max_tokens: maxTokens,
            stream: true,
          },
          { signal },
        );

        for await (const chunk of completion) {
          const content = chunk.choices[0]?.delta?.content || '';
          if (content) {
            emittedContent = true;
            onChunk(content);
          }
        }
        signal?.throwIfAborted();
        return;
      } catch (err: any) {
        if (
          (err?.status === 429 || err?.status === 404) &&
          mIndex < modelsToTry.length - 1 &&
          !emittedContent &&
          !signal?.aborted
        ) {
          logger.warn(`[GroqProvider] Primary model ${model} failed (${err?.status}). Falling back to ${modelsToTry[mIndex + 1]}`);
          continue;
        }
        throw err;
      }
    }
  }

  async generateText(messages: AIMessage[], options?: AIRequestOptions): Promise<string> {
    const groq = this.getClient();
    try {
      const completion = await groq.chat.completions.create({
        model: this.primaryModel,
        messages,
        temperature: options?.temperature ?? 0.5,
        top_p: 0.95,
        max_tokens: options?.maxTokens ?? 50,
      });

      const text = completion.choices[0]?.message?.content?.trim();
      if (!text) throw new Error('Empty Groq text response');
      return text;
    } catch (err) {
      if (options?.fallbackText !== undefined) {
        return options.fallbackText;
      }
      throw err;
    }
  }

  async generateJSON(messages: AIMessage[], options?: AIRequestOptions): Promise<any> {
    const groq = this.getClient();
    const systemMessage: AIMessage = {
      role: 'system',
      content:
        'You are an AI assistant that only responds in valid JSON format. Do not include markdown formatting like ```json. Do not include any explanations outside of the JSON object.',
    };

    const completion = await groq.chat.completions.create({
      model: this.primaryModel,
      messages: [systemMessage, ...messages],
      temperature: options?.temperature ?? 0.1,
      top_p: 0.95,
      max_tokens: options?.maxTokens ?? 1024,
      response_format: { type: 'json_object' },
    });

    const content = completion.choices[0]?.message?.content || '{}';
    const cleaned = content
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/```\s*$/i, '')
      .trim();

    try {
      return JSON.parse(cleaned);
    } catch {
      logger.error('Failed to parse Groq JSON response:', content);
      throw new Error('AI returned invalid JSON');
    }
  }
}
