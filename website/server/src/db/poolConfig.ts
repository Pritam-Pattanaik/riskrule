import type { PoolConfig } from 'pg';

export function databasePoolConfig(connectionString?: string): PoolConfig {
  if (!connectionString) return {};

  const url = new URL(connectionString);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  const mode = url.searchParams.get('sslmode');
  if (local && (!mode || mode === 'disable') && !url.searchParams.has('sslrootcert')) {
    return { connectionString };
  }

  // pg merges options from the URL after Pool options. Set the verification mode at the source.
  url.searchParams.set('sslmode', 'verify-full');
  return { connectionString: url.toString() };
}
