import {workerSource,workerSkip} from './helpers/worker-source.mjs';
import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdtemp,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,extname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {buildSite} from '../tools/build-fullrev-site.mjs';
import {MANAGED_ACTIVITIES,BATCH8,ROUND_COPY} from '../assets/fullrev-activities.mjs';
import {config} from './fixtures/fullrev.mjs';
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
let browser,server,base,dir,output,current,modules,shots;
// This suite retains the pre-cutover renderer and notice contract; the
// mandatory F2 release suite covers both states with the real v4 Worker.
const u206Shared=false,OLD_SITE_NOTICES=new Set(['115-g9:8']);
// 全關卡驗收固定在最後一堂課之後；只改瀏覽器 Date，保留真實計時器與正式週次鎖。
const allActivitiesOpenAt=new Date('2027-07-01T00:00:00+08:00');
before(async()=>{
  if(!workerSource)return;
  shots=process.env.YBS_TEST_SHOT_DIR?resolve(process.env.YBS_TEST_SHOT_DIR):await mkdtemp(join(tmpdir(),'ybs-release-shots-'));
  await mkdir(shots,{recursive:true});
  const load=p=>import(pathToFileURL(resolve(workerSource,p)).href);
  const [{createFormalWorker},{MemoryFirestore},{readPath:formalPath},{batchData,privateAnswer},{ENV,CLASS_HINTS,password,paths},{EPOCH,ORIGIN}]=await Promise.all([
    load('src/formal/index.mjs'),load('src/memory-adapter.mjs'),load('src/formal/read-model.mjs'),load('tests/pr6-fixtures.mjs'),load('tests/formal-fixtures.mjs'),load('tests/fixtures.mjs')]);
  const {volunteerCheck}=await load('src/formal/volunteer-questions.mjs');
  modules={createFormalWorker,MemoryFirestore,formalPath,batchData,privateAnswer,ENV,CLASS_HINTS,password,paths,EPOCH,ORIGIN,volunteerCheck};
  dir=await mkdtemp(join(tmpdir(),'ybs-pr6-browser-'));output=join(dir,'public');await buildSite({output,config:{...config,answerTickets:true,readModelModule:'/assets/fullrev-read-model.mjs'},workerSource,u206Shared});
  server=createServer(async(req,res)=>{
    try {
      const path=new URL(req.url,'http://localhost').pathname;
      if(path.startsWith('/worker/')) {
        let raw='';for await(const chunk of req)raw+=chunk;
        current.clock+=60001;current.requests.push({op:path.slice(8),body:JSON.parse(raw)});
        const r=await current.worker.fetch(new Request('https://synthetic.invalid/'+path.slice(8),{method:'POST',headers:{origin:ORIGIN,authorization:'Bearer fake-uid-a','content-type':'application/json'},body:raw}));
        if(current.dropSecond&&path==='/worker/answer'&&JSON.parse(raw).slot===1){current.dropSecond=false;res.writeHead(503,{'Content-Type':'application/json','retry-after':'60'}).end('{"error":"synthetic_lost_response"}');return;}
        res.writeHead(r.status,{'Content-Type':'application/json'}).end(await r.text());return;
      }
      if(path==='/assets/fullrev-client.mjs')return res.writeHead(200,{'Content-Type':'text/javascript'}).end(`
        import {harness,config} from '/tests/fixtures/fullrev.mjs';
        import {createClient} from '/assets/fullrev-client-core.mjs';
        import {createReadModel} from '/assets/fullrev-read-model.mjs';
        export async function createBrowserClient(){
          const restoredProvider=sessionStorage.getItem('ybs:fullrev:synthetic-ybs-pr5:115-g9')?'password':undefined;
          const app=await harness({shared:localStorage,storage:sessionStorage,events:window,restoredProvider,
            requestId:()=>crypto.randomUUID(),fetcher:(url,init)=>fetch('/worker'+new URL(url).pathname,init)});
          app.state.uid='fake-uid-a';app.state.owner=false;app.state.hints={'115-g9':'synthetic-class'};
          if(restoredProvider)app.auth.currentUser.uid='fake-uid-a';
          // 頁面日曆仍固定在全部活動開放後；作答期限與模擬 Worker 使用同一時鐘。
          let clock=${current.clock};const advance=app.advance;app.advance=(ms=60001)=>{advance(ms);clock+=ms;};
          const session=async()=>app.session,fetcher=(url,init)=>fetch('/worker'+new URL(url).pathname,init);
          const model=createReadModel({session,project:config.firebase.projectId,course:'115-g9',workerOrigin:config.workerOrigin,fetcher});
          app.client=createClient({config,session,now:()=>clock,readModel:model,shared:localStorage,storage:sessionStorage,events:window,requestId:()=>crypto.randomUUID(),fetcher});
          window.app=app;return app.client;
        }`);
      if(path==='/assets/fullrev-client-core.mjs')return res.writeHead(200,{'Content-Type':'text/javascript'}).end(await readFile(new URL('../assets/fullrev-client.mjs',import.meta.url)));
      if(path==='/tests/fixtures/fullrev.mjs')return res.writeHead(200,{'Content-Type':'text/javascript'}).end((await readFile(new URL('./fixtures/fullrev.mjs',import.meta.url),'utf8')).replace('../../assets/fullrev-client.mjs','/assets/fullrev-client-core.mjs'));
      const file=resolve(output,'.'+path+(path.endsWith('/')?'index.html':''));if(!file.startsWith(output+'/'))return res.writeHead(403).end();
      const content=await readFile(file);res.writeHead(200,{'Content-Type':extname(file)==='.html'?'text/html; charset=utf-8':extname(file)==='.css'?'text/css':'text/javascript'}).end(content);
    }catch(e){res.writeHead(500).end('synthetic-server-failure');}
  });await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));base='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({headless:true});
});
after(async()=>{await browser?.close();if(server?.listening)await new Promise(resolve=>server.close(resolve));if(dir)await rm(dir,{recursive:true,force:true});});
async function reset(activity,round=0,{recording=false}={}) {
  const m=modules,state={clock:m.EPOCH,requests:[]};
  state.db=new m.MemoryFirestore(await m.batchData(state.clock),{now:()=>state.clock,pathValidator:m.formalPath});
  if(activity===4){state.db.docs.get(m.paths.global).activities[4].rounds=[0,1,2,3];for(const member of Object.values(state.db.docs.get(m.paths.roster).members))for(let i=0;i<3;i++)member.roundEpochs[`4:${i}`]=0;}
  if(recording&&activity===4){const {default:banks}=await import(pathToFileURL(resolve(workerSource,'src/formal/banks/pr6-batch8.mjs')).href);state.db.docs.get(m.paths.global).activities[4].graderVersion=Object.keys(banks)[0].split(':')[1];}
  // 單關 renderer 驗收先備妥前關的合成舊過關紀錄；仍由真實投影驗證，不繞過關卡鎖。
  if(round){const {legacyRow}=await import(pathToFileURL(resolve(workerSource,'tests/legacy-progress-fixtures.mjs')).href),{legacyOpenAt}=await import(pathToFileURL(resolve(workerSource,'src/formal/legacy-progress.mjs')).href);for(let i=0;i<round;i++){
    const row=legacyRow(activity,i,{subject:'synthetic-a',at:legacyOpenAt(activity)+864e5});state.db.seed(row.path,row.data);
  }}
  state.worker=m.createFormalWorker({env:{...m.ENV,FIREBASE_PROJECT_ID:config.firebase.projectId,YBS_PROJECT_ID:config.firebase.projectId},adapter:state.db,now:()=>state.clock,verifier:{verify:async uid=>({...m.password(uid),ybsClassKeys:m.CLASS_HINTS})}});current=state;
}
async function fill(page,type,answer) {
  if(type.startsWith('binary-encode')) {
    for(let i=0;i<answer.length;i++)if(await page.locator(`[data-bit="${i}"]`).getAttribute('aria-pressed')!==String(!!answer[i]))await page.locator(`[data-bit="${i}"]`).click();
  }else if(type==='finite-bank-v1') {
    const mode=current.db.docs.get(modules.paths.head('synthetic-a')).activeSession.questions[current.db.docs.get(modules.paths.head('synthetic-a')).activeSession.slot].data.mode;
    if(mode==='photo'){
      const session=current.db.docs.get(modules.paths.head('synthetic-a')).activeSession,d=session.questions[0].data;
      for(const [name,list,value] of [['格子數',d.resolutions,answer.n],['顏色數',d.depths,answer.d]])await page.getByRole('slider',{name,exact:true}).evaluate((el,index)=>{el.value=index;el.dispatchEvent(new Event('input'));},list.indexOf(value));
      for(let i=0;i<2;i++)for(let j=0;j<answer.answers[i].length;j++){const b=page.locator(`[data-photo-index="${i}"][data-photo-field="${j}"][data-choice="${answer.answers[i][j]}"]`);if(await b.getAttribute('aria-pressed')!=='true')await b.click();}
    }
    else if(mode.endsWith('-performance')){
      for(const b of await page.locator('[data-slot-index]').all())if(!await b.innerText().then(t=>t.includes('待放入')))await b.click();
      for(const index of answer)await page.locator(`[data-pool-index="${index}"]`).click();
    }
    else if(['form-','sheet-','media-'].some(prefix=>mode.startsWith(prefix))){for(let k=0;k<answer.length;k++){const field=page.locator(`[data-answer-field="${k}"]`);if(await field.evaluate(e=>e.tagName)==='SELECT')await field.selectOption(String(answer[k]));else await field.fill(String(answer[k]));}}
    else if(['means-1d','kmeans-1d','centroid-2d'].includes(mode)) {for(let k=0;k<answer.length;k++)await page.locator(`[data-answer-field="${k}"]`).fill(String(answer[k]));}
    else if(['tree-build','regression','confusion-matrix'].includes(mode)) {for(const [key,value] of Object.entries(answer)){const field=page.locator(`[data-answer-field="${key}"]`);if(await field.evaluate(e=>e.tagName)==='SELECT')await field.selectOption(String(value));else await field.fill(String(value));}}
    else if(['tree-accuracy','moore'].includes(mode))await page.locator('[data-answer-field="value"]').fill(String(answer));
    else if(mode==='cpu-schedule'){
      const session=current.db.docs.get(modules.paths.head('synthetic-a')).activeSession,d=session.questions[session.slot].data;
      for(const k of answer)await page.locator('[data-pool-index]').filter({hasText:d.tasks[k][0]}).first().click();
    }
    else if(mode==='components'){for(let k=0;k<answer.length;k++)for(let j=0;j<2;j++)await page.locator(`[data-row="${k*2+j}"][data-choice="${answer[k][j]}"]`).click();}
    else if(mode==='scene-choice')await page.locator(`[data-scene-choice="${answer}"]`).click();
    else if(mode.startsWith('ascii-'))await page.locator('[data-answer-field="text"]').fill(Array.isArray(answer)?answer.join(' '):answer);
    else if(mode==='route'){while(Number(await page.locator('[data-route-length]').getAttribute('data-route-length'))>1)await page.getByRole('button',{name:'退一步',exact:true}).click();for(const name of answer.slice(1))await page.locator(`[data-route-node="${name}"]`).click();}
    else if(mode==='multi'||mode==='wifi-dead'){const selector=mode==='multi'?'[data-multi-index]':'[data-cell]';for(const b of await page.locator(selector).all()){const index=Number(await b.getAttribute(mode==='multi'?'data-multi-index':'data-cell'));if(await b.getAttribute('aria-pressed')!==String(answer.includes(index)))await b.click();}}
    else if(mode==='wifi-router'){const session=current.db.docs.get(modules.paths.head('synthetic-a')).activeSession;const d=session.questions[session.slot].data;await page.locator(`[data-cell="${d.cells[answer]}"]`).first().click();}
    else if(['order','chip-journey'].includes(mode))for(const index of answer)await page.locator(`[data-pool-index="${index}"]`).click();
    else {const choices=Array.isArray(answer)?answer:[answer];for(let i=0;i<choices.length;i++) {
      const b=page.locator(`[data-row="${i}"][data-choice="${choices[i]}"]`);if(await b.getAttribute('aria-pressed')!=='true')await b.click();
    }}
  }else for(const [key,value] of Object.entries(typeof answer==='number'?{value:answer}:answer)) {
    const input=page.locator(`[data-answer-field="${key}"]`);if(await input.evaluate(e=>e.tagName)==='SELECT')await input.selectOption(String(value));else await input.fill(String(value));
  }
}
test('PR6 真實切換頁 × PR5 client × Worker：118 關均可錯答修正、重新整理 resume、下一組與可信過關', {timeout:420000},async t=>{
  if(workerSkip){t.skip(workerSkip);return;}
  for(const a of MANAGED_ACTIVITIES)for(const round of a.managed) {
    if(process.env.YBS_PR6_SCOPE&&!process.env.YBS_PR6_SCOPE.split(',').includes(`${a.activity}:${round}`))continue;
    await t.test(`${a.activity}:${round}`,async()=>{
    await reset(a.activity,round);const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
    await page.clock.setFixedTime(allActivitiesOpenAt);
    page.setDefaultTimeout(6000);const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
    try {
      await page.goto(base+'/'+a.file);
      if(OLD_SITE_NOTICES.has(`${a.course||'115-g9'}:${a.activity}`)){await assertNotice(page);assert.equal(current.requests.length,0);return;}
      await page.getByRole('button',{name:'登入',exact:true}).waitFor();
      assert.equal(current.requests.length,0);assert.equal(await page.locator('#ybs-lock,#t-open').count(),0);
      await page.getByLabel('帳號',{exact:true}).fill('9990001');await page.getByLabel('密碼',{exact:true}).fill('synthetic-password');
      await page.evaluate(({activity,round})=>sessionStorage.setItem(`ybs:fullrev:round:synthetic-ybs-pr5:115-g9:${activity}:fake-uid-a`,String(round)),{activity:a.activity,round});
      await page.getByRole('button',{name:'登入',exact:true}).click();await page.locator('#g-isme').waitFor();assert.equal(await page.getByLabel('開始關卡',{exact:true}).count(),0);
      await page.setViewportSize({width:1280,height:800});
      const title=await page.locator('#activity-title').textContent();
      const sizes=await page.evaluate(()=>['g-whotext','g-notme'].map(id=>getComputedStyle(document.getElementById(id)).fontSize));
      assert.equal(sizes[0],sizes[1],'桌機確認身分文字須與不是我按鈕同大小');assert.ok(parseFloat(sizes[0])>=20);
      await page.setViewportSize({width:390,height:844});assert.equal(await page.locator('#activity-title').textContent(),title);
      await page.locator('#g-isme').click();
      await page.locator('[data-question-type]').waitFor();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'手機版不得橫向溢出');
      let q=current.db.docs.get(modules.paths.head('synthetic-a')).activeSession;
      const type=q.type,answer=modules.privateAnswer(current.db);
      const outcome=['form-','sheet-','media-'].some(prefix=>q.questions[0].data.mode?.startsWith(prefix));
      if(outcome&&a.activity!==7){
        // 去重後不再重述舊頁 qCommon；本組資料說明仍完整保留於折疊區。
        assert.equal(await page.locator('#stage .quest-note').count(),0);
        const notes=page.locator('#stage .question-data-notes');
        const story=q.questions[0].data.story;
        const expected=(Array.isArray(story)?story.join(''):story).replaceAll('每關答對兩組不同資料才完成；答錯可修正，不扣分。答對後按「下一組」繼續。','').trim();
        assert.equal(await notes.locator('p').textContent(),expected);
        assert.equal(await notes.evaluate(el=>el.open),false);
        assert.doesNotMatch(await notes.textContent(),/每關答對兩組不同資料才完成/);
        assert.doesNotMatch(await page.locator('#stage').innerText(),/抽查|抽看/);
        const requests=current.requests.length,session=structuredClone(q);
        assert.equal(await page.locator('[data-fallback]').count(),0);
        assert.doesNotMatch(await page.locator('#stage').innerText(),/備用素材|未實際操作|本機備用紀錄/);
        if(q.questions[0].data.backup){await page.getByRole('heading',{name:'本組委託附件',exact:true}).waitFor();assert.equal(await page.locator('.quest-attach').evaluate(el=>el.closest('details')),null);}
        assert.deepEqual(current.requests.slice(requests).filter(r=>!['controls','progress'].includes(r.op)),[]);
        assert.deepEqual(current.db.docs.get(modules.paths.head('synthetic-a')).activeSession,session);
        assert.equal([...current.db.docs.keys()].filter(p=>p.includes('/validatedResults/')).length,0);
        assert.equal(await page.evaluate(()=>Object.keys(localStorage).some(k=>k.endsWith(':fallback:v1'))),false);
        // 先完成圖片解碼與內容核對，讓下載連結點擊時的版面穩定。
        if(q.questions[0].data.mode==='media-lossy'){
          await page.locator('[data-material-image]').nth(1).waitFor();
          const counts=await page.locator('[data-material-image]').evaluateAll(async imgs=>{const counts=[];for(const img of imgs){await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);const p=ctx.getImageData(0,80,320,1).data;let n=0,on=false;for(let x=0;x<320;x++){const dark=p[x*4]<205;if(dark&&!on)n++;on=dark;}counts.push(n);}return counts;});
          assert.deepEqual(counts,q.questions[0].data.imageGroup?[8,4]:[6,3]);
        }
        for(const file of q.questions[0].data.assets||[]){
          const link=page.locator(`[data-material="${file[0]}"]`);await link.waitFor();
          // 先聚焦讓瀏覽器完成焦點捲動，再由滑鼠實際啟動下載。
          await link.focus();
          const event=page.waitForEvent('download');await link.click();const download=await event,stream=await download.createReadStream(),chunks=[];for await(const chunk of stream)chunks.push(chunk);
          assert.deepEqual(Buffer.concat(chunks),await readFile(new URL('../115-g9/u2-07/materials/'+file[0],import.meta.url)));
        }
        if(a.activity===8&&round===1){
          await page.evaluate(()=>window.scrollTo(0,document.querySelector('table').getBoundingClientRect().top+scrollY));
          await page.screenshot({path:'/tmp/ybs-pr6b5-sheet-mobile.png'});
        }
      }
      if(a.activity===7){
        assert.match(await page.locator('#activity-title').innerText(),/動漫／遊戲展志工招募$/);
        if(round===0){
          assert.equal(await page.getByRole('region',{name:'職務第一志願比較（人）'}).count(),1);
          assert.equal(await page.locator('[data-fallback="use"]').count(),0);
        }else{
          const requests=current.requests.length,session=structuredClone(q);
          await page.getByRole('heading',{name:'本組委託附件',exact:true}).waitFor();
          assert.equal(await page.locator('[data-fallback]').count(),0);
          assert.equal(await page.locator('.quest-attach').evaluate(el=>el.closest('details')),null);
          assert.deepEqual(current.requests.slice(requests).filter(r=>!['controls','progress'].includes(r.op)),[]);
          assert.deepEqual(current.db.docs.get(modules.paths.head('synthetic-a')).activeSession,session);
          assert.equal([...current.db.docs.keys()].filter(p=>p.includes('/validatedResults/')).length,0);
          assert.equal(await page.evaluate(()=>localStorage.getItem('ybs:u2-05:fallback:v1')),null);
        }
      }
      let wrong=structuredClone(answer);
      if(Array.isArray(wrong))wrong[0]=type.startsWith('binary')?1-wrong[0]:typeof wrong[0]==='number'?(wrong[0]+1)%(q.questions[0].data.options?.length||4):wrong[0]+'X';
      else if(typeof wrong==='number')wrong++;
      else if(typeof wrong==='string')wrong+='X';
      else wrong[Object.keys(wrong)[0]]++;
      // 排序錯答先交換兩張卡；單選保持在合法選項內。
      if(type==='finite-bank-v1'&&['order','chip-journey','tea-performance','memory-performance'].includes(q.questions[0].data.mode)){wrong=[...answer];[wrong[0],wrong[1]]=[wrong[1],wrong[0]];}
      if(type==='finite-bank-v1'&&q.questions[0].data.mode==='cpu-schedule')wrong=q.questions[0].data.tasks.flatMap((t,k)=>Array(t[1]).fill(k));
      if(type==='finite-bank-v1'&&q.questions[0].data.mode==='components'){wrong=structuredClone(answer);wrong[0][0]=(wrong[0][0]+1)%q.questions[0].data.inputs.length;}
      if(type==='finite-bank-v1'&&['select','scene-prompt','tree-split','knn','cluster-quality','elbow','task-manager','rps-counter'].includes(q.questions[0].data.mode))wrong=(answer+1)%q.questions[0].data.options.length;
      if(type==='finite-bank-v1'&&q.questions[0].data.mode==='wifi-router')wrong=(answer+1)%q.questions[0].data.cells.length;
      if(type==='finite-bank-v1'&&q.questions[0].data.mode==='scene-choice')wrong=(answer+1)%q.questions[0].data.scenes.length;
      if(type==='finite-bank-v1'&&q.questions[0].data.mode==='regression')wrong={...answer,line:(answer.line+1)%q.questions[0].data.lines.length};
      if(type==='finite-bank-v1'&&q.questions[0].data.mode==='route')wrong=[q.questions[0].data.from,q.questions[0].data.nodes.find(n=>n[0]!==q.questions[0].data.from&&n[0]!==q.questions[0].data.to)[0]];
      if(type==='finite-bank-v1'&&['multi','wifi-dead'].includes(q.questions[0].data.mode))wrong=[];
      if(type==='finite-bank-v1'&&q.questions[0].data.mode==='media-rle'){wrong=[...answer];wrong[0]=(answer[0][0]==='0'?'1':'0')+answer[0].slice(1);}
      if(outcome&&q.questions[0].data.kinds[0]==='s'){const choices=q.questions[0].data.questions[0].slice(1);wrong=[...answer];wrong[0]=choices.find(v=>v!==answer[0]);}
      if(q.questions[0].data.mode==='photo'){wrong=structuredClone(answer);wrong.answers[1][0]=(wrong.answers[1][0]+1)%6;}
      if(type==='recording-capacity-v1')wrong.q=(answer.q+1)%3;
      await fill(page,type,wrong);await page.getByRole('button',{name:/^(送出|拍下來傳出去)$/}).click();
      await page.getByText('修改答案後再送一次',{exact:true}).waitFor();
      if(a.activity===7)await page.getByText(modules.volunteerCheck(q.questions[0].data,wrong),{exact:true}).waitFor();
      if(a.activity===7){const value=await page.locator('[data-answer-field="0"]').inputValue();assert.equal(value,String(wrong[0]),'錯答後保留欄位');}
      if(q.questions[0].data.mode?.endsWith('-performance')){
        await page.locator('[data-performance-frame]').waitFor();
        await page.getByRole('button',{name:'下一步',exact:true}).click();
        assert.ok(Number(await page.locator('[data-performance-frame]').getAttribute('data-performance-frame'))>=0);
      }
      assert.equal(current.db.docs.get(modules.paths.head('synthetic-a')).activeSession.slot,0);
      await page.reload();await page.locator('#g-isme').waitFor();assert.equal(await page.getByLabel('開始關卡',{exact:true}).count(),0);await page.locator('#g-isme').click();await page.locator('[data-question-type]').waitFor();
      assert.ok(current.requests.some(r=>r.op==='resume'));assert.ok(current.requests.filter(r=>r.op==='start').every(r=>r.body.round===round),'不得先建立其他關卡的 session');
      await fill(page,type,answer);await page.getByRole('button',{name:/^(送出|拍下來傳出去)$/}).click();
      if(!q.questions[0].data.mode?.endsWith('-performance')&&q.questions[0].data.mode!=='photo'){
      await page.getByRole('button',{name:'下一組',exact:true}).waitFor({state:'visible'});
      assert.equal(await page.locator('[data-question-type]').getAttribute('data-slot'),'0');
      await page.getByRole('button',{name:'下一組',exact:true}).click();
      await fill(page,type,modules.privateAnswer(current.db));await page.getByRole('button',{name:/^(送出|拍下來傳出去)$/}).click();
      }
      await page.waitForFunction(count=>app.client.state().snapshot?.records.length===count,round+1);
      if(q.questions[0].data.mode?.endsWith('-performance')){
        assert.equal(current.requests.filter(r=>r.op==='answer').length,3,'錯答一次後，一次送出以同一順序驗兩槽');
        const responses=current.requests.filter(r=>r.op==='answer').slice(-2);assert.deepEqual(responses[0].body.answer,responses[1].body.answer);
        await page.locator('[data-performance-frame]').waitFor();
      }
      if(q.questions[0].data.mode==='photo'){
        assert.equal(current.requests.filter(r=>r.op==='answer').length,3);const responses=current.requests.filter(r=>r.op==='answer').slice(-2);assert.deepEqual(responses[0].body.answer,responses[1].body.answer);
        assert.equal(await page.locator('canvas[data-photo]').count(),2);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
        await page.screenshot({path:`/tmp/ybs-pr6b7-photo-${round}-mobile.png`,fullPage:true});
      }
      const expectedXP=(round+1)*15+(round+1===a.rounds.length?20:0);
      await page.locator('#xp-total').filter({hasText:new RegExp('^'+expectedXP+' XP$')}).first().waitFor({state:'attached'});
      assert.equal([...current.db.docs.keys()].filter(p=>p.includes('/validatedResults/')).length,1);
      assert.deepEqual(errors,[]);
    }catch(error){t.diagnostic(JSON.stringify({errors,requests:current.requests,body:await page.locator('body').innerText()}));throw error;}
    finally{await context.close();}
    });
  }
});

