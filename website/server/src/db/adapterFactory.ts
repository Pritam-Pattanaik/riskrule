import { neonConfig, type PoolConfig as NeonPoolConfig } from '@neondatabase/serverless';
import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { databasePoolConfig } from './poolConfig';

let neonConfigured = false;

function configureNeonRuntime(): void {
  if (neonConfigured) return;
  neonConfigured = true;

  // Prefer the `ws` driver in Node.js for full WebSocket transaction parity while enabling
  // single-roundtrip HTTP fetch queries on cold start whenever poolQueryViaFetch applies.
  if (!neonConfig.webSocketConstructor) {
    if (typeof process !== 'undefined' && process.versions?.node) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const wsModule = require('ws') as {
        WebSocket?: typeof neonConfig.webSocketConstructor;
        default?: typeof neonConfig.webSocketConstructor;
      };
      neonConfig.webSocketConstructor =
        wsModule.WebSocket ?? wsModule.default ?? (wsModule as unknown as typeof neonConfig.webSocketConstructor);
    } else if (typeof globalThis.WebSocket === 'function') {
      neonConfig.webSocketConstructor = globalThis.WebSocket as unknown as typeof neonConfig.webSocketConstructor;
    }
  }

  neonConfig.poolQueryViaFetch = true;
}

export function shouldUseNeonAdapter(connectionString?: string): boolean {
  if (!connectionString) return false;

  try {
    const parsed = new URL(connectionString);
    const host = parsed.hostname.toLowerCase();
    if (['localhost', '127.0.0.1', '[::1]', '::1'].includes(host)) {
      return false;
    }
    if (process.env.PRISMA_USE_PG_ADAPTER === 'true') {
      return false;
    }
    return host === 'neon.tech' || host.endsWith('.neon.tech') || process.env.PRISMA_USE_NEON_ADAPTER === 'true';
  } catch {
    return false;
  }
}

export function createPrismaAdapter(connectionString?: string) {
  const poolConfig = databasePoolConfig(connectionString);

  if (shouldUseNeonAdapter(connectionString)) {
    configureNeonRuntime();
    return new PrismaNeon(poolConfig as NeonPoolConfig);
  }

  const pool = new pg.Pool(poolConfig);
  return new PrismaPg(pool);
}

