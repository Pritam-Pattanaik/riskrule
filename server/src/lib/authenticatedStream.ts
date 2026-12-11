import type { Response } from 'express';

export const AUTHENTICATED_STREAM_LEASE_MS = 60_000;

/** End the stream so a reconnect checks the token and current permissions again. */
export function openAuthenticatedStream(res: Response, expiresAt: number | undefined): boolean {
  const remaining = (expiresAt ?? 0) - Date.now();
  if (!Number.isFinite(remaining) || remaining <= 0) {
    res.status(401).json({ error: 'Session expired' });
    return false;
  }

  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-store',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  const timeout = setTimeout(() => res.end(), Math.min(AUTHENTICATED_STREAM_LEASE_MS, remaining));
  res.once('close', () => clearTimeout(timeout));
  res.flushHeaders();
  return true;
}
