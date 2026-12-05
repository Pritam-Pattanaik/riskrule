import { BASE_URL, getToken } from './api';

interface StreamHandlers {
  open: () => void;
  message: (event: { type: string; data: string }) => void;
  disconnect: () => void;
}

export function openServerEvents(path: string, handlers: StreamHandlers): { close: () => void } {
  const controller = new AbortController();
  let retry: ReturnType<typeof setTimeout> | undefined;

  async function connect() {
    const token = getToken();
    let retryable = true;
    try {
      const res = await fetch(`${BASE_URL}${path}`, {
        headers: { Accept: 'text/event-stream', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        credentials: 'include',
        signal: controller.signal,
      });
      retryable = res.status >= 500 || res.status === 429 || res.ok;
      if (!res.ok || !res.body || !res.headers.get('content-type')?.includes('text/event-stream')) {
        throw new Error('Event stream unavailable');
      }

      handlers.open();
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = '';
      let type = 'message';
      let data: string[] = [];
      try {
        for (;;) {
          const chunk = await reader.read();
          if (chunk.done || controller.signal.aborted) break;
          buffer += chunk.value;
          let end = buffer.indexOf('\n');
          while (end >= 0) {
            const line = buffer.slice(0, end).replace(/\r$/, '');
            buffer = buffer.slice(end + 1);
            if (line === '') {
              if (data.length > 0) handlers.message({ type, data: data.join('\n') });
              type = 'message';
              data = [];
            } else if (line.startsWith('data:')) {
              data.push(line.slice(5).replace(/^ /, ''));
            } else if (line.startsWith('event:')) {
              type = line.slice(6).trim();
            }
            end = buffer.indexOf('\n');
          }
        }
      } finally {
        await reader.cancel().catch(() => undefined);
        reader.releaseLock();
      }
    } catch {
      // Report disconnection consistently for both HTTP failures and interrupted streams.
    }

    if (!controller.signal.aborted) {
      handlers.disconnect();
      if (retryable) retry = setTimeout(() => void connect(), 3000);
    }
  }

  void connect();
  return { close: () => { controller.abort(); clearTimeout(retry); } };
}
