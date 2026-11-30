import {scanU206Public} from './fixtures/u206-public-scan.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {mkdtemp,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {SheetModel as Q,projectInstance,replaySubmission} from '../shared/activities/u2-06/generator-check.mjs';
import {SheetModel as publicModel} from '../shared/activities/u2-06/model.mjs';
import {encodeSubmission} from '../shared/activities/u2-06/submission.mjs';
import {baselineFile,exportDualsite,publicFiles,root} from '../tools/export-dualsite.mjs';
import {verifyExport} from '../tools/dualsite-parity-gate.mjs';
import {releasePlan} from '../tools/dualsite-release-plan.mjs';
import {createWorkerAdapter} from '../assets/dualsite-u206-worker.mjs';
import {harness,response} from './fixtures/fullrev.mjs';
import {oldRepo,oldSourceTest} from './fixtures/dualsite-old-source.mjs';
const token='T'.repeat(22),plain=x=>JSON.parse(JSON.stringify(x));
function remap(i){const x=plain(i),ids=new Map(x.rows.map((r,k)=>[r.id,'row-'+k]));x.rows.forEach(r=>r.id=ids.get(r.id));if(x.reasonRow)x.reasonRow=ids.get(x.reasonRow);return x;}
function negatives(i,a){
 const mutate=fn=>{const s=plain(a);fn(s);return s;};
 const changes=[
  [s=>s.flow='',s=>s.backup='',s=>s.classes[0]='錯誤'],
  [s=>s.format=null,s=>s.excluded.push(i.rows.find(r=>!Q.reasons(r).length).id),s=>s.excluded=[],s=>s.reasons=['選填欄位空白']],
  [s=>s.result=null,s=>s.result.header=false,s=>s.result.columns=[0],s=>s.result.kept=[],s=>s.concept=''],
  [s=>s.filter=null,s=>s.stats=['0','0','0'],s=>s.chart=null,s=>s.chart.source='',s=>s.chart.title='',s=>s.chart.counts=[0,0,0],s=>s.percent='1,000',s=>s.priority='']
 ][i.round];return changes.map(mutate);
}
oldSourceTest('a38519a extraction: 32 seeds per round, full generated facts, solutions, each feedback branch and input acceptance',()=>{
 const html=baselineFile(oldRepo,'115-g9/u2-06/index.html').toString();
 const context=vm.createContext({});
 vm.runInContext(html.slice(html.indexOf('const SheetModel ='),html.indexOf('/* 僅 u2-06 使用')),context);
 const O=vm.runInContext('SheetModel',context);
 const branches=new Set();let cases=0;
 for(let round=0;round<4;round++)for(let seed=1;seed<=32;seed++){
  const i=Q.generate(round,seed),original=plain(O.generate(round,seed));assert.deepEqual(i,original);
  const a=Q.solution(i);assert.deepEqual(a,plain(O.solution(original)));assert.equal(Q.check(i,a),true);
  for(const s of [null,Q.initial(i),...negatives(i,a)]){const expected=O.check(original,s);assert.equal(Q.check(i,s),expected);assert.notEqual(expected,true);branches.add(round+':'+expected);}
  // A set can be reordered, while positional classes/stats remain positional.
  const reversed=plain(a);if(round===1){reversed.excluded.reverse();reversed.reasons.reverse();}if(round===2){reversed.result.columns.reverse();reversed.result.kept.reverse();reversed.result.removed.reverse();}
  assert.equal(Q.check(i,reversed),O.check(original,reversed));assert.equal(Q.check(i,reversed),true);
  if(round===3)for(const value of ['',' ','1,000','-1','+1','1e1','0x10','1.0','00',a.stats[0]+'0']){
   const s=plain(a);s.stats[0]=value;assert.equal(Q.check(i,s),O.check(original,s));
  }
  if(round===3)for(const value of [a.percent,a.percent+'.0','0'+a.percent,' '+a.percent,a.percent+',0',String(Number(a.percent)+0.000001),String(Number(a.percent)+0.00002)]){
   const s=plain(a);s.percent=value;assert.equal(Q.check(i,s),O.check(original,s));
  }
  cases++;
 }
 assert.equal(branches.size,24);console.log('baseline parity:',cases,'instances;',branches.size,'feedback branches (including null per round); ordered/set/numeric boundaries checked');
});
test('public projection strips seeds and answers; trusted replay uses controls and rejects forged derived evidence',()=>{
 let maxProjection=0,maxAnswer=0;
 for(let round=0;round<4;round++)for(let seed=1;seed<=32;seed++){
  const original=Q.generate(round,seed),i=remap(original),p=projectInstance(original,token),s=Q.solution(i),a=encodeSubmission(i,s,token);
  assert.doesNotMatch(JSON.stringify(p),/"(?:seed|answer|expected|solution|correct|version)"/);assert.ok(p.instance.rows.every(r=>/^row-\d+$/.test(r.id)));
  const result=replaySubmission(original,token,a);assert.equal(result.correct,true);assert.deepEqual(result.state,s);
  maxProjection=Math.max(maxProjection,Buffer.byteLength(JSON.stringify(p)));maxAnswer=Math.max(maxAnswer,Buffer.byteLength(JSON.stringify(a)));
  for(const mutate of [v=>v.datasetToken='X'.repeat(22),v=>v.passed=true,v=>v.input.kept=[],v=>v.ops.push({op:'chart',source:'x',title:'x',stats:['1','1','1']}),v=>v.ops=Array(33).fill({op:'filter',group:'',slot:''})]){
   const v=plain(a);mutate(v);assert.throws(()=>replaySubmission(original,token,v),/invalid_u206/);
  }
  if(round===1){const v=plain(a);v.ops[1].rowIds=['foreign'];assert.throws(()=>replaySubmission(original,token,v));}
  if(round===3){const v=plain(a);v.input.stats=['0','0','0'];assert.equal(replaySubmission(original,token,v).correct,false);}
 }
 assert.ok(maxProjection<=8192);assert.ok(maxAnswer<=6144);console.log('wire bounds:',{maxProjection,maxAnswer,maxOps:2,instances:128});
 assert.equal(publicModel.check,undefined);assert.equal(publicModel.solution,undefined);assert.equal(publicModel.generate,undefined);
});
test('snapshot operation limits permit repeated restore, dedup undo and chart invalidation without accumulating history',()=>{
 const i=Q.generate(1,7),s=Q.initial(i);
 for(let k=0;k<100;k++){Q.applyFormat(i,s,Q.range(i),'blank');Q.exclude(i,s,[i.rows[0].id]);Q.restore(s);}
 assert.equal(encodeSubmission(i,s,token).ops.length,1);
 const j=Q.generate(3,7),a=Q.solution(j);for(const change of [()=>Q.clearFilter(a),()=>Q.invalidate(a)]){change();assert.equal(encodeSubmission(j,a,token).ops.some(o=>o.op==='chart'),false);}
});
oldSourceTest('two overlays share exact public bytes; output reuse, private injection and canonical drift fail closed',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'dualsite-unit-')),output=join(dir,'export');
 await exportDualsite({output,oldRepo});const value=await verifyExport(output,{oldRepo});assert.equal(value.status,'passed');
 for(const file of publicFiles)assert.deepEqual(await readFile(join(output,'old',file)),await readFile(join(output,'new',file)));
 const plan=await releasePlan(output,{oldRepo});assert.equal(plan.activation,false);assert.equal(plan.noticeRequired,true);
 await assert.rejects(exportDualsite({output,oldRepo}),/must_be_new/);
 const file=join(output,'new',publicFiles[0]),original=await readFile(file);await writeFile(file,original+'\n// drift');await assert.rejects(verifyExport(output,{oldRepo}),/generated_drift/);await writeFile(file,original);
 await writeFile(join(output,'new/leak.mjs'),'private');await assert.rejects(verifyExport(output,{oldRepo}),/allowlist/);
 assert.equal((await readFile(join(root,'shared/activities/u2-06/activity.css'),'utf8')),baselineFile(oldRepo,'115-g9/u2-06/activity.css').toString());
});
test('Worker adapter discards late start/answer after identity change and preserves exact feedback',async()=>{
 let identity={uid:'synthetic'},resolveStart,resolveAnswer;
 const i=Q.generate(1,7),question={slot:0,data:projectInstance(i,token)};
 const client={session:()=>identity,start:()=>new Promise(r=>resolveStart=r),answer:()=>new Promise(r=>resolveAnswer=r)};
 const adapter=createWorkerAdapter(client),a=adapter.start(1);identity={uid:'another'};resolveStart({question});await assert.rejects(a,/identity_changed/);
 identity={uid:'synthetic'};const b=adapter.start(1);resolveStart({question});await b;
 const handle={submission:()=>encodeSubmission(remap(i),Q.initial(i),token)},reply=adapter.check(1,handle);identity={uid:'another'};resolveAnswer({correct:true,completed:true});await assert.rejects(reply,/identity_changed/);
 identity={uid:'synthetic'};const feedback=adapter.check(1,handle);resolveAnswer({correct:false,feedback:'指定列可能有多項原因，請逐項核對；選填空白不構成排除原因。'});assert.equal(await feedback,'指定列可能有多項原因，請逐項核對；選填空白不構成排除原因。');
 adapter.dispose();
});

