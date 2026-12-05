import dns from 'dns';
dns.setDefaultResultOrder('ipv4first');

import * as dotenv from 'dotenv';
import path from 'path';

// Support loading .env whether located in server/ or project root
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

import { PrismaClient as PipelinePrismaClient } from '../../prisma/generated/pipeline';
import { PrismaPg } from '@prisma/adapter-pg';
import pg from 'pg';
import { databasePoolConfig } from './poolConfig';

const pipelineUrl = process.env.PIPELINE_DATABASE_URL || process.env.DATABASE_URL;
const pool = new pg.Pool(databasePoolConfig(pipelineUrl));

const adapter = new PrismaPg(pool);
const pipelineDb = new PipelinePrismaClient({ adapter });

export { pipelineDb };

