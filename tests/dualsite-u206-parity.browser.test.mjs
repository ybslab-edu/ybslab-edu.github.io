import {previewChart as privatePreview} from '../shared/activities/u2-06/generator-check.mjs';
// Fixed O@a38519a vs generated local overlay; no production identity or network.
import {oldRepo,oldSourceTest} from './fixtures/dualsite-old-source.mjs';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp,readFile,mkdir} from 'node:fs/promises';
import {join,resolve,extname} from 'node:path';
import {tmpdir} from 'node:os';
import {exportDualsite} from '../tools/export-dualsite.mjs';
import {SheetModel as Q,projectInstance,replaySubmission} from '../shared/activities/u2-06/generator-check.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const json=x=>JSON.parse(JSON.stringify(x));
async function harness(t){
 const parent=await mkdtemp(join(tmpdir(),'dualsite-browser-')),output=join(parent,'export');await exportDualsite({output,oldRepo});
 const server=createServer(async(req,res)=>{try{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  if(path==='/ybs-old/assets/warmup.js'){res.setHeader('Content-Type','text/javascript');return res.end('export function mountWarmup(){}');}
  let bytes;
  const name=path.split('/').at(-1);
  if(name==='teacher.js')bytes='const TEACHER={remembered:()=>false,remember(){},check:async()=>false};';
  else if(name==='login.js')bytes='';
  else if(name==='activities.js')bytes='const ACTIVITIES=[];';
  else if(name==='xp.js')bytes='window.syntheticXPReady=true;';
  else if(['lock.js','fullrev-config.js','curriculum.js'].includes(name))bytes='';
  else bytes=await readFile(resolve(output,'.'+path));
  if(extname(path)==='.html')bytes=bytes.toString().replace(/<link[^>]+https:\/\/fonts\.googleapis\.com[^>]*>/g,'');
  if(extname(path)==='.css')bytes=bytes.toString().replace(/^@import.*$/gm,'');
  res.setHeader('Content-Type',({'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css'})[extname(path)]||'text/plain');res.end(bytes);
 }catch{res.statusCode=404;res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>{server.closeAllConnections();server.close(r);}));
 const base='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({headless:true});t.after(()=>browser.close());
 async function open(site,width=1280){
  const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});t.after(()=>context.close());
  await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
  const page=await context.newPage(),errors=[];page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
  await page.goto(base+'/'+site+'/115-g9/u2-06/index.html',{timeout:30000});
  await page.waitForFunction(()=>window.syntheticXPReady===true);
  await page.locator('#in-cls').fill('999');await page.locator('#in-seat').fill('1');await page.locator('#g-next').click();await page.locator('#g-go').click();await page.locator('.u206-sheet').waitFor();return page;
 }
 return {open,browser,base,output};
}
async function load(page,round,seed=7){const i=Q.generate(round,seed);await page.evaluate(({i,round})=>{APP.rounds[round].gen=()=>structuredClone(i);APP.load(round);},{i,round});return i;}
async function state(page){return page.evaluate(()=>({
 task:document.querySelector('#task-instructions').outerHTML,
 work:document.querySelector('#original-work').outerHTML,
 hint:document.querySelector('#hint-ladder').outerHTML,
 rounds:document.querySelector('#rounds').outerHTML,
 controls:[...document.querySelectorAll('#main input,#main select')].map(e=>[e.id,e.value,e.checked,e.disabled]),
 focus:document.activeElement?.id,scroll:scrollY,answer:APP.handle.get()
}));}
async function same(a,b){assert.deepEqual(await state(b),await state(a));}
oldSourceTest('generated old candidate equals a38519a in DOM, controls, feedback, hints/demo, focus, scroll and two groups',async t=>{
 const h=await harness(t);
 for(const width of [360,768,1280]){
  const a=await h.open('baseline',width),b=await h.open('old',width);
  for(const round of [3,0,2,1]){
   const i=await load(a,round);await load(b,round);await a.evaluate(()=>scrollTo(0,0));await b.evaluate(()=>scrollTo(0,0));await same(a,b);
   assert.equal(await b.locator('#rounds button:disabled').count(),0);
   if(width===1280&&process.env.YBS_U206F1_SHOTS){
    const dir=process.env.YBS_U206F1_SHOTS;await mkdir(dir,{recursive:true});
    const left=await a.screenshot({path:join(dir,`round-${round+1}-baseline.png`),fullPage:true}),right=await b.screenshot({path:join(dir,`round-${round+1}-candidate.png`),fullPage:true});
    assert.deepEqual(right,left,'1280px baseline/candidate PNG must match exactly');
    const side=await h.browser.newPage({viewport:{width:2560,height:900}});
    await side.setContent(`<body style="margin:0;display:flex;align-items:flex-start"><img alt="a38519a" width="1280" src="data:image/png;base64,${left.toString('base64')}"><img alt="共用來源候選" width="1280" src="data:image/png;base64,${right.toString('base64')}">`);
    await side.locator('img').evaluateAll(images=>Promise.all(images.map(i=>i.decode())));await side.screenshot({path:join(dir,`round-${round+1}-side-by-side.png`),fullPage:true});await side.close();
   }
   // A complete but incorrect submission retains the original instance and gives the same first branch.
   for(const page of [a,b])await page.evaluate(round=>{APP.handle.fill();
    const el=document.querySelector(['#flow','#format-range','[data-column="0"]','#percent'][round]);
    if(round===2){el.checked=true;el.onchange();document.querySelector('#dedup-run').click();}
    else{el.value=round===3?'99':round===1?el.options[2].value:'';if(round===3)el.oninput();else if(el.onchange)el.onchange();if(round===1)document.querySelector('#format-apply').click();}
    // Incomplete selections are checked by direct submit as well as the normal ready gate.
    document.querySelector('#b-send').onclick();
   },round);
   await a.locator('.verdict.no').waitFor();await b.locator('.verdict.no').waitFor();await same(a,b);
   // Hint example uses a deterministic distinct material instance.
   const example=Q.generate(round,13);
   for(const page of [a,b])await page.evaluate(({round,example})=>{APP.rounds[round].gen=()=>structuredClone(example);document.querySelector('#b-hint').click();document.querySelector('#b-hint').click();},{round,example});
   await a.locator('#b-demo').click();await b.locator('#b-demo').click();await same(a,b);
   assert.deepEqual(await b.evaluate(()=>APP.handle.get()),await a.evaluate(()=>APP.handle.get()));
   await a.locator('#b-demo-back').click();await b.locator('#b-demo-back').click();await same(a,b);
   for(const page of [a,b])await page.evaluate(()=>{APP.handle.fill();document.querySelector('#b-send').onclick();});
   await a.locator('#b-next-group').waitFor();await b.locator('#b-next-group').waitFor();await same(a,b);
   for(const page of [a,b]){await page.locator('#b-next-group').click();await page.evaluate(()=>{APP.handle.fill();document.querySelector('#b-send').onclick();});}
   await a.locator('.verdict.ok').waitFor();await b.locator('.verdict.ok').waitFor();await same(a,b);
   assert.notDeepEqual(await b.evaluate(()=>APP.inst.rows),i.rows);
  }
  await a.close();await b.close();
 }
 console.log('behavioral parity: 3 widths × 4 rounds × initial/wrong/demo/return/next/completed; no DOM/control/focus/scroll differences');
});

