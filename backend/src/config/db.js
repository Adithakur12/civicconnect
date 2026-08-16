import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(__dirname, '../../data/pglite');

const state = { client: null, mode: 'none' };

async function connectPostgres(url) {
  const pg = await import('pg');
  const { Pool } = pg.default || pg;
  const candidate = new Pool({
    connectionString: url,
    ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : false,
    connectionTimeoutMillis: 4000,
  });
  await candidate.query('SELECT 1');
  return candidate;
}

async function connectPglite() {
  fs.mkdirSync(dataDir, { recursive: true });
  const { PGlite } = await import('@electric-sql/pglite');
  try {
    const client = await PGlite.create(dataDir);
    return wrapPglite(client);
  } catch (err) {
    console.warn(`⚠️  PGlite store unreadable (${err.message}). Recreating…`);
    fs.rmSync(dataDir, { recursive: true, force: true });
    fs.mkdirSync(dataDir, { recursive: true });
    const client = await PGlite.create(dataDir);
    return wrapPglite(client);
  }
}

function wrapPglite(client) {
  return {
    async query(text, params) {
      return client.query(text, params);
    },
    async end() {
      await client.close();
    },
    on() {},
  };
}

export async function initDb() {
  if (state.client) return state.client;

  const url = process.env.DATABASE_URL;
  if (url && !String(url).startsWith('pglite')) {
    try {
      state.client = await connectPostgres(url);
      state.mode = 'postgres';
      console.log('🗄️  Connected to PostgreSQL');
      return state.client;
    } catch (err) {
      console.warn(`⚠️  PostgreSQL unavailable (${err.message}). Using embedded PGlite.`);
    }
  }

  state.client = await connectPglite();
  state.mode = 'pglite';
  console.log(`🗄️  Using embedded PGlite (${dataDir})`);
  return state.client;
}

export function getDbMode() {
  return state.mode;
}

/** Drop-in Pool-like object used across controllers */
export const pool = {
  query(text, params) {
    if (!state.client) {
      throw new Error('Database not initialized — call await initDb() first');
    }
    return state.client.query(text, params);
  },
  end() {
    return state.client?.end?.();
  },
  on() {},
};

export async function query(text, params) {
  if (!state.client) await initDb();
  return state.client.query(text, params);
}
