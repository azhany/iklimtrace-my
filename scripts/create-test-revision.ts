import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { randomInt } from 'node:crypto';
import { importSnapshot } from '../backend/src/ingest';
import { pool } from '../backend/src/db';
async function main(){const root=process.cwd(),dir=await mkdtemp(join(tmpdir(),'iklim-revision-'));try{await mkdir(join(dir,'fixtures'));await symlink(resolve(root,'scripts'),join(dir,'scripts'));const raw=await readFile(join(root,'fixtures/inventory_synthetic.csv'),'utf8');await writeFile(join(dir,'fixtures/inventory_synthetic.csv'),(process.argv.includes('--blocked')?raw.replace('total,150','total,151'):raw)+'\n'.repeat(randomInt(1000,100000)));process.env.PROJECT_ROOT=dir;const r=await importSnapshot('synthetic','officer');console.log(JSON.stringify(r));}finally{await pool.end();await rm(dir,{recursive:true,force:true});}}
main().catch(e=>{console.error(e);process.exitCode=1});