oldSourceTest('Worker candidate uses the same view and flow; slow/offline/unconfirmed response cannot award completion',async t=>{
 const h=await harness(t),context=await h.browser.newContext();t.after(()=>context.close());const page=await context.newPage();page.setDefaultTimeout(5000);
 await page.goto(h.base+'/new/115-g9/u2-06/index.html');assert.match(await page.locator('main').innerText(),/請先使用舊站/);assert.equal(await page.locator('script').count(),0);
 const originals=[7,13,19].map(seed=>Q.generate(0,seed)),projections=originals.map((i,k)=>projectInstance(i,String(k).repeat(22))),solutions=originals.map(i=>Q.solution(i));
 await page.evaluate(async({projections,solutions})=>{
  const {mountWorkerActivity}=await import('/new/assets/dualsite-u206-worker.mjs');
  const profile={uid:'synthetic',provider:'password'};let calls=0;
  window.fixture={offline:false,slow:false,confirmed:false};
  const client={session:()=>profile,start:async()=>({question:{slot:0,data:projections[0]},hintExample:{question:{data:projections[2]},answer:solutions[2]}}),
   answer:async()=>{calls++;if(fixture.offline)throw Error('offline');if(fixture.slow)await new Promise(r=>fixture.release=r);
    return {correct:true,completed:fixture.confirmed,question:{slot:1,data:projections[1]}};}};
  window.app=await mountWorkerActivity({host:document.querySelector('main'),client});window.fill=()=>{app.handle.fill(solutions[0]);};window.calls=()=>calls;
 },{projections,solutions});
 await page.evaluate(()=>{fill();fixture.offline=true;document.querySelector('#b-send').onclick();});await page.getByText('尚未確認送出結果，請保持此頁並重試。').waitFor();assert.equal(await page.locator('.verdict.ok').count(),0);
 await page.evaluate(()=>{fixture.offline=false;fixture.slow=true;document.querySelector('#b-send').onclick();});assert.equal(await page.locator('#b-send').isDisabled(),true);assert.equal(await page.locator('#b-next-group').count(),0);
 await page.evaluate(()=>{fixture.slow=false;fixture.release();});await page.locator('#b-next-group').waitFor();await page.locator('#b-next-group').click();
 await page.evaluate(()=>{fill();document.querySelector('#b-send').onclick();});await page.getByText('尚未確認送出結果，請保持此頁並重試。').waitFor();assert.equal(await page.locator('.verdict.ok').count(),0);
 await page.evaluate(()=>{fixture.confirmed=true;document.querySelector('#b-send').onclick();});await page.locator('.verdict.ok').waitFor();assert.equal(await page.evaluate(()=>calls()),4);
});

