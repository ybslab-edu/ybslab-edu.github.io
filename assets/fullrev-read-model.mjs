// Only authenticated Worker projections; no direct list or private-control reads.
import {fail} from './fullrev-progress.mjs?v=a0159e250da153dbb0d270698e4fa387504d36cb7872e779d589f644fc87c733';
function retryWait(ms,signal){
 return new Promise(resolve=>{
  const done=()=>{clearTimeout(timer);signal.removeEventListener('abort',done);resolve();},timer=setTimeout(done,ms);
  signal.addEventListener('abort',done,{once:true});if(signal.aborted)done();
 });
}
export function createReadModel({session,project,course,workerOrigin,fetcher=globalThis.fetch,
 now=Date.now,wait=retryWait,requestTimeoutMs=20000}){
 const origin=new URL(workerOrigin);
 if(origin.protocol!=='https:'||!origin.hostname.endsWith('.workers.dev')||origin.origin!==workerOrigin)throw fail('configuration-pending');
 const listeners=new Set(),waiting=new Map(),controllers=new Set(),cooldowns=new Map();let generation=0,quotaUntil=0;
 const notify=()=>{const value=[...waiting.values()].sort((a,b)=>a.retryAt-b.retryAt)[0]||null;for(const f of listeners)f(value);};
 async function call(operation,body,signal){
  const g=generation;
  if(signal?.aborted)throw fail('identity-changed');
  if(now()<quotaUntil)throw fail('storage-quota');
  const {app,auth}=await session(),user=auth.currentUser;
  if(app.options.projectId!==project||!user)throw fail('login-required');
  // 伺服器要求的長冷卻（超過自動等待上限）保留到期限；期間不送出，交回介面顯示需稍候。
  const coolKey=JSON.stringify([user.uid,operation,body.classKey??null]),coolUntil=cooldowns.get(coolKey)||0;
  if(now()<coolUntil)throw Object.assign(fail('retry-later'),{retryAt:coolUntil});
  cooldowns.delete(coolKey);
  const key=Symbol(),payload=JSON.stringify(body);let waited=0;
  const controller=new AbortController();controllers.add(controller);
  const abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});
  let rejectAbort;
  const aborted=new Promise((_,reject)=>{rejectAbort=reject;});
  const stop=()=>rejectAbort(fail('identity-changed'));controller.signal.addEventListener('abort',stop,{once:true});
  const active=()=>{if(g!==generation||signal?.aborted||controller.signal.aborted||auth.currentUser!==user)throw fail('identity-changed');};
  try{for(let attempt=0;attempt<4;attempt++){
   active();let response,data,timeout,unreadable=false;
   // 逐次期限涵蓋取權杖、fetch 與讀本文；逾時即中止，遲到的權杖或回應由 active() 擋下。
   const deadline=new Promise((_,reject)=>{timeout=setTimeout(()=>{reject(fail('read-model-pending'));controller.abort();},requestTimeoutMs);});
   try{const token=await Promise.race([user.getIdToken(),deadline,aborted]);active();
    response=await Promise.race([
    fetcher(new URL(operation,origin),{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
     headers:{'content-type':'application/json',authorization:'Bearer '+token},body:payload,signal:controller.signal}),
    deadline,aborted
   ]);active();data=await Promise.race([response.json().catch(()=>{unreadable=true;return null;}),deadline,aborted]);}
   catch(error){if(error.code==='read-model-pending')throw error;active();throw fail('read-model-pending');}
   finally{clearTimeout(timeout);}
   active();
   if(!response.ok&&data?.error==='control_changed')throw fail('control-changed');
   if(!response.ok&&response.status===400&&data?.error==='invalid_body'
     &&(body.batch===true||body.person===true||body.authorization===true))throw fail('read-option-unsupported');
   if(!response.ok&&(['summary_not_ready','person_unconfirmed'].includes(data?.error)||body.batch===true&&data?.error==='controls_unconfirmed'))throw fail(data.error.replaceAll('_','-'));
   if(!response.ok&&data?.error==='owner_required')throw fail('owner-required');
   // 額度不足與短暫流量限制不同；立即說明原因，交由老師決定替代入口。
   if(!response.ok&&(data?.error==='storage_quota'||response.status===429&&!['rate_limited','storage_busy'].includes(data?.error))){quotaUntil=now()+300000;throw fail('storage-quota');}
   if(!response.ok&&operation==='progress'&&body.controlVersions===null&&response.status===400&&data?.error==='invalid_body')throw fail('progress-unsupported');
   if(!response.ok&&operation==='controls'&&response.status===404&&data?.error==='class_not_found')throw fail('class-not-found');
   if(!response.ok&&['summary_unconfirmed','summary_capacity'].includes(data?.error))throw fail(data.error.replaceAll('_','-'));
   if(unreadable)throw fail('read-model-pending');
   if([429,503].includes(response.status)){
    const header=response.headers.get('retry-after'),seconds=header?.trim()?Number(header):NaN;
    const delay=Number.isFinite(seconds)?Math.max(0,seconds*1000):Date.parse(header||'')-now();
    const ms=Number.isFinite(delay)?Math.max(0,delay):1000*2**attempt;
    // 最多重試三次、總等待三分鐘；較長窗口交回手動讀取，不提早打擾服務。
    if(attempt<3&&waited+ms<=180000){
     waited+=ms;waiting.set(key,{operation,classKey:body.classKey,attempt:attempt+1,retryAt:now()+ms});notify();
     await Promise.race([wait(ms,controller.signal),aborted]);active();waiting.delete(key);notify();continue;
    }
    // 超過自動等待上限的長冷卻（含最後一次回應帶的超過三分鐘者）保留期限，期限前手動重讀不送出；自動重試用盡的短冷卻維持可立即手動重讀。
    if((attempt<3||delay>180000)&&Number.isFinite(delay)&&delay>0)cooldowns.set(coolKey,now()+delay);
   }
   if(!response.ok)throw fail(data?.error==='not_open'?'not-open':data?.error==='control_changed'?'control-changed':response.status===429?'retry-later':'read-model-pending');
   return data;
  }}finally{controllers.delete(controller);signal?.removeEventListener('abort',abort);controller.signal.removeEventListener('abort',stop);if(waiting.delete(key))notify();}
 }
 const scope=b=>{if(b.course!==course)throw fail('invalid-course');return {course,classKey:b.classKey};};
 return Object.freeze({
  subscribeRetry(f){listeners.add(f);return()=>listeners.delete(f);},
  cancel(){generation++;for(const c of controllers)c.abort();controllers.clear();waiting.clear();notify();},
  context:(b,o)=>call('context',{...scope(b),activity:b.activity,round:b.round},o?.signal??b.signal),
  controls:b=>call('controls',{...scope(b),...(b.authorization===true?{authorization:true}:{})},b.signal),
  page:b=>call('progress',{...scope(b),controlVersions:b.controlVersions,cursor:b.cursor??null,...(b.activity===undefined?{}:{activity:b.activity}),
   ...(b.person===true?{person:true}:{}),...(b.batch===true?{batch:true,...(b.subject===undefined?{}:{subject:b.subject}),...(b.limit===undefined?{}:{limit:b.limit})}:{}),
   ...(b.progressVersion===2?{progressVersion:2,since:b.since??null,legacyVersion:b.legacyVersion??null}:{})},b.signal),
  history:b=>call('history',{...scope(b),subject:b.subject,kind:b.kind,after:b.after??null},b.signal),
 });
}
