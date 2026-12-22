import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { pool } from './db';
export type Role='officer'|'reviewer'|'analyst';
export type Actor={actor:string;role:Role};
export type RequestWithActor={headers:{cookie?:string;origin?:string;host?:string};method:string; actor:Actor};
const users:Record<string,{role:Role;password:string}>={officer:{role:'officer',password:'demo-officer'},reviewer:{role:'reviewer',password:'demo-reviewer'},analyst:{role:'analyst',password:'demo-analyst'}};
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
export function validOrigin(origin:string){return ['http://localhost:5174','http://127.0.0.1:5174','http://localhost:3000','http://127.0.0.1:3000',...(process.env.DEMO_ALLOWED_ORIGINS||'').split(',')].includes(origin);}
export const Roles=(...roles:Role[])=>SetMetadata('roles',roles);
export async function login(username:unknown,password:unknown){
 if(typeof username!=='string'||typeof password!=='string'||username.length>80||password.length>200) throw new UnauthorizedException('Invalid demo credentials');
 const user=Object.hasOwn(users,username) ? users[username] : undefined; const actual=Buffer.from(hash(password),'hex'); const expected=Buffer.from(hash(user?.password || 'invalid'),'hex');
 if(!timingSafeEqual(actual,expected)||!user) throw new UnauthorizedException('Invalid demo credentials');
 const token=randomBytes(32).toString('hex'); await pool.query("INSERT INTO demo_session(token_hash,actor,role,expires_at) VALUES($1,$2,$3,now()+interval '8 hours')",[hash(token),username,user.role]);
 return {token,actor:username,role:user.role};
}
export function tokenFrom(req:RequestWithActor){return /(?:^|;\s*)iklim_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie||'')?.[1];}
export async function logout(req:RequestWithActor){const token=tokenFrom(req); if(token) await pool.query('DELETE FROM demo_session WHERE token_hash=$1',[hash(token)]);}
@Injectable()
export class AuthGuard implements CanActivate {
 constructor(private reflector:Reflector){}
 async canActivate(context:ExecutionContext){
  const req=context.switchToHttp().getRequest<RequestWithActor>();
  if(!['GET','HEAD','OPTIONS'].includes(req.method) && req.headers.origin){let origin:URL; try{origin=new URL(req.headers.origin);}catch{throw new ForbiddenException('Invalid origin');} if(!validOrigin(origin.origin)) throw new ForbiddenException('Invalid origin');}
  const token=tokenFrom(req); if(!token) throw new UnauthorizedException('Sign in required');
  const found=await pool.query('SELECT actor,role FROM demo_session WHERE token_hash=$1 AND expires_at>now()',[hash(token)]); if(!found.rowCount) throw new UnauthorizedException('Session expired');
  req.actor=found.rows[0] as Actor;
  const roles=this.reflector.getAllAndOverride<Role[]>('roles',[context.getHandler(),context.getClass()]);
  if(roles && !roles.includes(req.actor.role)) throw new ForbiddenException('Role does not have access'); return true;
 }
}
