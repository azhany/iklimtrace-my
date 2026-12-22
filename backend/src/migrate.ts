import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pool } from './db';
async function main() {
 const client=await pool.connect();
 try {
  await client.query('SELECT pg_advisory_lock(9150101)');
  await client.query('CREATE TABLE IF NOT EXISTS schema_migration (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
  const dir=process.env.MIGRATIONS_DIR || join(process.cwd(),'db/migrations');
  for(const file of readdirSync(dir).filter(x=>x.endsWith('.sql')).sort()) {
   if ((await client.query('SELECT 1 FROM schema_migration WHERE name=$1',[file])).rowCount) continue;
   await client.query('BEGIN');
   try { await client.query(readFileSync(join(dir,file),'utf8')); await client.query('INSERT INTO schema_migration(name) VALUES($1)',[file]); await client.query('COMMIT'); }
   catch(e) { await client.query('ROLLBACK'); throw e; }
  }
 } finally { await client.query('SELECT pg_advisory_unlock(9150101)'); client.release(); await pool.end(); }
}
main().catch(e=>{console.error(e); process.exitCode=1;});
