import {workerSource,workerSkip} from './helpers/worker-source.mjs';
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {isDeepStrictEqual} from 'node:util';
import {createServer} from 'node:http';
import {readFile,mkdtemp,rm,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildSite,U206_SHARED_ENABLED,scanRelease} from '../tools/build-fullrev-site.mjs';
import {config} from './fixtures/fullrev.mjs';
import {SheetModel as Q,projectInstance} from '../shared/activities/u2-06/generator-check.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
let browser,server,base,dir,output,noticeOutput,selectedOutput,current,m;
before(async()=>{
 if(!workerSource)return;
 const load=p=>import(pathToFileURL(resolve(workerSource,p)).href);
 const [{setup},{ticketEnv},{batchData},{buildParityBundle},{contentDigest,formalPaths},{readPath},{guestPath}]=await Promise.all([
  load('tests/formal-fixtures.mjs'),load('tests/ticket-fixtures.mjs'),load('tests/pr6-fixtures.mjs'),load('scripts/import-u206-parity.mjs'),load('src/formal-contract.mjs'),load('src/formal/read-model.mjs'),load('src/formal/guest.mjs')]);
 m={setup,ticketEnv,batchData,contentDigest,readPath,guestPath,guestPaths:formalPaths('115-g9','c901_1'),paths:formalPaths('115-g9','synthetic-class'),...await buildParityBundle()};
 dir=await mkdtemp(join(tmpdir(),'ybs-f2-release-'));output=join(dir,'site');
 const built=await buildSite({output,config:{...config,answerTickets:true,readModelModule:'/assets/fullrev-read-model.mjs'},workerSource,u206Shared:true});
 assert.equal(built.scan.hits,0);assert.equal(built.scan.u206Public.leaks,0);assert.equal(built.scan.u206Public.instances,128);
 // Always exercise both build parameters, then prove the unparameterized
 // production build selects the exact tree for the checked-in flag.
 noticeOutput=join(dir,'notice');selectedOutput=join(dir,'selected');
 const options={config:{...config,answerTickets:true,readModelModule:'/assets/fullrev-read-model.mjs'},workerSource};
 const notice=await buildSite({...options,output:noticeOutput,u206Shared:false});
 const selected=await buildSite({...options,output:selectedOutput});
 for(const result of [notice,selected]){
  assert.equal(result.scan.hits,0);assert.equal(result.scan.u206Public.leaks,0);assert.equal(result.scan.u206Public.instances,128);
 }
 assert.equal(selected.releaseId,U206_SHARED_ENABLED?built.releaseId:notice.releaseId);
 assert.equal(selected.scan.sha256,U206_SHARED_ENABLED?built.scan.sha256:notice.scan.sha256);
 const victim=join(output,'shared/activities/u2-06/model.mjs'),original=await readFile(victim);
 await writeFile(victim,Buffer.concat([original,Buffer.from('\nexport const unexpectedCriterion=42;')]));
 await assert.rejects(scanRelease({output,workerSource}),/u206_canonical_drift/);await writeFile(victim,original);
 server=createServer(async(req,res)=>{try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path.startsWith('/worker/')){
   let raw='';for await(const chunk of req)raw+=chunk;
   if(!current.guest||!path.endsWith('/preview'))current.h.advance(60001);
   res.setHeader('x-synthetic-now',String(current.h.now()+Date.now()-current.openedAt));
   const op=path.slice(8),body=JSON.parse(raw);current.requests.push({op,body});
   if(current.offline&&op==='ticket/answer'){current.requests.at(-1).status=503;return res.writeHead(503,{'content-type':'application/json','retry-after':'1'}).end('{"error":"synthetic_offline"}');}
   const before=JSON.stringify(current.h.db.metrics),reply=await current.h.call(op,body,{instance:current.worker,uid:current.guest?'fake-guest':'fake-uid-a'});
   current.requests.at(-1).status=reply.status;
   if(reply.body.question)current.question=reply.body.question;
   if(op.endsWith('/preview'))assert.equal(JSON.stringify(current.h.db.metrics),before);
   if(op.endsWith('/start')||op.endsWith('/resume'))current.start=reply.body;
   const headers={'content-type':'application/json'};
   for(const name of ['cache-control','retry-after'])if(reply.headers.has(name))headers[name]=reply.headers.get(name);
   return res.writeHead(reply.status,headers).end(JSON.stringify(reply.body));
  }
  if(path==='/assets/fullrev-client.mjs')return res.writeHead(200,{'content-type':'text/javascript'}).end(`
   import {harness,config} from '/tests/fixtures/fullrev.mjs';
   import {createClient} from '/assets/fullrev-client-core.mjs';
   import {createReadModel} from '/assets/fullrev-read-model.mjs';
   export async function createBrowserClient(){
    const guest=${!!current.guest};
    const restoredProvider=sessionStorage.getItem('ybs:fullrev:'+config.firebase.projectId+':115-g9')?(guest?'anonymous':${!!current.owner}?'google.com':'password'):undefined;
    const h=await harness({shared:localStorage,storage:sessionStorage,events:window,restoredProvider});
    h.state.uid=guest?'fake-guest':'fake-uid-a';h.state.owner=${!!current.owner};h.state.hints=guest?{}:{'115-g9':'synthetic-class'};if(restoredProvider)h.auth.currentUser.uid=h.state.uid;
    let clock=${current.h.now()+Date.now()-current.openedAt},at=performance.now();
    const now=()=>Math.floor(clock+performance.now()-at);
    window.advancePreviewClock=ms=>{clock+=ms;};
    const session=async()=>h.session,fetcher=async(url,init)=>{
     const response=await fetch('/worker'+new URL(url).pathname,init);
     clock=Number(response.headers.get('x-synthetic-now'));at=performance.now();return response;
    };
    const readModel=createReadModel({session,project:config.firebase.projectId,course:'115-g9',workerOrigin:config.workerOrigin,fetcher});
    const client=createClient({config:{...config,answerTickets:true},session,now,readModel,shared:localStorage,storage:sessionStorage,events:window,requestId:()=>crypto.randomUUID(),fetcher});
    const teacherFixture=${JSON.stringify({question:{data:projectInstance(Q.generate(0,7),'t'.repeat(22))},solution:{answer:Q.solution(Q.generate(0,7)),notes:['合成教師示範']}})};
    const exposed=${!!current.owner}?{...client,teacherQuestion:async()=>structuredClone(teacherFixture)}:client;
    window.testClient=exposed;return exposed;
   }`);
  if(path==='/assets/fullrev-client-core.mjs')return res.writeHead(200,{'content-type':'text/javascript'}).end(await readFile(new URL('../assets/fullrev-client.mjs',import.meta.url)));
  if(path==='/tests/fixtures/fullrev.mjs')return res.writeHead(200,{'content-type':'text/javascript'}).end((await readFile(new URL('./fixtures/fullrev.mjs',import.meta.url),'utf8')).replace('../../assets/fullrev-client.mjs','/assets/fullrev-client-core.mjs'));
  if(path==='/reference.html')return res.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/shared/activity-shell.css"><link rel="stylesheet" href="/shared/activities/u2-06/activity.css"><main id="reference"></main>');
  const tree=path.startsWith('/notice/')?noticeOutput:path.startsWith('/selected/')?selectedOutput:output;
  const local=path.replace(/^\/(?:notice|selected)(?=\/)/,'');
  const file=resolve(tree,'.'+local+(local.endsWith('/')?'index.html':''));if(!file.startsWith(tree+'/'))return res.writeHead(403).end();
  let bytes=await readFile(file);if(file.endsWith('index.html'))bytes=Buffer.from(bytes.toString().replace('YBS.mountActivity(','window.releaseMounted=YBS.mountActivity('));
  res.writeHead(200,{'content-type':extname(file)==='.html'?'text/html; charset=utf-8':extname(file)==='.css'?'text/css':'text/javascript'}).end(bytes);
 }catch(error){current?.errors.push(error.message);res.writeHead(500).end('synthetic-server-failure');}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true});
});
after(async()=>{await browser?.close();if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}if(dir)await rm(dir,{recursive:true,force:true});});
async function open(t,width=360,prefix='',guest=false,owner=false){
 const h=await m.setup(undefined,{banks:{[m.key]:m.bundle}});for(const [p,d]of Object.entries(await m.batchData(h.now())))h.db.seed(p,d);
 h.db.pathValidator=guest?m.guestPath:m.readPath;
 if(guest){
  const roster=structuredClone(h.db.docs.get(m.paths.roster));
  for(const [uid,b]of Object.entries(roster.bindings))if(b.provider==='anonymous')delete roster.bindings[uid];
  h.db.seed(m.guestPaths.roster,roster);h.setClassHints('fake-guest',{});
 }
 const content={schemaVersion:1,activity:8,contentVersion:'u206-parity-v4',rendererType:'ybs-v1',data:{title:'合成活動',instruction:'合成教學流程'}};
 content.contentHash=await m.contentDigest(content);h.db.seed(m.paths.content(8,'u206-parity-v4'),content);
 h.change(m.paths.global,g=>Object.assign(g.activities[8],{configVersion:3,contentVersion:'u206-parity-v4',contentHash:content.contentHash,graderVersion:m.key.slice(2)}));
 current={h,guest,owner,openedAt:Date.now(),worker:h.freshWorker({...m.ticketEnv,FIREBASE_PROJECT_ID:config.firebase.projectId,YBS_PROJECT_ID:config.firebase.projectId}),requests:[],errors:[]};
 const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'});t.after(()=>context.close());
 await context.route('**/*',route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
 const page=await context.newPage();page.setDefaultTimeout(8000);page.on('pageerror',e=>current.errors.push(e.message));
 await page.clock.setFixedTime(new Date('2027-07-01T00:00:00+08:00'));await page.goto(base+prefix+'/115-g9/u2-06/');
 await page.locator('#gate .ybs-login').first().waitFor();
 assert.equal(await page.locator('#account-header').isVisible(),false);
 assert.equal(await page.locator('#activity-tools').isVisible(),false);
 assert.equal(await page.locator('#gate > a').getAttribute('href'),'../../');
 assert.equal(await page.locator('#gate > h1').innerText(),'第 14 週｜志工回覆整理所');
 const guestLink=page.locator('#gate summary');
 assert.deepEqual(await guestLink.evaluate(el=>{
  const style=getComputedStyle(el),teacher=getComputedStyle(document.querySelector('[data-teacher-login]'));
  return {marker:style.listStyleType,color:style.color===teacher.color,underline:style.textDecorationLine===teacher.textDecorationLine};
 }),{marker:'none',color:true,underline:true});
 await guestLink.focus();await page.keyboard.press('Enter');
 assert.equal(await page.locator('#gate details').evaluate(el=>el.open),true);
 assert.equal(await page.locator('#gate [name="cls"]').isVisible(),true);
 await page.keyboard.press('Enter');
 assert.equal(await page.locator('#gate details').evaluate(el=>el.open),false);
 await page.getByLabel('帳號',{exact:true}).focus();
 await loginCardShot(page,'new','logged-out',width);
 if(owner){await page.getByRole('button',{name:'教師登入',exact:true}).click();}
 else if(guest){await page.getByText('訪客登入',{exact:true}).click();await page.locator('[name="cls"]').fill('901');await page.locator('[name="seat"]').fill('1');await page.getByRole('button',{name:'用班級＋座號開始',exact:true}).click();}
 else{await page.getByLabel('帳號',{exact:true}).fill('9990001');await page.getByLabel('密碼',{exact:true}).fill('synthetic-password');await page.getByRole('button',{name:'登入',exact:true}).click();}
 if(!guest&&!owner){await page.locator('#g-isme:not([hidden])').waitFor();assert.equal(current.requests.some(r=>r.op==='ticket/start'),false);await page.locator('#g-isme').click();}
 await page.locator(owner?'#tbar':'.u206-sheet').waitFor();
 assert.equal(await page.locator('#account-header').isVisible(),true);
 assert.equal(await page.locator('#activity-tools').isVisible(),true);
 await loginCardShot(page,'new',owner?'teacher':guest?'guest':'student',width);
 return page;
}

async function loginCardShot(page,site,state,width){
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no horizontal scrolling');
 const dir=process.env.YBS_LOGINCARD_SHOTS;
 if(dir&&[360,1280].includes(width)){await mkdir(dir,{recursive:true});await page.screenshot({path:join(dir,`${site}-${state}-${width}.png`),fullPage:true});}
}
async function activity(page){await page.waitForFunction(async()=>!!(await window.releaseMounted).activity);}
async function fill(page){
 const q=current.question;
 // A test-only private checker supplies synthetic controls; no answer enters a release file.
 const {SheetModel}=await import(new URL('../shared/activities/u2-06/generator-check.mjs',import.meta.url));
 const instance={...q.data.instance,rows:q.data.instance.rows.map((r,k)=>({...r,id:'row-'+k}))};
 const answer=SheetModel.solution(instance);
 await activity(page);await page.evaluate(async answer=>(await releaseMounted).activity.handle.fill(answer),answer);
 // fill is a demonstration API; a student's input event drives readiness and persistence.
 await page.locator('#percent').dispatchEvent('input');
}
function teachingSnapshot(){
 return ['#task-instructions','#original-work','#hint-ladder','#rounds'].map(selector=>{
  const root=document.querySelector(selector),box=root.getBoundingClientRect();
  return {html:root.outerHTML,styles:[root,...root.querySelectorAll('*')].map(e=>{
   const s=getComputedStyle(e),r=e.getBoundingClientRect(),empty=r.width===0&&r.height===0;
   // A hidden element's zero rectangle has no position relative to its teaching region.
   return [e.tagName,s.fontFamily,s.fontSize,s.fontWeight,s.lineHeight,s.color,s.backgroundColor,s.padding,s.border,r.width,r.height,empty?0:r.x-box.x,empty?0:r.y-box.y];
  })};
 });
}
async function assertNotice(t,prefix){
 const context=await browser.newContext({viewport:{width:360,height:900}});t.after(()=>context.close());
 const requests=[],errors=[];
 await context.route('**/*',route=>{
  const url=new URL(route.request().url());requests.push(url.pathname);
  return url.origin===base?route.continue():route.abort();
 });
 const page=await context.newPage();page.on('pageerror',e=>errors.push(e.message));
 await page.goto(base+prefix+'/115-g9/u2-06/');
 assert.equal(await page.getByRole('heading',{name:'這週的 u2-06 請到舊站完成'}).isVisible(),true);
 assert.equal(await page.getByRole('link',{name:'前往舊站 u2-06'}).getAttribute('href'),'/ybs-old/115-g9/u2-06/');
 assert.equal(await page.locator('script,#stage,.u206-sheet,input,button').count(),0);
 assert.equal(requests.some(path=>path.startsWith('/worker/')),false);
 assert.deepEqual(errors,[]);
}
test('F2 false parameter builds a working notice without login, renderer or Worker requests',async t=>{
 if(!workerSource){t.skip(workerSkip);return;}
 await assertNotice(t,'/notice');
});
test('F2 default build follows the source flag: notice or real ticketed shared activity',async t=>{
 if(!workerSource){t.skip(workerSkip);return;}
 if(!U206_SHARED_ENABLED){await assertNotice(t,'/selected');return;}
 const page=await open(t,360,'/selected');await activity(page);
 assert.equal(await page.locator('.u206-sheet').isVisible(),true);
 assert.equal(current.requests.some(r=>r.op==='ticket/start'&&r.status===200),true);
 assert.deepEqual(current.errors,[]);
});
test('F2 enabled release: accepted-kit teaching DOM/styles at 360/768/1280 and all four free-choice rounds',{timeout:180000},async t=>{
 if(!workerSource){t.skip(workerSkip);return;}
 for(const width of [360,768,1280]){
  const page=await open(t,width),reference=await page.context().newPage();await reference.goto(base+'/reference.html');
  for(const round of [0,3,1,2]){
   if(round!==0){await page.locator(`#rounds button[data-i="${round}"]`).click();await page.waitForFunction(round=>document.querySelector('#current-round-number')?.textContent==='第 '+(round+1)+' 關',round);}
   const response=structuredClone(current.start);await reference.evaluate(async({response,round})=>{
    const {mountWorkerActivity}=await import('/assets/dualsite-u206-worker.mjs');window.refResponse=response;
    if(window.ref)await window.ref.load(round);
    else window.ref=await mountWorkerActivity({host:document.querySelector('#reference'),initialRound:round,client:{session:()=>({uid:'synthetic-reviewer'}),start:async()=>window.refResponse}});
   },{response,round});
   await page.mouse.move(0,0);await reference.mouse.move(0,0);
   const actual=await page.evaluate(teachingSnapshot),expected=await reference.evaluate(teachingSnapshot);
   const differences=actual.map((region,k)=>({region:k,htmlEqual:region.html===expected[k].html,styles:region.styles.flatMap((row,j)=>row.flatMap((v,p)=>isDeepStrictEqual(v,expected[k].styles[j]?.[p])?[]:[{element:j,property:p,actual:v,expected:expected[k].styles[j]?.[p]}])).slice(0,8)}));
   assert.ok(isDeepStrictEqual(actual,expected),JSON.stringify({width,round,differences}));
   const overflow=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,header:[...document.querySelectorAll('#account-header .header-bar,#account-header .header-back,#account-header .header-account,#xp-header,#xp-level,#xp-level .xp-wide,#account,#account-header .account-name')].map(e=>({tag:e.tagName,id:e.id,cls:e.className,display:getComputedStyle(e).display,x:e.getBoundingClientRect().x,width:e.getBoundingClientRect().width})),elements:[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>innerWidth+1).slice(0,8).map(e=>({tag:e.tagName,id:e.id,cls:e.className,width:e.getBoundingClientRect().width}))}));
   assert.ok(overflow.scroll<=overflow.width+1,JSON.stringify({round,...overflow}));
  }
  assert.deepEqual(current.errors,[]);await page.context().close();
 }
});
test('F2 real client + C1 v4: preview, isolated hint, wrong answer, retry, draft/group restore, final effective XP and logout',{timeout:180000},async t=>{
 if(!workerSource){t.skip(workerSkip);return;}
 const page=await open(t,1280);await page.locator('#rounds button[data-i="3"]').click();await page.locator('#chart-make').waitFor();
 await page.locator('#chart-make').click();await page.waitForFunction(()=>testClient.state().pending===false&&document.querySelector('.sheet-status')?.textContent);
 assert.equal(current.requests.some(r=>r.op==='ticket/preview'),true);
 await fill(page);await page.locator('#percent').fill('999');await page.locator('#b-send').click();await page.getByRole('heading',{name:'還不對',exact:true}).waitFor();
 await page.locator('#b-hint').click();await page.locator('#b-hint').click();
 const beforeDemo=await page.evaluate(async()=>JSON.stringify((await releaseMounted).activity.handle.draft()));
 const requests=current.requests.length;await page.locator('#b-demo').click();await page.locator('#b-demo-back').click();
 assert.equal(current.requests.length,requests);assert.equal(await page.evaluate(async()=>JSON.stringify((await releaseMounted).activity.handle.draft())),beforeDemo);
 await fill(page);await page.locator('#b-send').click();await page.locator('#b-next-group').waitFor();
 await page.locator('#b-next-group').click();await fill(page);
 const draft=await page.evaluate(async()=>JSON.stringify((await releaseMounted).activity.handle.draft()));
 await page.reload();await page.locator('#g-isme:not([hidden])').waitFor();await page.locator('#g-isme').click();await page.locator('.u206-sheet').waitFor();await activity(page);
 assert.ok(await page.evaluate(async()=>JSON.stringify((await releaseMounted).activity.handle.draft()))===draft,'draft roundtrip must preserve all controls');assert.match(await page.locator('#round-status').innerText(),/1\/2/);
 current.offline=true;await page.locator('#b-send').click();await page.locator('#b-retry:not([hidden])').waitFor();current.offline=false;
 if(await page.locator('#b-retry').isVisible())await page.locator('#b-retry').click();
 try{await page.getByRole('heading',{name:'過關！',exact:true}).waitFor();}catch(error){
  error.message+='\n'+JSON.stringify({requests:current.requests.map(({op,status})=>({op,status})),state:await page.evaluate(()=>({status:testClient.state().status,pending:testClient.state().pending,sync:document.querySelector('#sync').textContent})),errors:current.errors});throw error;
 }
 assert.match(await page.locator('#sync').innerText(),/已上傳/);assert.match(await page.locator('#xp-total').innerText(),/XP/);assert.equal(await page.locator('#rounds button.passed').count(),1);
 assert.equal([...current.h.db.docs.keys()].filter(p=>p.includes('/validatedResults/')).length,1);
 assert.deepEqual(current.errors,[]);await page.locator('#account-toggle').click();await page.locator('#b-logout').click();assert.equal(await page.locator('.u206-sheet').count(),0);assert.equal(await page.locator('#account-header').isVisible(),false);assert.equal(await page.locator('#activity-tools').isVisible(),false);assert.equal(await page.locator('#xp-header').isVisible(),false);
});
test('F2 guest fourth round: five preview codes, renewal, reload, second group, isolation and pending completion',{timeout:180000},async t=>{
 if(!workerSource){t.skip(workerSkip);return;}
 const page=await open(t,1280,'',true);await page.locator('#rounds button[data-i="3"]').click();await page.locator('#chart-make').waitFor();
 assert.ok(current.start.previewTicketVersion===1&&current.start.previewTicket.startsWith('ybs-guest-preview-v1.'));
 assert.equal(current.start.ticket,undefined);
 await page.locator('#chart-make').click();await page.waitForFunction(()=>document.querySelector('#chart-make')?.disabled===false&&document.querySelector('.sheet-status')?.textContent);
 assert.ok(current.requests.some(r=>r.op==='guest/preview'&&r.status===200));
 const {SheetModel:Q}=await import(new URL('../shared/activities/u2-06/generator-check.mjs',import.meta.url));
 const {chartSnapshot}=await import(new URL('../shared/activities/u2-06/preview.mjs',import.meta.url));
 const q=current.question,instance={...q.data.instance,rows:q.data.instance.rows.map((r,k)=>({...r,id:'row-'+k}))};
 const state=Q.solution(instance),operation=chartSnapshot(state,state.chart.source,state.chart.title);
 const cases=[{...operation,filter:null,source:'synthetic-invalid',title:'synthetic-invalid',stats:['','','']},
  {...operation,source:'synthetic-invalid',title:'synthetic-invalid',stats:['','','']},
  {...operation,title:'synthetic-invalid',stats:['','','']},{...operation,stats:['','','']},operation];
 const codes=await page.evaluate(async operations=>{const codes=[];for(const operation of operations)codes.push((await testClient.previewChart(8,3,operation)).code);return codes;},cases);
 assert.deepEqual(codes,['filter_required','source_invalid','title_invalid','stats_invalid','chart_ready']);
 const body=current.requests.at(-1).body;
 assert.deepEqual(Object.keys(body).sort(),['course','classKey','cls','seat','activity','round','requestId','sid','slot','ticket','preview'].sort());
 assert.equal(body.cls,'901');assert.equal(body.seat,1);
 // A formal identity cannot borrow the anonymous capability or route it as an answer ticket.
 const before=JSON.stringify(current.h.db.metrics);
 const denied=await current.h.call('guest/preview',body,{uid:'fake-uid-a',instance:current.worker});
 assert.equal(denied.status,403);assert.equal(denied.body.error,'anonymous_required');
 const {cls,seat,...formalBody}=body;
 const mixed=await current.h.call('ticket/preview',formalBody,{uid:'fake-uid-a',instance:current.worker});
 assert.equal(mixed.body.error,'ticket_invalid');assert.equal(JSON.stringify(current.h.db.metrics),before);
 const oldTicket=current.start.previewTicket,expiry=Date.parse(current.start.previewExpiresAt),nearExpiry=expiry-current.h.now()-60000;
 current.h.advance(nearExpiry);await page.evaluate(ms=>advancePreviewClock(ms),nearExpiry);
 await fill(page);const draft=await page.evaluate(async()=>JSON.stringify((await releaseMounted).activity.handle.draft()));
 current.h.advance(60001);await page.evaluate(ms=>advancePreviewClock(ms),60001);
 const count=current.requests.length;
 assert.equal(await page.evaluate(async operation=>(await testClient.previewChart(8,3,operation)).code,operation),'chart_ready');
 assert.deepEqual(current.requests.slice(count).map(r=>r.op),['guest/resume','guest/preview']);
 assert.ok(current.start.previewTicket!==oldTicket);assert.equal(current.requests[count].body.ticket,undefined);
 assert.ok(await page.evaluate(async()=>JSON.stringify((await releaseMounted).activity.handle.draft()))===draft,'renewal preserves draft');
 await page.reload();await page.locator('.u206-sheet').waitFor();await activity(page);
 assert.ok(await page.evaluate(async()=>JSON.stringify((await releaseMounted).activity.handle.draft()))===draft,'reload preserves draft');
 await page.locator('#b-send').click();await page.locator('#b-next-group').waitFor();
 assert.ok(current.requests.at(-1).op==='guest/answer'&&current.requests.at(-1).body.ticket===undefined);
 await page.locator('#b-next-group').click();await fill(page);
 await page.locator('#chart-make').click();await page.waitForFunction(()=>document.querySelector('#chart-make')?.disabled===false&&document.querySelector('.sheet-status')?.textContent);
 await fill(page);
 await page.locator('#b-send').click();await page.getByRole('heading',{name:'過關！',exact:true}).waitFor();
 assert.match(await page.locator('#sync').innerText(),/已存待審，尚未採計/);
 assert.equal([...current.h.db.docs.keys()].filter(p=>p.includes('/guestAttempts/')).length,1);
 assert.equal([...current.h.db.docs.keys()].filter(p=>p.includes('/validatedResults/')).length,0);
 assert.equal(await page.evaluate(()=>Object.values(JSON.parse(sessionStorage.getItem('ybs:fullrev:'+testClient.project+':115-g9')).drafts).length),0);
 assert.equal(current.requests.some(r=>r.op.startsWith('ticket/')),false);assert.deepEqual(current.errors,[]);
 await page.locator('#account-toggle').click();await page.locator('#b-logout').click();assert.equal(await page.locator('.u206-sheet').count(),0);assert.equal(await page.locator('#account-header').isVisible(),false);assert.equal(await page.locator('#activity-tools').isVisible(),false);
 assert.equal(await page.evaluate(()=>[...Object.keys(localStorage),...Object.keys(sessionStorage)].some(k=>/work:/.test(k))),false);
});

