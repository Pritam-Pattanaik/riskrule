import dns from 'dns';
dns.setDefaultResultOrder('ipv4first');

import * as dotenv from 'dotenv';
import path from 'path';

// Support loading .env whether located in server/ or project root
dotenv.config({ path: path.resolve(__dirname, '../../.env'), quiet: true });
dotenv.config({ path: path.resolve(__dirname, '../../../.env'), quiet: true });
dotenv.config({ quiet: true });

import { PrismaClient as PipelinePrismaClient } from '../../prisma/generated/pipeline';
import { createPrismaAdapter } from './adapterFactory';

const pipelineUrl = process.env.PIPELINE_DATABASE_URL || process.env.DATABASE_URL;
const adapter = createPrismaAdapter(pipelineUrl);
const pipelineDb = new PipelinePrismaClient({ adapter });

export function formatShortDbError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err ?? 'Unknown database error');
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return lines[lines.length - 1] || raw;
}

export function isPipelineDbConnectivityError(err: unknown): boolean {
  const msg = formatShortDbError(err);
  const code = (err as { code?: string } | null)?.code ?? '';
  return (
    ['P1000', 'P1001', 'P1002', 'P1008', 'P1011', 'P1017'].includes(code) ||
    /TLS connection|self-signed certificate|certificate|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|Can't reach database server|fetch failed|database server is running/i.test(
      msg,
    )
  );
}

export { pipelineDb };

