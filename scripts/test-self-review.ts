import { strict as assert } from 'node:assert';
import { transition } from '../backend/src/review';
import { pool } from '../backend/src/db';
async function main(){try{await assert.rejects(transition(process.argv[2],'approve',{actor:'officer',role:'reviewer'}),/Submitter cannot review/);console.log('Distinct reviewer check passed');}finally{await pool.end();}}
main().catch(e=>{console.error(e);process.exitCode=1});
