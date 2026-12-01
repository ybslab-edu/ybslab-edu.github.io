import test from 'node:test';
import assert from 'node:assert/strict';
import {buildSite,U206_SHARED_ENABLED,OLD_SITE_NOTICES,releasePaths} from '../tools/build-fullrev-site.mjs';
import {createWorkerAdapter} from '../assets/dualsite-u206-worker.mjs';
import {SheetModel as Q,projectInstance} from '../shared/activities/u2-06/generator-check.mjs';
import {config} from './fixtures/fullrev.mjs';

test('F2 notice selection follows the single build flag and rejects invalid or unticketed activation before writing',async()=>{
 assert.equal(typeof U206_SHARED_ENABLED,'boolean');
 assert.deepEqual([...OLD_SITE_NOTICES],U206_SHARED_ENABLED?[]:['115-g9:8']);
 assert.equal(releasePaths().some(p=>p.includes('generator-check')),false);
 assert.equal(releasePaths().some(p=>p.includes('dualsite-u206-local')),false);
 const options={output:'/nonexistent/f2-output',config:{...config,readModelModule:'/assets/fullrev-read-model.mjs'}};
 await assert.rejects(buildSite({...options,u206Shared:'true'}),/u206_flag_invalid/);
 await assert.rejects(buildSite({...options,u206Shared:true}),/u206_answer_tickets_required/);
});
test('F2 final receipt waits for effective progress and retries confirmation without resubmitting',async()=>{
 let slot=0,sends=0,reads=0;
 const question=()=>({slot,data:projectInstance(Q.generate(0,1001+slot),String(slot).repeat(22))});
 const client={session:()=>({uid:'synthetic-student'}),start:async()=>({question:question()}),answer:async()=>{
  sends++;if(slot++===0)return {correct:true,question:question()};return {correct:true,completed:true};
 }};
 const adapter=createWorkerAdapter(client,{confirmCompletion:async()=>{if(++reads===1)throw Error('synthetic-unconfirmed');}}),handle={submission:()=>({})};
 await adapter.start(0);assert.equal(await adapter.check(0,handle),true);adapter.instance(0);
 await assert.rejects(adapter.check(0,handle),/synthetic-unconfirmed/);assert.equal(sends,2);
 assert.equal(await adapter.check(0,handle),true);assert.equal(sends,2);assert.equal(reads,2);adapter.dispose();
});
test('F2 background completion consumes its saved receipt without a third answer',async()=>{
 let slot=0,sends=0,reads=0,listener,pending=false;
 const profile={uid:'synthetic-student'},question=()=>({slot,data:projectInstance(Q.generate(0,1001+slot),String(slot).repeat(22))});
 const client={state:()=>({profile,pending}),subscribe:fn=>{listener=fn;return()=>{};},start:async()=>({question:question()}),answer:async()=>{
  sends++;if(slot++===0)return {correct:true,question:question()};pending=true;throw Error('synthetic-offline');
 }};
 const adapter=createWorkerAdapter(client,{confirmCompletion:async()=>{reads++;}}),handle={submission:()=>({})};
 await adapter.start(0);assert.equal(await adapter.check(0,handle),true);adapter.instance(0);
 await assert.rejects(adapter.check(0,handle),/synthetic-offline/);
 pending=false;listener({pending:false,view:{activity:8,round:0,correct:true,completed:true}});
 assert.equal(await adapter.check(0,handle),true);assert.equal(sends,2);assert.equal(reads,1);adapter.dispose();
});