test('照片與排卡兩槽：第一槽後重整可自動續傳，第二槽回應遺失重送不重複採計、換人停止演出',async t=>{
  if(workerSkip){t.skip(workerSkip);return;}
  for(const activity of [1,3])for(const mode of ['resume-first','lost-second'])await t.test(`${activity}:${mode}`,async()=>{
    const photo=activity===3,title=photo?'看清背號':'第 1 單';
    await reset();const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
    await page.clock.setFixedTime(allActivitiesOpenAt);
    page.setDefaultTimeout(6000);await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
    try{
      await page.goto(base+(photo?'/115-g9/u2-01/':'/115-g9/u1-05/'));
      // load 不等待動態匯入的登入外框；初始化另等可見狀態，後續操作維持六秒上限。
      await page.getByRole('button',{name:'登入',exact:true}).waitFor({state:'visible',timeout:30000});
      await page.getByLabel('帳號',{exact:true}).fill('9990001');await page.getByLabel('密碼',{exact:true}).fill('synthetic-password');await page.getByRole('button',{name:'登入',exact:true}).click();await page.locator('#g-isme').click();
      await page.locator('[data-question-type]').waitFor();
      const order=modules.privateAnswer(current.db);
      if(mode==='resume-first'){
        // 先接受第一槽；第二槽確實被攔截且成為待送後，才解除攔截並重整。
        await page.route('**/worker/answer',route=>{const b=route.request().postDataJSON();return b.slot===1?route.abort():route.continue();});
        await page.evaluate(({activity,order})=>app.client.answer(activity,0,order),{activity,order});
        await page.waitForFunction(()=>app.client.state().status==='pending');
        assert.equal([...current.db.docs.keys()].filter(p=>p.includes('/validatedResults/')).length,0,'第二槽尚未接受，不可已有過關紀錄');
      }else{
        current.dropSecond=true;await fill(page,'finite-bank-v1',order);
        // 第一槽送出也會顯示「上傳中」；須等到第二槽的遺失回應，才檢查已寫入的唯一成績。
        const lostResponse=page.waitForResponse(r=>r.url()===base+'/worker/answer'&&r.request().postDataJSON().slot===1&&r.status()===503);
        await page.getByRole('button',{name:/^(送出|拍下來傳出去)$/}).click();await lostResponse;
        await page.waitForFunction(()=>app.client.state().status==='pending');
        await page.getByText('上傳中，請稍候，答案已保留。',{exact:true}).waitFor();
        assert.equal([...current.db.docs.keys()].filter(p=>p.includes('/validatedResults/')).length,1);
        assert.equal(await page.locator('#xp-total').filter({hasText:'15 XP'}).count(),0,'失去成功回應不可先顯示過關');
      }
      await page.unroute('**/worker/answer');await page.reload();await page.locator('#g-isme').waitFor();await page.evaluate(()=>app.advance(61000));await page.locator('#g-isme').click();await page.locator('[data-question-type]').waitFor();
      await page.waitForFunction(()=>app.client.state().snapshot?.records.length===1);
      assert.equal([...current.db.docs.keys()].filter(p=>p.includes('/validatedResults/')).length,1);
      const answers=current.requests.filter(r=>r.op==='answer');for(const a of answers)assert.deepEqual(a.body.answer,order);
      if(mode==='lost-second')assert.equal(new Set(answers.filter(r=>r.body.slot===1).map(r=>r.body.requestId)).size,1);
      if(photo){await page.locator('canvas[data-photo]').first().waitFor();assert.equal(await page.locator('canvas[data-photo]').count(),2);}
      else{await page.locator('[data-performance-frame]').waitFor();await page.getByRole('button',{name:'下一步',exact:true}).click();
      assert.equal(await page.locator('[data-performance-frame]').getAttribute('data-performance-frame'),'1');}
      await page.screenshot({path:photo?'/tmp/ybs-pr6b7-photo-resume-mobile.png':'/tmp/ybs-pr6b6-performance-mobile.png'});
      await page.evaluate(()=>app.client.logout());await page.waitForTimeout(1700);
      assert.equal(await page.locator('[data-performance-frame],canvas[data-photo]').count(),0,'登出後不得由計時器補回受保護演出');
    }finally{await context.close();}
  });
});


