import 'reflect-metadata';
import { BadRequestException, Body, Controller, Get, Module, Param, Post, Query, Req, Res, ServiceUnavailableException, UnauthorizedException, UseGuards } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { pool } from './db';
import { importSnapshot } from './ingest';
import { AuthGuard, login, logout, RequestWithActor, Roles, validOrigin } from './auth';
import { transition, uuid } from './review';
import { csv, inventory } from './inventory';
import { factor, createEstimate, getEstimate } from './electricity';
type Response={setHeader(name:string,value:string):void;send(value:string):void};
@Controller()
class AppController {
 @Get('health') health(){return {status:'ok'};}
 @Get('ready') async ready(){try {await pool.query('SELECT correlation_id FROM import_run LIMIT 1');return {status:'ready'};}catch{throw new ServiceUnavailableException('Database or migration unavailable');}}
 @Post('api/v1/session') async session(@Body() body:{username?:unknown;password?:unknown},@Req() req:RequestWithActor,@Res({passthrough:true}) res:Response){
  if(req.headers.origin && !validOrigin(req.headers.origin)) throw new UnauthorizedException('Invalid origin');
  const user=await login(body?.username,body?.password);res.setHeader('Set-Cookie',`iklim_session=${user.token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800`);return {actor:user.actor,role:user.role};
 }
 @UseGuards(AuthGuard) @Get('api/v1/session') me(@Req() req:RequestWithActor){return req.actor;}
 @UseGuards(AuthGuard) @Post('api/v1/logout') async signout(@Req() req:RequestWithActor,@Res({passthrough:true}) res:Response){await logout(req);res.setHeader('Set-Cookie','iklim_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0');return {ok:true};}
 @UseGuards(AuthGuard) @Get('api/v1/sources') async sources(){return (await pool.query('SELECT * FROM data_source ORDER BY id')).rows;}
 @UseGuards(AuthGuard) @Roles('officer') @Post('api/v1/imports') async ingest(@Body() body:unknown,@Req() req:RequestWithActor){
  if(!body||typeof body!=='object'||!('sourceId' in body)||!('mode' in body)||body.sourceId!=='dosm_ghg'||(body.mode!=='published'&&body.mode!=='synthetic')||Object.keys(body).some(k=>!['sourceId','mode','correlationId'].includes(k))) throw new BadRequestException('Select sourceId dosm_ghg and explicit published or synthetic mode');
  if('correlationId' in body && (typeof body.correlationId!=='string'||!/^[-a-zA-Z0-9:_]{1,100}$/.test(body.correlationId))) throw new BadRequestException('Invalid correlation ID');
  try{return await importSnapshot(body.mode,req.actor.actor,'correlationId' in body ? body.correlationId as string : undefined);}catch(e){throw new ServiceUnavailableException(e instanceof Error?e.message:'Import failed');}
 }
 @UseGuards(AuthGuard) @Roles('officer','reviewer') @Get('api/v1/snapshots') async snapshots(){return (await pool.query("SELECT s.id,s.mode,s.sha256,s.retrieved_at,s.source_url,s.state,s.rows_received,s.valid_rows,s.submitted_by,s.reviewed_by,s.review_reason,(SELECT count(*)::int FROM quality_finding f WHERE f.snapshot_id=s.id AND f.severity='ERROR') AS errors FROM snapshot s ORDER BY (s.state='IN_REVIEW') DESC,s.retrieved_at DESC LIMIT 100")).rows;}
 @UseGuards(AuthGuard) @Roles('reviewer') @Get('api/v1/audit') async audit(){return (await pool.query('SELECT id,at,actor,entity_type,entity_id,action,outcome,context FROM audit_event ORDER BY id DESC LIMIT 100')).rows;}
 @UseGuards(AuthGuard) @Roles('officer','reviewer') @Get('api/v1/imports') async runs(){return (await pool.query('SELECT id,mode,correlation_id,started_at,finished_at,state,snapshot_id,error FROM import_run ORDER BY started_at DESC LIMIT 100')).rows;}
 @UseGuards(AuthGuard) @Roles('officer','reviewer') @Get('api/v1/imports/:id') async run(@Param('id') id:string){uuid(id);return (await pool.query('SELECT * FROM import_run WHERE id=$1',[id])).rows[0]??null;}
 @UseGuards(AuthGuard) @Roles('officer','reviewer') @Get('api/v1/snapshots/:id/findings') async findings(@Param('id') id:string,@Query('offset') offset='0'){uuid(id);if(!/^\d{1,7}$/.test(offset))throw new BadRequestException('Invalid offset');return (await pool.query('SELECT detail FROM quality_finding WHERE snapshot_id=$1 ORDER BY id LIMIT 100 OFFSET $2',[id,Number(offset)])).rows.map(r=>r.detail);}
 @UseGuards(AuthGuard) @Roles('officer') @Post('api/v1/snapshots/:id/submit') submit(@Param('id') id:string,@Req() req:RequestWithActor){return transition(id,'submit',req.actor);}
 @UseGuards(AuthGuard) @Roles('reviewer') @Post('api/v1/snapshots/:id/approve') approve(@Param('id') id:string,@Req() req:RequestWithActor){return transition(id,'approve',req.actor);}
 @UseGuards(AuthGuard) @Roles('reviewer') @Post('api/v1/snapshots/:id/reject') reject(@Param('id') id:string,@Body() body:{reason?:unknown},@Req() req:RequestWithActor){return transition(id,'reject',req.actor,body?.reason);}
 @UseGuards(AuthGuard) @Roles('officer','reviewer','analyst') @Get('api/v1/factors') getFactor(@Query() q:{year?:string;region?:string;factorVersion?:string}){return factor(q);}
 @UseGuards(AuthGuard) @Roles('analyst') @Post('api/v1/estimates') estimate(@Body() body:unknown,@Req() req:RequestWithActor){return createEstimate(body,req.actor);}
 @UseGuards(AuthGuard) @Roles('analyst','reviewer') @Get('api/v1/estimates/:id') estimateById(@Param('id') id:string,@Req() req:RequestWithActor){return getEstimate(id,req.actor);}
 @UseGuards(AuthGuard) @Roles('officer','reviewer','analyst') @Get('api/v1/inventory/export') async export(@Query() q:{mode?:string;fromYear?:string;toYear?:string;snapshotId?:string;category?:string},@Res() res:Response){const data=await inventory(q);res.setHeader('Content-Type','text/csv; charset=utf-8');res.setHeader('Content-Disposition','attachment; filename="iklimtrace-inventory.csv"');res.send(csv(data));}
 @UseGuards(AuthGuard) @Roles('officer','reviewer','analyst') @Get('api/v1/inventory') getInventory(@Query() q:{mode?:string;fromYear?:string;toYear?:string;snapshotId?:string;category?:string}){return inventory(q);}
}
@Module({controllers:[AppController],providers:[AuthGuard]}) class AppModule {}
async function bootstrap(){const app=await NestFactory.create(AppModule,{bodyParser:true});app.enableShutdownHooks();await app.listen(Number(process.env.PORT||3000),'0.0.0.0');}
bootstrap().catch(console.error);
