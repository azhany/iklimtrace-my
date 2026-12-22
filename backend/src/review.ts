import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { pool } from './db';
import { Actor } from './auth';
export function uuid(id:string){if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) throw new BadRequestException('Invalid ID'); return id;}
export async function transition(id:string, action:'submit'|'approve'|'reject', actor:Actor, reason?:unknown){
 uuid(id); if(action==='reject' && (typeof reason!=='string'||!reason.trim()||reason.length>500)) throw new BadRequestException('A rejection reason is required (up to 500 characters)');
 const c=await pool.connect(); try {
  await c.query('BEGIN'); const selected=await c.query('SELECT * FROM snapshot WHERE id=$1 FOR UPDATE',[id]); if(!selected.rowCount) throw new NotFoundException('Snapshot not found'); const s=selected.rows[0];
  if(action==='submit'){
   const errors=await c.query("SELECT 1 FROM quality_finding WHERE snapshot_id=$1 AND severity='ERROR' LIMIT 1",[id]);
   if(s.state!=='READY_FOR_REVIEW'||errors.rowCount) throw new ConflictException('Only a valid snapshot can be submitted');
   await c.query("UPDATE snapshot SET state='IN_REVIEW',submitted_by=$2 WHERE id=$1",[id,actor.actor]);
  }else{
   if(s.state!=='IN_REVIEW') throw new ConflictException('Snapshot is not in review');
   if(s.submitted_by===actor.actor) throw new ConflictException('Submitter cannot review the same snapshot');
   if(action==='approve'){
    const errors=await c.query("SELECT 1 FROM quality_finding WHERE snapshot_id=$1 AND severity='ERROR' LIMIT 1",[id]); if(errors.rowCount) throw new ConflictException('Snapshot has blocking findings');
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1),hashtext($2))',[s.source_id,s.mode]);
    await c.query("UPDATE snapshot SET state='PUBLISHED',reviewed_by=$2 WHERE id=$1",[id,actor.actor]);
    await c.query('INSERT INTO active_snapshot(source_id,mode,snapshot_id) VALUES($1,$2,$3) ON CONFLICT(source_id,mode) DO UPDATE SET snapshot_id=EXCLUDED.snapshot_id',[s.source_id,s.mode,id]);
   }else await c.query("UPDATE snapshot SET state='REJECTED',reviewed_by=$2,review_reason=$3 WHERE id=$1",[id,actor.actor,(reason as string).trim()]);
  }
  await c.query("INSERT INTO audit_event(actor,entity_type,entity_id,action,outcome,context) VALUES($1,'snapshot',$2,$3,'SUCCEEDED',$4)",[actor.actor,id,action,JSON.stringify({mode:s.mode,reason:action==='reject' ? reason : undefined})]);
  await c.query('COMMIT'); return {id,state:action==='submit'?'IN_REVIEW':action==='approve'?'PUBLISHED':'REJECTED'};
 }catch(e){await c.query('ROLLBACK');throw e;} finally{c.release();}
}