oldSourceTest('shared view drafts replay controls, retain pending selections and reject another material instance',async t=>{
 const h=await harness(t),page=await h.open('old');
 for(let round=0;round<4;round++){
  await load(page,round);
  const original=await page.evaluate(()=>{APP.handle.fill();return {state:APP.handle.get(),draft:APP.handle.draft()};});
  await load(page,round);
  assert.equal(await page.evaluate(draft=>APP.handle.restoreDraft(draft),original.draft),true);
  assert.deepEqual(await page.evaluate(()=>APP.handle.get()),original.state);
  assert.deepEqual(await page.evaluate(()=>APP.handle.draft()),original.draft);
  const forged=json(original.draft);forged.answer.input.extra=true;
  assert.equal(await page.evaluate(draft=>APP.handle.restoreDraft(draft),forged),false);
  const mismatched=json(original.draft),field=mismatched.fields.find(f=>f.key===['flow','reason-0','concept','stat-0'][round]);
  if(round===1)field.checked=!field.checked;else field.value='';
  assert.equal(await page.evaluate(draft=>APP.handle.restoreDraft(draft),mismatched),false);
  assert.deepEqual(await page.evaluate(()=>APP.handle.get()),original.state);
  await load(page,round,19);assert.equal(await page.evaluate(draft=>APP.handle.restoreDraft(draft),original.draft),false);
 }
 await load(page,1);await page.locator('[data-rowpick]').first().check();const draft=await page.evaluate(()=>APP.handle.draft());await load(page,1);assert.equal(await page.evaluate(d=>APP.handle.restoreDraft(d),draft),true);assert.equal(await page.locator('[data-rowpick]').first().isChecked(),true);
 await load(page,2);await page.locator('[data-column="0"]').uncheck();const columns=await page.evaluate(()=>APP.handle.draft());await load(page,2);assert.equal(await page.evaluate(d=>APP.handle.restoreDraft(d),columns),true);assert.equal(await page.locator('[data-column="0"]').isChecked(),false);
});

