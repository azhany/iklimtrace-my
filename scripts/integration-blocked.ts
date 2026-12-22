import { strict as assert } from 'node:assert';
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { importSnapshot } from '../backend/src/ingest';
import { pool } from '../backend/src/db';
async function main(){
 const root=process.cwd(); const dir=await mkdtemp(join(tmpdir(),'iklim-invalid-'));
 try {
  await mkdir(join(dir,'fixtures')); await symlink(resolve(root,'scripts'),join(dir,'scripts'));
  const raw=await readFile(join(root,'fixtures/inventory_synthetic.csv'),'utf8');
  await writeFile(join(dir,'fixtures/inventory_synthetic.csv'),raw.replace('total,150','total,151'));
  process.env.PROJECT_ROOT=dir;
  const result=await importSnapshot('synthetic'); assert.equal(result.state,'BLOCKED');
  assert(result.findings.some((f:{rule_id:string})=>f.rule_id==='TOTAL_RECONCILE'));
  const stored=await pool.query('SELECT state,raw_bytes FROM snapshot WHERE id=$1',[result.snapshotId]);
  assert.equal(stored.rows[0].state,'BLOCKED'); assert.equal(stored.rows[0].raw_bytes.toString(),raw.replace('total,150','total,151'));
  console.log('Invalid snapshot retained with blocking reconciliation finding and unchanged bytes');
 } finally { await pool.end(); await rm(dir,{recursive:true,force:true}); }
}
main().catch(e=>{console.error(e);process.exitCode=1});
