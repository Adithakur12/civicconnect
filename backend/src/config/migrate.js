import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDb, pool, getDbMode } from './db.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function splitSql(sql) {
  const cleaned = sql
    .split('\n')
    .map((line) => {
      const trimmed = line.trim();
      if (trimmed.startsWith('--')) return '';
      return line;
    })
    .join('\n');

  return cleaned
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

async function migrate() {
  await initDb();

  if (getDbMode() === 'postgres') {
    try {
      await pool.query('CREATE EXTENSION IF NOT EXISTS postgis');
      console.log('✅ PostGIS extension enabled');
    } catch {
      console.log('ℹ️  PostGIS not available — lat/lng mode');
    }
  }

  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  const stmts = splitSql(sql);
  for (const stmt of stmts) {
    try {
      await pool.query(stmt);
    } catch (err) {
      console.error('Failed statement:\n', stmt.slice(0, 120), '...');
      throw err;
    }
  }
  console.log(`✅ Migration complete (${getDbMode()}) — ${stmts.length} statements`);
  await pool.end();
}

migrate().catch(async (err) => {
  console.error('Migration failed:', err.message);
  try {
    await pool.end();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