oldSourceTest('new Worker candidate equals old candidate at 360/1280px in all four rounds: initial, wrong, demo, return and two groups',async t=>{
 const h=await harness(t);
 const originals=Array.from({length:4},(_,round)=>[7,13,19].map(seed=>Q.generate(round,seed)));
 const projections=originals.map(instances=>instances.map((i,slot)=>projectInstance(i,String(slot).repeat(22))));
 const localInstances=originals.map((instances,round)=>instances.map((i,slot)=>({...json(i),...projections[round][slot].instance,...(round===0?{examples:json(i.examples)}:{})})));
 const question=(round,slot)=>({slot:Math.min(slot,1),data:projections[round][slot]});
 const solutions=localInstances.map(items=>items.map(i=>Q.solution(i)));
 const initial=round=>({question:question(round,0),hintExample:{question:question(round,2),answer:solutions[round][2]}});
 for(const width of [360,1280]){
  const a=await h.open('old',width),context=await h.browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});t.after(()=>context.close());
  const external=[],errors=[];
  await context.route('**/*',route=>{if(new URL(route.request().url()).origin===h.base)return route.continue();external.push(true);return route.abort();});
  const b=await context.newPage();b.setDefaultTimeout(5000);b.on('pageerror',()=>errors.push(true));
  await b.exposeFunction('mockStart',round=>initial(round));
  let calls=0;
  await b.exposeFunction('mockAnswer',(round,answer)=>{
   calls++;const slot=projections[round].findIndex(p=>p.datasetToken===answer.datasetToken);
   assert.equal(slot===0||slot===1,true);
   const result=replaySubmission(originals[round][slot],answer.datasetToken,answer);
   return {correct:result.correct,...(result.correct?{completed:slot===1,...(slot===0?{question:question(round,1)}:{})}:{feedback:result.feedback})};
  });
  await b.goto(h.base+'/new/115-g9/u2-06/index.html');
  await b.evaluate(async()=>{
   const {mountWorkerActivity}=await import('/new/assets/dualsite-u206-worker.mjs');
   const profile={uid:'synthetic-student',provider:'password'};
   window.app=await mountWorkerActivity({host:document.querySelector('main'),client:{session:()=>profile,start:async(_,round)=>mockStart(round),previewChart:async(_,round,operation)=>({code:await mockPreview(round,operation)}),answer:async(_,round,answer)=>mockAnswer(round,answer)},onError:error=>{window.adapterError=error.message;}});
  });
  const snapshot=(page,phase)=>page.evaluate(phase=>{
   const handle=(window.APP||window.app).handle;
   const properties=['display','visibility','opacity','position','width','height','min-width','max-width','box-sizing','font-family','font-size','font-weight','font-style','line-height','letter-spacing','text-align','white-space','color','background-color','border-color','border-width','border-radius','padding','margin','gap','clip-path','box-shadow','outline-color','outline-style','outline-width','outline-offset','transform','overflow-x','overflow-y'];
   const rendering=['task-instructions',phase==='demo'?'hint-demo':'original-work'].map(id=>{
    const root=document.getElementById(id),origin=root.getBoundingClientRect();
    return [root,...root.querySelectorAll('*')].map(el=>{
     const box=el.getBoundingClientRect(),style=getComputedStyle(el);
     return {box:el.getClientRects().length?[box.x-origin.x,box.y-origin.y,box.width,box.height]:null,style:properties.map(key=>style.getPropertyValue(key))};
    });
   });
   return {dom:['task-instructions','original-work','hint-ladder','rounds','peek'].map(id=>document.getElementById(id).outerHTML),
    controls:[...document.querySelectorAll('#stage input,#stage select')].map(el=>[el.id,el.value,el.checked,el.disabled]),
    answer:handle.get(),draft:handle.draft(),focus:document.activeElement?.id,
    rendering,overflow:document.documentElement.scrollWidth>innerWidth};
  },phase);
  const sameTeaching=async(round,phase)=>{
   await a.mouse.move(0,0);await b.mouse.move(0,0);
   const leftState=await snapshot(a,phase),rightState=await snapshot(b,phase);
   const differences=Object.keys(leftState).filter(key=>JSON.stringify(leftState[key])!==JSON.stringify(rightState[key]));
   if(differences.includes('dom'))differences.push(...leftState.dom.map((value,k)=>value===rightState.dom[k]?null:'dom['+k+']').filter(Boolean));
   assert.equal(differences.length===0,true,`${width}px round ${round+1} ${phase}: DOM, rendered geometry/styles, values, draft, focus and overflow must match; differing fields: ${differences.join(',')}`);
   assert.equal(await b.evaluate(()=>!!window.adapterError),false);assert.equal(external.length,0);assert.equal(errors.length,0);
  };
  for(const round of [3,0,2,1]){
   // Both adapters receive the exact same public material and row identifiers.
   await a.evaluate(({round,materials,instances})=>{
    const r=APP.rounds[round],view=r.view;
    r.gen=()=>structuredClone(instances[0]);window.demoInstance=instances[2];
    // Supply identical wire metadata so draft envelopes also compare exactly.
    // Local generation/checking and the shared view remain unchanged.
    r.view=(i,el,api)=>view(i,el,{...api,datasetToken:materials.find(p=>JSON.stringify(p.instance.rows)===JSON.stringify(i.rows))?.datasetToken});
   },{round,materials:projections[round],instances:localInstances[round]});
   for(const page of [a,b]){await page.locator(`#rounds button[data-i="${round}"]`).click();await page.waitForFunction(round=>document.querySelector('#current-round-number').textContent===`第 ${round+1} 關`,round);}
   await sameTeaching(round,'initial');assert.equal(await b.locator('#rounds button:disabled').count(),0);
   for(const page of [a,b])await page.evaluate(({round,solution})=>{
    (window.APP||window.app).handle.fill(solution);
    const el=document.querySelector(['#flow','#format-range','[data-column="0"]','#percent'][round]);
    if(round===2){el.checked=true;el.onchange();document.querySelector('#dedup-run').click();}
    else{el.value=round===3?'99':round===1?el.options[2].value:'';if(round===3)el.oninput();else if(el.onchange)el.onchange();if(round===1)document.querySelector('#format-apply').click();}
    document.querySelector('#b-send').onclick();
   },{round,solution:solutions[round][0]});
   await a.locator('.verdict.no').waitFor();
   await b.waitForFunction(()=>document.querySelector('.verdict.no')||window.adapterError);
   assert.equal(await b.evaluate(()=>window.adapterError||null),null,'mock Worker submission must succeed');await b.locator('.verdict.no').waitFor();await sameTeaching(round,'wrong');
   await a.evaluate(round=>{APP.rounds[round].gen=()=>structuredClone(window.demoInstance);},round);
   for(const page of [a,b]){await page.locator('#b-hint').click();await page.locator('#b-hint').click();await page.locator('#b-demo').click();}
   await b.locator('#hint-demo').waitFor();await sameTeaching(round,'demo');
   for(const page of [a,b])await page.locator('#b-demo-back').click();await sameTeaching(round,'return');
   for(let slot=0;slot<2;slot++){
    if(slot===1){await a.evaluate(({round,i})=>{APP.rounds[round].gen=()=>structuredClone(i);},{round,i:localInstances[round][1]});for(const page of [a,b])await page.locator('#b-next-group').click();}
    for(const page of [a,b])await page.evaluate(solution=>{(window.APP||window.app).handle.fill(solution);document.querySelector('#b-send').onclick();},solutions[round][slot]);
    for(const page of [a,b])await page.locator(slot===0?'#b-next-group':'.verdict.ok').waitFor();
    await sameTeaching(round,slot===0?'next':'completed');
   }
  }
  assert.equal(calls,12);await a.close();await b.close();
 }
 console.log('new/old parity: 2 widths × 4 rounds × initial/wrong/demo/return/next/completed; exact teaching DOM, rendered geometry/styles, drafts and controls; mock Worker replay; no external network');
});

