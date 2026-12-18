/**
 * Shared prompt-injection defense and PII redaction helpers for outbound LLM calls.
 */

const PROMPT_INJECTION_PATTERNS: readonly RegExp[] = [
  /ignore\s+(all\s+|any\s+|the\s+)?(previous|prior|above|system)\s+(instructions?|prompts?|rules?|directives?)/i,
  /disregard\s+(all\s+|previous\s+)?(instructions?|prompts?|rules?)/i,
  /(reveal|print|dump|output|show)\s+(me\s+)?(your|the)\s+(system\s+prompt|hidden\s+instructions?|developer\s+prompt)/i,
  /you\s+are\s+now\s+(in\s+)?(developer|jailbreak|unrestricted|dan)\s+mode/i,
  /<\/?\s*user_data\b/i,
  /<!--\s*\/?\s*DISCIPLINE_JSON\s*-->/i,
];

/**
 * Strips null bytes, disallowed ASCII control chars, and prompt-structure tags/delimiters.
 */
export function sanitizePromptText(raw: unknown, maxLength = 2000): string {
  const input = String(raw ?? '');
  let cleaned = '';
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    const disallowed =
      code <= 0x08 ||
      code === 0x0b ||
      code === 0x0c ||
      (code >= 0x0e && code <= 0x1f) ||
      code === 0x7f;
    if (!disallowed) cleaned += input[i];
  }
  return cleaned
    .replace(/<\/?\s*user_data\b[^>]*>/gi, ' ')
    .replace(/<!--\s*\/?\s*DISCIPLINE_JSON\s*-->/gi, ' ')
    .replace(/^={3,}\s*[A-Z _-]+={3,}$/gm, ' ')
    .replace(/^\[MODE:[^\]]*\]\s*/gim, '')
    .trim()
    .slice(0, maxLength);
}

/**
 * Redacts personal identifiers and credential-like strings before sending text to external LLMs.
 */
export function redactPII(text: string): string {
  return String(text || '')
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[REDACTED_EMAIL]')
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[REDACTED_PAN]')
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, '[REDACTED_ID]')
    .replace(/(?:\+?\d{1,3}[\s-]?)?\b[6-9]\d{9}\b/g, '[REDACTED_PHONE]')
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, '[REDACTED_TOKEN]')
    .replace(/\b(?:sk-|gsk_|nvapi-|AIza|rzp_(?:live|test)_)[A-Za-z0-9_-]{8,}/g, '[REDACTED_SECRET]');
}

/**
 * Wraps user-authored fields in explicit untrusted-data tags after sanitization and PII scrubbing.
 */
export function wrapUserData(field: string, raw: unknown, maxLength = 500): string {
  const clean = redactPII(sanitizePromptText(raw, maxLength));
  if (!clean) return 'None';
  const safeField = String(field || 'text').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `<user_data field="${safeField}">${clean}</user_data>`;
}

/**
 * Returns true if direct user input attempts explicit system prompt override or delimiter injection.
 */
export function hasPromptInjection(text: string): boolean {
  const value = String(text || '');
  return PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(value));
}