test('送出停用回饋：觸控、鍵盤、漏 input、格式與額度失敗恢復', {timeout:30000},async t=>{
  if(!workerSource){t.skip('須指定本機 YBS_WORKER_SOURCE');return;}
  await reset();const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true}),page=await context.newPage();
  t.after(()=>context.close());await page.clock.setFixedTime(allActivitiesOpenAt);page.setDefaultTimeout(6000);
  await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
  await page.goto(base+'/115-g9/u2-05/index.html');
  // load 不等待動態匯入的登入外框；初始化另等可見狀態，後續操作維持六秒上限。
  await page.getByRole('button',{name:'登入',exact:true}).waitFor({state:'visible',timeout:30000});
  await page.getByLabel('帳號',{exact:true}).fill('9990001');
  await page.getByLabel('密碼',{exact:true}).fill('synthetic-password');await page.getByRole('button',{name:'登入',exact:true}).click();
  await page.locator('#g-isme').click();await page.locator('[data-question-type]').waitFor();
  const send=page.locator('#b-send'),control=page.locator('#send-control'),hint=page.locator('#send-hint');
  assert.equal(await send.isDisabled(),true);assert.match(await hint.innerText(),/還有 7 格/);
  await control.tap();assert.match(await hint.innerText(),/還不能送出.*7 格/);
  await control.focus();await page.keyboard.press('Enter');assert.match(await hint.innerText(),/還不能送出/);
  assert.equal(current.requests.filter(r=>r.op==='answer').length,0);
  const answer=modules.privateAnswer(current.db);await fill(page,'finite-bank-v1',answer);
  const input=page.locator('#stage input').first();await input.fill('1人');assert.equal(await send.isDisabled(),true);assert.match(await hint.innerText(),/整數/);
  await input.evaluate(el=>{el.value='　０１　';el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}));});
  assert.equal(await send.isDisabled(),true);assert.match(await hint.innerText(),/整數/);
  await input.evaluate(el=>{el.value='01';el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true}));});
  assert.equal(await send.isDisabled(),false);
  await input.fill('');const index=Number(await input.getAttribute('data-answer-field'));
  await input.evaluate((el,value)=>{el.value=value;},String(answer[index]));
  await page.route('**/worker/answer',route=>route.fulfill({status:503,contentType:'application/json',headers:{'retry-after':'60'},body:JSON.stringify({error:'storage_quota'})}));
  await control.scrollIntoViewIfNeeded();const box=await control.boundingBox();
  await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();
  assert.equal(await input.evaluate(el=>el===document.activeElement),true,'停用送出按下時保留焦點，避免失焦移除紅框提示造成按鈕位移');
  assert.equal(await page.locator('.answer-error').count(),1);
  await page.mouse.up();await page.waitForFunction(()=>document.getElementById('send-hint').textContent.includes('儲存額度不足'));
  assert.equal(await send.isDisabled(),true);assert.equal(await page.locator('#quota-old').isVisible(),true);
  await page.unroute('**/worker/answer');await page.evaluate(async()=>{app.advance(60001);await app.client.retry();});
  await page.locator('#b-next-group').waitFor();assert.match(await hint.innerText(),/下一組/);
  assert.equal(await page.locator('#quota-old').isVisible(),false);
});