oldSourceTest('worker_preview_pending_drafts_demo_and_stale_responses',async t=>{
 const h=await harness(t),context=await h.browser.newContext({viewport:{width:360,height:900}});t.after(()=>context.close());
 const page=await context.newPage();page.setDefaultTimeout(10000);
 const originals=Array.from({length:4},(_,round)=>[Q.generate(round,901),Q.generate(round,902)]);
 const projections=originals.map(items=>items.map((i,k)=>projectInstance(i,String(k).repeat(22))));
 const solutions=originals.map(items=>items.map(i=>Q.solution({...i,...projectInstance(i,'T'.repeat(22)).instance,...(i.round===0?{examples:i.examples}:{})})));
 await page.exposeFunction('mockPreview',(round,operation)=>privatePreview(originals[round][0],operation));
 await page.goto(h.base+'/new/115-g9/u2-06/index.html');
 await page.evaluate(async({projections,solutions})=>{
  const {mountWorkerActivity}=await import('/new/assets/dualsite-u206-worker.mjs');
  window.fixture={profile:{uid:'synthetic-preview',provider:'password'},slow:false,calls:0,demoAnswer:solutions[3][1]};
  const {ROUNDS}=await import('/new/shared/activities/u2-06/presentation.mjs'),roundView=ROUNDS[3].view;
  ROUNDS[3].view=(i,el,api)=>{if(api.demonstration)fixture.demoPreview=api.previewChart;return roundView(i,el,api);};
  const client={session:()=>fixture.profile,start:async(_,round)=>({question:{slot:0,data:projections[round][0]},hintExample:{question:{slot:0,data:projections[round][1]},answer:solutions[round][1]}}),
   previewChart:async(_,round,operation)=>{fixture.calls++;if(fixture.offline)throw Error('synthetic-offline');const code=await mockPreview(round,operation);if(fixture.slow)await new Promise(r=>fixture.release=r);return {code};},
   saveInput:(_activity,_round,value)=>{fixture.saved=structuredClone(value);},
   answer:async()=>({correct:false,feedback:'synthetic-feedback'})};
  window.app=await mountWorkerActivity({host:document.querySelector('main'),client});await app.load(3);
  window.fillChart=()=>app.handle.fill(solutions[3][0]);
 },{projections,solutions});
 await page.evaluate(()=>{fillChart();fixture.slow=true;document.querySelector('#chart-make').click();});
 await page.waitForFunction(()=>!!fixture.release);assert.equal(await page.locator('#chart-make').isDisabled(),true);
 // Any edit to a chart input invalidates the captured operation, even if its value is unchanged.
 await page.locator('#stat-0').dispatchEvent('input');await page.evaluate(()=>fixture.release());
 await page.waitForFunction(()=>!document.querySelector('#chart-make').disabled);assert.equal(await page.evaluate(()=>app.handle.get().chart===null),true);
 await page.evaluate(()=>{fixture.slow=false;document.querySelector('#chart-make').click();});
 await page.waitForFunction(()=>!!app.handle.get().chart);
 const saved=await page.evaluate(()=>({draft:app.handle.draft(),state:app.handle.get(),calls:fixture.calls}));
 assert.equal(await page.evaluate(()=>fixture.saved.preview?.code==='chart_ready'),true);
 await page.evaluate(()=>app.load(3));assert.equal(await page.evaluate(d=>app.handle.restoreDraft(d),saved.draft),true);
 assert.deepEqual(await page.evaluate(()=>app.handle.get()),saved.state);assert.equal(await page.evaluate(()=>fixture.calls),saved.calls);
 const altered=json(saved.draft);altered.preview.snapshot.stats[0]='invalid';assert.equal(await page.evaluate(d=>app.handle.restoreDraft(d),altered),false);
 const numeric=await page.locator('#stat-0').inputValue();await page.locator('#stat-0').fill('0'+numeric);await page.locator('#chart-make').click();
 await page.waitForFunction(()=>!!app.handle.get().chart);
 const leading=await page.evaluate(()=>({draft:app.handle.draft(),state:app.handle.get()}));await page.evaluate(()=>app.load(3));
 assert.equal(await page.evaluate(d=>app.handle.restoreDraft(d),leading.draft),true);assert.deepEqual(await page.evaluate(()=>app.handle.get()),leading.state);
 await page.evaluate(()=>{fillChart();document.querySelector('#b-send').onclick();});
 await page.locator('#verdict').waitFor();await page.locator('#b-hint').click();await page.locator('#b-hint').click();await page.locator('#b-demo').click();await page.locator('#hint-demo').waitFor();
 const demoCalls=await page.evaluate(()=>fixture.calls),formalState=await page.evaluate(()=>app.handle.get());
 const demoCode=await page.evaluate(()=>{
  const a=fixture.demoAnswer;
  return fixture.demoPreview({op:'chart',filter:{group:a.filter.group,slot:a.filter.slot},stats:a.stats,source:a.chart.source,title:a.chart.title});
 });
 assert.equal(demoCode,'chart_ready');
 assert.equal(await page.evaluate(()=>fixture.calls),demoCalls);assert.deepEqual(await page.evaluate(()=>app.handle.get()),formalState);
 await page.locator('#b-demo-back').click();
 await page.evaluate(()=>{fillChart();fixture.offline=true;document.querySelector('#chart-make').click();});
 await page.waitForFunction(()=>!document.querySelector('#chart-make').disabled);
 assert.equal(await page.evaluate(()=>app.handle.get().chart===null),true);
 assert.equal(await page.locator('#send-hint').evaluate(el=>el.textContent.length>0),true);
 await page.evaluate(()=>fixture.offline=false);
 // A fresh question and disposal both invalidate an in-flight reply.
 for(const action of ['load','identity','dispose']){
  await page.evaluate(()=>{fillChart();fixture.slow=true;delete fixture.release;document.querySelector('#chart-make').click();});await page.waitForFunction(()=>!!fixture.release);
  await page.evaluate(async action=>{if(action==='load')await app.load(2);if(action==='identity')fixture.profile={uid:'another'};if(action==='dispose')app.dispose();fixture.release();},action);
  if(action==='load'){assert.equal(await page.evaluate(()=>app.inst.round),2);await page.evaluate(()=>app.load(3));}
  if(action==='identity'){assert.equal(await page.evaluate(()=>app.handle.get().chart===null),true);await page.evaluate(async()=>{fixture.profile={uid:'synthetic-preview',provider:'password'};await app.load(3);});}
 }
});