test('u2-06 login card restores chrome for guest and teacher at 360/1280, then hides it on logout',async t=>{
 if(!workerSource){t.skip(workerSkip);return;}
 for(const width of [360,1280])for(const owner of [false,true]){
  const page=await open(t,width,'',!owner,owner);
  assert.equal(await page.locator('#rounds').isVisible(),true);
  await page.reload();
  await page.locator(owner?'#tbar':'.u206-sheet').waitFor();
  assert.equal(await page.locator('#account-header').isVisible(),true);
  assert.equal(await page.locator('#activity-tools').isVisible(),true);
  assert.equal(await page.locator('#rounds').isVisible(),true);
  await page.locator('#account-toggle').click();await page.locator('#b-logout').click();
  await page.locator('#gate .ybs-login').first().waitFor();
  assert.equal(await page.locator('#account-header').isVisible(),false);
  assert.equal(await page.locator('#activity-tools').isVisible(),false);
  await page.reload();await page.locator('#gate .ybs-login').first().waitFor();
  assert.equal(await page.locator('#account-header').isVisible(),false);
  assert.equal(await page.locator('#activity-tools').isVisible(),false);
  assert.equal(await page.locator('#gate summary').innerText(),'訪客登入');
  assert.equal(await page.locator('#gate summary').evaluate(el=>!!(el.compareDocumentPosition(document.querySelector('[data-teacher-login]'))&Node.DOCUMENT_POSITION_FOLLOWING)),true);
 }
});
