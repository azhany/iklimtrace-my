import { createHash, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { pool } from './db';
const DATA_URL='https://storage.data.gov.my/environment/ghg_emissions.csv';
const CATALOGUE='https://open.dosm.gov.my/data-catalogue/ghg_emissions';
const LIMIT=10*1024*1024;
type Mode='published'|'synthetic';
type Result={state:string; rule_version:string; tolerance_gg:string; rows_received:number; valid_rows:number; findings: Array<{rule_id:string;severity:string}>; observations:Array<{row:number;date:string;source:string;value_gg:string;raw_value:string;status:string}>};
export async function acquire(mode:Mode):Promise<{bytes:Buffer; sourceUrl:string; metadata:Record<string,string|null>}> {
 if(mode==='synthetic') return {bytes:await readFile(join(process.env.PROJECT_ROOT || process.cwd(),'fixtures/inventory_synthetic.csv')),sourceUrl:'fixtures/inventory_synthetic.csv',metadata:{label:'Synthetic fixture; not official data'}};
 const response=await fetch(DATA_URL,{signal:AbortSignal.timeout(20000),redirect:'error'});
 if(!response.ok || !response.body) throw new Error(`Official download failed: HTTP ${response.status}`);
 if(Number(response.headers.get('content-length'))>LIMIT) throw new Error('Official download exceeds 10 MiB');
 const chunks:Buffer[]=[]; let size=0; const reader=response.body.getReader();
 try { while(true){const part=await reader.read(); if(part.done) break; size+=part.value.length; if(size>LIMIT) throw new Error('Official download exceeds 10 MiB'); chunks.push(Buffer.from(part.value));} } finally { await reader.cancel(); }
 return {bytes:Buffer.concat(chunks),sourceUrl:DATA_URL,metadata:{catalogue:CATALOGUE,license:'CC BY 4.0',lastModified:response.headers.get('last-modified'),etag:response.headers.get('etag'),sourceVersion:response.headers.get('x-amz-version-id')}};
}
export function validate(bytes:Buffer, mode:Mode):Promise<Result> {
 return new Promise((resolve,reject)=>{
  const proc=spawn('python3',[join(process.env.PROJECT_ROOT || process.cwd(),'scripts/validate_stdin.py'),mode],{stdio:['pipe','pipe','pipe']}); let out=''; let err='';
  proc.stdout.setEncoding('utf8'); proc.stderr.setEncoding('utf8'); proc.stdout.on('data',(s:string)=>out+=s); proc.stderr.on('data',(s:string)=>err+=s); proc.on('error',reject);
  proc.on('close',code=>{if(code!==0) return reject(new Error(`Validation failed: ${err}`)); try {resolve(JSON.parse(out) as Result);} catch {reject(new Error('Validator returned invalid JSON'));}}); proc.stdin.on('error',reject); proc.stdin.end(bytes);
 });
}
export async function importSnapshot(mode:Mode, actor="local-demo", correlationId?:string) {
 const runId=randomUUID(); const started=new Date();
 await pool.query("INSERT INTO import_run(id,source_id,mode,started_at,state,correlation_id) VALUES($1,'dosm_ghg',$2,$3,'RUNNING',$4)",[runId,mode,started,correlationId||null]);
 try {
  const input=await acquire(mode); const retrieved=new Date(); const sha=createHash('sha256').update(input.bytes).digest('hex'); const result=await validate(input.bytes,mode); const client=await pool.connect();
  try {
   await client.query('BEGIN'); const id=randomUUID();
   const inserted=await client.query(`INSERT INTO snapshot(id,source_id,mode,sha256,raw_bytes,retrieved_at,source_url,metadata,rule_version,tolerance_gg,state,rows_received,valid_rows) VALUES($1,'dosm_ghg',$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) ON CONFLICT(source_id,mode,sha256) DO NOTHING RETURNING id`,[id,mode,sha,input.bytes,retrieved,input.sourceUrl,JSON.stringify(input.metadata),result.rule_version,result.tolerance_gg,result.state,result.rows_received,result.valid_rows]);
   const snapshotId=inserted.rowCount ? id : (await client.query("SELECT id FROM snapshot WHERE source_id='dosm_ghg' AND mode=$1 AND sha256=$2",[mode,sha])).rows[0].id as string;
   if(inserted.rowCount) {
    for(const o of result.observations) await client.query('INSERT INTO observation(snapshot_id,row_no,period,source,value_gg,raw_value,status) VALUES($1,$2,$3,$4,$5,$6,$7)',[snapshotId,o.row,o.date,o.source,o.value_gg,o.raw_value,o.status]);
    for(const f of result.findings) await client.query('INSERT INTO quality_finding(snapshot_id,rule_id,severity,detail) VALUES($1,$2,$3,$4)',[snapshotId,f.rule_id,f.severity,JSON.stringify(f)]);
   }
   await client.query("UPDATE import_run SET state='SUCCEEDED',finished_at=now(),snapshot_id=$2 WHERE id=$1",[runId,snapshotId]);
   await client.query("INSERT INTO audit_event(actor,entity_type,entity_id,action,outcome,context) VALUES($3,'import_run',$1,'import','SUCCEEDED',$2)",[runId,JSON.stringify({mode,snapshotId,sha256:sha,correlationId}),actor]);
   const saved=(await client.query('SELECT state,rows_received,valid_rows FROM snapshot WHERE id=$1',[snapshotId])).rows[0];
   const findings=inserted.rowCount ? result.findings : (await client.query('SELECT detail FROM quality_finding WHERE snapshot_id=$1 ORDER BY id',[snapshotId])).rows.map(row=>row.detail);
   await client.query('COMMIT'); return {runId,snapshotId,sha256:sha,state:saved.state,reused:!inserted.rowCount,rowsReceived:saved.rows_received,validRows:saved.valid_rows,findings};
  } catch(e){await client.query('ROLLBACK');throw e;} finally {client.release();}
 } catch(e) { const message=e instanceof Error ? e.message : 'Unknown error'; await pool.query("UPDATE import_run SET state='FAILED',finished_at=now(),error=$2 WHERE id=$1",[runId,message]); await pool.query("INSERT INTO audit_event(actor,entity_type,entity_id,action,outcome,context) VALUES($3,'import_run',$1,'import','FAILED',$2)",[runId,JSON.stringify({mode,error:message,correlationId}),actor]); throw e; }
}