// 針對 buildSite 的完整 release；使用原 client × 本機 Worker，不連正式服務。
async function shellportMetrics(page){
 return page.evaluate(()=>{
  const small=[];
  for(const e of document.body.querySelectorAll('*')){
   if(!e.matches('input,textarea,select')&&![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue;
   const style=getComputedStyle(e);if(style.display==='none'||style.visibility==='hidden'||!e.getClientRects().length)continue;
   if(parseFloat(style.fontSize)<17)small.push([e.tagName,e.className?.baseVal??e.className,e.textContent.slice(0,45),style.fontSize]);
  }
  return {small,overflow:document.documentElement.scrollWidth>innerWidth};
 });
}
test('release：30 活動／121 關 360px 字級下限、B 版與同步頁首；帳號鍵盤／外點／登出及指定情境截圖',{timeout:420000},async t=>{
 if(workerSkip){t.skip(workerSkip);return;}
 t.diagnostic('截圖目錄：'+shots);
 for(const a of MANAGED_ACTIVITIES)for(const round of [...new Set([...a.managed,...BATCH8.filter(b=>b.course!=='115-df'&&b.activity===a.activity).flatMap(b=>b.managed)])]){
  await t.test(`${a.activity}:${round}`,async()=>{
   await reset(a.activity,round,{recording:true});const context=await browser.newContext({viewport:{width:360,height:900}}),page=await context.newPage();page.setDefaultTimeout(6000);
   await page.clock.setFixedTime(allActivitiesOpenAt);await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
   try{
    await page.goto(base+'/'+a.file);
    if(OLD_SITE_NOTICES.has(`${a.course||'115-g9'}:${a.activity}`)){await assertNotice(page);assert.equal(current.requests.length,0);return;}
    await page.getByRole('button',{name:'登入',exact:true}).waitFor();
    assert.equal(await page.locator('#activity-title').textContent(),a.title);assert.match(await page.locator('#activity-week').textContent(),/^第 \d+ 週$/);
    assert.equal(await page.locator('#activity-header').isVisible(),true,'未登入共用頁首');
    assert.deepEqual(await shellportMetrics(page),{small:[],overflow:false},'登入前字級與頁寬');
    await page.getByLabel('帳號',{exact:true}).fill('9990001');await page.getByLabel('密碼',{exact:true}).fill('synthetic-password');
    await page.evaluate(({activity,round})=>sessionStorage.setItem(`ybs:fullrev:round:synthetic-ybs-pr5:115-g9:${activity}:fake-uid-a`,String(round)),{activity:a.activity,round});
    await page.getByRole('button',{name:'登入',exact:true}).click();await page.locator('#g-isme').click();await page.locator('[data-question-type]').waitFor();
    const buttons=page.locator('#rounds button');assert.equal(await buttons.count(),a.rounds.length);
    for(let i=0;i<a.rounds.length;i++){
     assert.equal(await buttons.nth(i).textContent(),`第 ${i+1} 關`);assert.match(await buttons.nth(i).getAttribute('aria-label'),new RegExp(`^第 ${i+1} 關：`));assert.ok(await buttons.nth(i).getAttribute('title'));
     // scrollWidth 包含超出 border 的裝飾底座；直接量測文字是否完整落在按鈕內。
     assert.equal(await buttons.nth(i).evaluate(e=>{const range=document.createRange();range.selectNode(e.firstChild);const text=range.getBoundingClientRect(),key=e.getBoundingClientRect(),style=getComputedStyle(e);return text.left>=key.left+parseFloat(style.borderLeftWidth)-.5&&text.right<=key.right-parseFloat(style.borderRightWidth)+.5;}),true,'短標不截字');
    }
    assert.match(await page.locator('#activity-subtitle').textContent(),new RegExp(`^第 ${round+1} 關`));
    assert.deepEqual(await shellportMetrics(page),{small:[],overflow:false});
    assert.deepEqual(await page.locator('#says .tk > span').allTextContents(),ROUND_COPY[a.activity][round],'任務採用 cfg 的兩句文案');
    assert.equal(await page.locator('#task-instructions > p').count(),0,'流程說明已移至頁尾');
    assert.equal(await page.locator('#rounds small').count(),0,'關卡下不重複長篇鎖定說明');
    const keys=await buttons.evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {width:r.width,top:r.top};}));
    assert.ok(keys.every(k=>Math.abs(k.width-keys[0].width)<1&&Math.abs(k.top-keys[0].top)<1),'手機等寬單列 '+JSON.stringify(keys));
    if(round>0){assert.equal(await buttons.first().getAttribute('class'),'passed');assert.equal(await buttons.first().evaluate(e=>getComputedStyle(e,'::after').content),'"✓"');}
    if(a.activity===5&&round===2){
     assert.equal(await page.locator('#rounds .passed').count(),2);
     await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:join(shots,'u2-03-passed-two-360.png')});
    }
    if(round===0){
     const key=buttons.first();await key.scrollIntoViewIfNeeded();const box=await key.boundingBox();await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();
     assert.equal(await key.evaluate(e=>e.classList.contains('is-pressing')),true);await page.waitForTimeout(180);
     const pressed=await key.boundingBox();assert.ok(Math.abs(pressed.y-box.y-box.height*.08)<.2,'按下位移 8%');
     await key.dispatchEvent('pointercancel');assert.equal(await key.evaluate(e=>e.classList.contains('is-pressing')),false);await page.mouse.move(0,0);await page.mouse.up();
     await page.locator('#account-toggle').click();assert.equal(await page.locator('#account').getAttribute('open'),'');await page.keyboard.press('Escape');assert.equal(await page.locator('#account').getAttribute('open'),null);assert.equal(await page.locator('#account-toggle').evaluate(e=>e===document.activeElement),true);
     await page.keyboard.press('Enter');assert.equal(await page.locator('#account').getAttribute('open'),'');await page.locator('#task-instructions').click();assert.equal(await page.locator('#account').getAttribute('open'),null);
     if(['u0-01','u1-05','u2-03','u2-06','u5-10'].includes(a.file.split('/')[1]))for(const width of [360,560,1280]){
      await page.setViewportSize({width,height:900});
      if(width>520)assert.match(await page.locator('#xp-header').innerText(),/Lv 1 位元見習生\s*·\s*0 XP/);
      assert.equal(await page.locator('#activity-header').evaluate(e=>{const a=e.querySelector('.header-back').getBoundingClientRect(),b=e.querySelector('.header-account').getBoundingClientRect();return a.right<=b.left&&b.right<=innerWidth;}),true,'頁首無重疊');
      assert.deepEqual(await shellportMetrics(page),{small:[],overflow:false});await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:join(shots,`${a.file.split('/')[1]}-${width}.png`),fullPage:false});
     }
     await page.locator('#account-toggle').click();await page.locator('#b-logout').click();await page.getByRole('button',{name:'登入',exact:true}).waitFor();assert.equal(await page.locator('#main').isVisible(),false);assert.equal(await page.locator('#activity-header').isVisible(),true);assert.equal(await page.locator('#account-name').textContent(),'尚未登入');assert.equal(await page.locator('#b-swap').isVisible(),false);
    }
   }finally{await context.close();}
  });
 }
});
test('release：公開入口、成長與 DF 相容頁的 17px 與 360px 無水平捲動',async t=>{
 if(workerSkip){t.skip(workerSkip);return;}
 t.diagnostic('截圖目錄：'+shots);
 for(const path of ['index.html','115-g9/index.html','map/index.html','about/index.html','404.html','115-g9/me/index.html','115-g9/teacher/index.html','115-df/index.html','115-df/a/index.html']){
  const context=await browser.newContext({viewport:{width:360,height:900}}),page=await context.newPage();await page.clock.setFixedTime(allActivitiesOpenAt);await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
  try{await page.goto(base+'/'+path);await page.waitForTimeout(150);assert.deepEqual(await shellportMetrics(page),{small:[],overflow:false},path);
   if(path==='115-g9/teacher/index.html'){
    await page.getByRole('button',{name:'教師 Google 登入',exact:true}).waitFor();
    await page.screenshot({path:join(shots,'teacher-logged-out-360.png')});
   }
  }finally{await context.close();}
 }
});

