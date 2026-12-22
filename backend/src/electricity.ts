import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { pool } from './db';
import { Actor } from './auth';
import { uuid } from './review';
const NUMBER=/^[+]?[0-9]{1,15}(?:\.[0-9]{1,12})?$/;
type FactorQuery={year?:unknown;region?:unknown;factorVersion?:unknown};
function key(q:FactorQuery){
 const year=typeof q.year==='number'?String(q.year):q.year;
 if(typeof year!=='string'||!/^\d{4}$/.test(year)||typeof q.region!=='string'||!['peninsular','sabah','sarawak'].includes(q.region)||typeof q.factorVersion!=='string'||!q.factorVersion||q.factorVersion.length>100) throw new BadRequestException('Explicit year, region and factor version are required');
 return [Number(year),q.region,q.factorVersion] as const;
}
export function amount(value:unknown){
 if(typeof value!=='string'||!NUMBER.test(value))throw new BadRequestException('kWh must be a non-negative decimal string with at most 12 fractional digits');
 const normalized=value.replace(/^\+/,''); const [whole,fraction='']=normalized.split('.');
 if(BigInt(whole)>1000000000n||(BigInt(whole)===1000000000n&&/[1-9]/.test(fraction)))throw new BadRequestException('kWh exceeds 1,000,000,000');
 return normalized;
}
export async function factor(q:FactorQuery){
 const [year,region,version]=key(q);
 const r=await pool.query('SELECT id,year,region,version,kg_per_kwh::text AS kg_per_kwh,source_url,provisional FROM grid_factor WHERE year=$1 AND region=$2 AND version=$3',[year,region,version]);
 if(!r.rowCount)throw new NotFoundException('No factor for the exact year, region and version');return r.rows[0];
}
export async function createEstimate(body:unknown,actor:Actor){
 if(!body||typeof body!=='object'||Array.isArray(body))throw new BadRequestException('Expected estimate input');
 const input=body as Record<string,unknown>;
 if(Object.keys(input).some(k=>!['year','region','factorVersion','kwh'].includes(k)))throw new BadRequestException('Unknown estimate field');
 const [year,region,version]=key(input),kwh=amount(input.kwh),id=randomUUID(),c=await pool.connect();
 try{
  await c.query('BEGIN');
  const f=await c.query('SELECT id FROM grid_factor WHERE year=$1 AND region=$2 AND version=$3',[year,region,version]);if(!f.rowCount)throw new NotFoundException('No factor for the exact year, region and version');
  await c.query("INSERT INTO electricity_estimate(id,actor,factor_id,kwh,input_kwh,result_kg,formula_version) SELECT $1,$2,id,$3::numeric,$4,$3::numeric*kg_per_kwh,'electricity-gef-v1' FROM grid_factor WHERE id=$5",[id,actor.actor,kwh,input.kwh,f.rows[0].id]);
  await c.query("INSERT INTO audit_event(actor,entity_type,entity_id,action,outcome,context) VALUES($1,'electricity_estimate',$2,'calculate','SUCCEEDED',$3)",[actor.actor,id,JSON.stringify({factorId:f.rows[0].id,formulaVersion:'electricity-gef-v1'})]);
  await c.query('COMMIT');
 }catch(e){await c.query('ROLLBACK');throw e;}finally{c.release();}
 return getEstimate(id,actor);
}
export async function getEstimate(id:string,actor:Actor){
 uuid(id);const r=await pool.query(`SELECT e.id,e.actor,e.created_at,e.input_kwh,e.kwh::text AS kwh,e.result_kg::text AS kg_co2e_exact,
 to_char(round(e.result_kg,3),'FM999999999999999999999990.000') AS kg_co2e,
 to_char(round(e.result_kg/1000,3),'FM999999999999999999999990.000') AS t_co2e,
 e.formula_version,f.id AS factor_id,f.year,f.region,f.version AS factor_version,f.kg_per_kwh::text AS factor,
 f.source_url,f.provisional FROM electricity_estimate e JOIN grid_factor f ON f.id=e.factor_id WHERE e.id=$1`,[id]);
 if(!r.rowCount)throw new NotFoundException('Estimate not found');const item=r.rows[0];
 if(actor.role!=='reviewer'&&item.actor!==actor.actor)throw new ForbiddenException('Only the owner or a reviewer can view this estimate');
 return {...item,boundary:'illustrative_grid_electricity',input_unit:'kWh',factor_unit:'kg CO2e/kWh',result_unit:'kg CO2e',notice:'Illustrative electricity estimate, separate from national inventory; not a certified or market-based report.'};
}
