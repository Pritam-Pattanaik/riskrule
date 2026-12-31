import dns from 'dns';
// Force IPv4 resolution — fixes Node 17+ IPv6 routing failures to Neon
// serverless Postgres on networks with broken IPv6.
dns.setDefaultResultOrder('ipv4first');

import * as dotenv from 'dotenv';
import path from 'path';

// Support loading .env whether located in server/ or project root
dotenv.config({ path: path.resolve(__dirname, '../../.env'), quiet: true });
dotenv.config({ path: path.resolve(__dirname, '../../../.env'), quiet: true });
dotenv.config({ quiet: true });

import { PrismaClient } from '@prisma/client';
import { createPrismaAdapter } from './adapterFactory';

// Use PrismaNeon (@neondatabase/serverless) for *.neon.tech databases so Vercel cold starts
// run single queries over HTTP fetch without multi-roundtrip TCP/TLS handshakes, falling back
// transparently to PrismaPg for loopback/local Postgres and test fixtures.
const adapter = createPrismaAdapter(process.env.DATABASE_URL);
const prisma = new PrismaClient({ adapter });

export { prisma };