async function assertNotice(page){
 assert.equal(await page.locator('#notice-title').textContent(),'這週的 u2-06 請到舊站完成');
 assert.equal(await page.getByRole('link',{name:'前往舊站 u2-06'}).getAttribute('href'),'/ybs-old/115-g9/u2-06/');
 assert.equal(await page.locator('script,input,button,#stage,[data-question-type]').count(),0);
 assert.deepEqual(await shellportMetrics(page),{small:[],overflow:false});
}
test('u2-06 靜態告示：未登入、既有登入與本機草稿都不載入作答流程',{timeout:30000},async t=>{
 if(workerSkip){t.skip(workerSkip);return;}
 for(const state of ['anonymous','signed-in','draft'])for(const width of [360,1280])await t.test(`${state} ${width}px`,async()=>{
  await reset(8);const context=await browser.newContext({viewport:{width,height:900}}),page=await context.newPage(),requests=[],errors=[];
  page.on('request',r=>requests.push(new URL(r.url()).pathname));page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
  await page.addInitScript(state=>{
   if(state==='anonymous')return;
   sessionStorage.setItem('ybs:fullrev:synthetic-ybs-pr5:115-g9',JSON.stringify({uid:'fake-uid-a'}));
   sessionStorage.setItem('ybs:fullrev:round:synthetic-ybs-pr5:115-g9:8:fake-uid-a','2');
   if(state==='draft')localStorage.setItem('ybs:fullrev:work:synthetic-ybs-pr5:115-g9:8:2:fake-uid-a',JSON.stringify({v:1,savedAt:Date.now(),d:{uid:'fake-uid-a',project:'synthetic-ybs-pr5',course:'115-g9',activity:8,round:2,sid:'synthetic-session',expiresAt:new Date(Date.now()+600000).toISOString(),input:{savedAt:Date.now(),value:{text:'合成草稿'}}}}));
  },state);
  try{
   await page.goto(base+'/115-g9/u2-06/');await page.evaluate(()=>document.fonts.ready);await assertNotice(page);
   await page.reload();await assertNotice(page);
   assert.deepEqual(errors,[]);assert.equal(current.requests.length,0);
   assert.deepEqual(requests.filter(p=>/\/(?:start|resume|answer)(?:\/|$)|\/ticket\//.test(p)),[]);
   assert.deepEqual(requests.filter(p=>/\.(?:m?js)(?:$|\?)/.test(p)),[],'靜態告示不得啟動登入或 renderer');
   if(state==='anonymous')await page.screenshot({path:join(shots,`u2-06-notice-${width}.png`),fullPage:true});
  }finally{await context.close();}
 });
});