oldSourceTest('new public artifact exports complete neutral choices without private answer identifiers or markers',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'dualsite-public-')),output=join(dir,'export');await exportDualsite({output,oldRepo});
 const {SheetModel:published}=await import(pathToFileURL(join(output,'new/shared/activities/u2-06/model.mjs')));
 const instances=Array.from({length:4},(_,round)=>Array.from({length:32},(_,k)=>Q.generate(round,7001+k))).flat();
 const scan=()=>scanU206Public(join(output,'new'),instances,Q);
 const result=await scan();assert.equal(result.leaks,0,'public_value_leak');assert.equal(result.instances,128);
 assert.ok(result.files>=publicFiles.length);assert.ok(result.calls>0);
 // Putting a single private criterion back into the public model must be detected.
 const file=join(output,'new/shared/activities/u2-06/model.mjs'),source=await readFile(file,'utf8');
 await writeFile(file,source+'\nexport const restoredCriterion='+JSON.stringify(Q.business)+';\n');
 assert.ok((await scan()).leaks>0,'restored_criterion_must_fail');
 await writeFile(file,source);
 console.log('public_scan_counts',JSON.stringify(result));
});

test('Worker adapter consumes automatic retry receipts before resubmission, including final completion',async()=>{
 const h=await harness();h.state.owner=false;await h.login();
 // Use the existing client and its real retry scheduler; only the Worker is mocked.
 const adapter=createWorkerAdapter(h.client),events=[];
 const unsubscribe=h.client.subscribe(value=>events.push(value.status));
 let failed=false,expectedSlot=0;
 h.state.fetcher=async(url,init)=>{
  const body=JSON.parse(init.body),round=body.round;
  const question=slot=>({slot,data:projectInstance(Q.generate(round,7+slot*6),String(slot).repeat(22))});
  if(url.endsWith('/start'))return Response.json(response(0,{question:question(0)}));
  assert.equal(body.slot,expectedSlot);assert.equal(body.answer.datasetToken,String(expectedSlot).repeat(22));
  if(!failed){failed=true;throw Error('synthetic disconnect');}
  expectedSlot++;
  return Response.json(expectedSlot===2?{correct:true,completed:true,resultId:'synthetic-completion'}:response(1,{correct:true,nextSeq:body.seq+1,question:question(1)}));
 };
 try{
  const instance=await adapter.start(0),handle={submission:()=>encodeSubmission(instance,Q.initial(instance),adapter.token())};
  for(let slot=0;slot<2;slot++){
   failed=false;await assert.rejects(adapter.check(0,handle),{code:'pending'});assert.equal(h.client.state().pending,true);
   h.advance(2000);h.timers.at(-1).fn();
   for(let k=0;k<100&&h.client.state().pending;k++)await new Promise(r=>setImmediate(r));
   assert.equal(h.client.state().pending,false);const sent=h.requests.length;
   assert.equal(await adapter.check(0,handle),true);assert.equal(h.requests.length,sent,'receipt consumption must not resubmit the old token');
   if(slot===0){adapter.instance(0);assert.equal(adapter.slot(),1);assert.equal(adapter.token(),'1'.repeat(22));}
  }
  assert.equal(events.includes('restart-required'),false);assert.equal(expectedSlot,2);
 }finally{unsubscribe();adapter.dispose();}
});

