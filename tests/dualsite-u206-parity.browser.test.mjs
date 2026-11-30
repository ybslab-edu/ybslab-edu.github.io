// Fixed O@a38519a vs generated local overlay; no production identity or network.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp,readFile,mkdir} from 'node:fs/promises';
import {join,resolve,extname} from 'node:path';
import {tmpdir} from 'node:os';
import {exportDualsite} from '../tools/export-dualsite.mjs';
import {SheetModel as Q,projectInstance} from '../shared/activities/u2-06/generator-check.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const json=x=>JSON.parse(JSON.stringify(x));
async function harness(t){
 const parent=await mkdtemp(join(tmpdir(),'dualsite-browser-')),output=join(parent,'export');await exportDualsite({output});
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
  await page.goto(base+'/'+site+'/115-g9/u2-06/index.html');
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
test('generated old candidate equals a38519a in DOM, controls, feedback, hints/demo, focus, scroll and two groups',async t=>{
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

test('Worker candidate uses the same view and flow; slow/offline/unconfirmed response cannot award completion',async t=>{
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

test('shared view drafts replay controls, retain pending selections and reject another material instance',async t=>{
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
