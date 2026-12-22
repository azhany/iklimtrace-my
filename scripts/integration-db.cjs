const assert=require('node:assert/strict');
const fs=require('node:fs');
const {Pool}=require('pg');
const db=new Pool({connectionString:process.env.DATABASE_URL || 'postgres://iklim:iklim@localhost:55432/iklimtrace'});
(async()=>{
 const s=(await db.query("SELECT * FROM snapshot WHERE mode='synthetic' AND raw_bytes=$1",[fs.readFileSync('fixtures/inventory_synthetic.csv')])).rows[0];
 assert.ok(s); assert.deepEqual(s.raw_bytes,fs.readFileSync('fixtures/inventory_synthetic.csv'));
 assert.notEqual(s.state,'BLOCKED');
 const rows=(await db.query('SELECT source,raw_value,status FROM observation WHERE snapshot_id=$1',[s.id])).rows;
 assert.equal(rows.length,17); assert(rows.some(r=>r.source==='lulucf' && r.raw_value==='-40' && r.status==='synthetic'));
 const runs=await db.query("SELECT count(*)::int AS n FROM import_run WHERE snapshot_id=$1 AND state='SUCCEEDED'",[s.id]);
 assert(runs.rows[0].n>=2);
 console.log('Database checks passed: preserved bytes, original values, signed removal, synthetic status and repeated runs');
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>db.end());