test('preview_client_ephemeral_signed_ticket_and_no_answer_queue',async()=>{
 const h=await harness({answerTickets:true});h.state.owner=false;await h.login();
 const i=Q.generate(3,901),p=projectInstance(i,token),ticket='ybs-answer-v1.synthetic-preview-only';
 h.state.fetcher=async(url,init)=>url.endsWith('/start')?Response.json(response(0,{ticketVersion:1,ticket,question:{slot:0,data:p}})):Response.json({code:'filter_required'});
 await h.client.start(8,3);const before=JSON.stringify([...h.shared.map]),timers=h.timers.length;
 const operation={op:'chart',filter:null,stats:['','',''],source:'',title:''};
 assert.equal((await h.client.previewChart(8,3,operation)).code,'filter_required');
 const sent=h.requests.at(-1);assert.ok(sent.url.endsWith('/ticket/preview'));assert.equal(sent.body.ticket,ticket);assert.equal(sent.body.preview.datasetToken,token);
 assert.equal(Object.hasOwn(sent.body,'answer'),false);assert.equal(Object.hasOwn(sent.body,'seq'),false);
 assert.equal(JSON.stringify([...h.shared.map]),before);assert.equal(h.timers.length,timers);assert.equal(h.client.state().pending,false);
 h.state.fetcher=async()=>{throw Error('synthetic-offline');};
 await assert.rejects(h.client.previewChart(8,3,operation));assert.equal(h.client.state().pending,false);assert.equal(h.timers.length,timers);assert.equal(JSON.stringify([...h.shared.map]),before);
});
test('preview_adapter_discards_late_group_identity_and_dispose',async()=>{
 const i=Q.generate(3,22),p=projectInstance(i,token);let profile={uid:'synthetic'},release;
 const client={session:()=>profile,start:async()=>({question:{slot:0,data:p}}),previewChart:()=>new Promise(r=>release=r)};
 const adapter=createWorkerAdapter(client);await adapter.start(3);
 const operation={op:'chart',filter:null,stats:['','',''],source:'',title:''};
 let pending=adapter.previewChart(operation);await adapter.start(3);release({code:'filter_required'});await assert.rejects(pending);
 pending=adapter.previewChart(operation);profile={uid:'another'};release({code:'filter_required'});await assert.rejects(pending);
 profile={uid:'synthetic'};pending=adapter.previewChart(operation);adapter.dispose();release({code:'filter_required'});await assert.rejects(pending);
});

test('isolated_demonstration_preview_is_local_and_matches_private_order',async()=>{
 const formal=projectInstance(Q.generate(3,902),token),example=projectInstance(Q.generate(3,903),'E'.repeat(22));let remoteCalls=0;
 const answer=Q.solution(example.instance),adapter=createWorkerAdapter({session:()=>({uid:'synthetic'}),start:async()=>({question:{slot:0,data:formal},hintExample:{question:{slot:0,data:example},answer}}),previewChart:async()=>{remoteCalls++;throw Error('unexpected_remote_demo');}});
 await adapter.start(3);const demonstration=await adapter.demonstration(3);
 const snapshot={op:'chart',filter:{group:answer.filter.group,slot:answer.filter.slot},stats:[...answer.stats],source:answer.chart.source,title:answer.chart.title};
 const cases=[{...snapshot,filter:null},{...snapshot,source:'synthetic-invalid'},{...snapshot,title:'synthetic-invalid'},{...snapshot,stats:['','','']},snapshot];
 const codes=cases.map(operation=>demonstration.previewChart(operation));
 assert.deepEqual(codes,['filter_required','source_invalid','title_invalid','stats_invalid','chart_ready']);assert.equal(remoteCalls,0);adapter.dispose();
});
