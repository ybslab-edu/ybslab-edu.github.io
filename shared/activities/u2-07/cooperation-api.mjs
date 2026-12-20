import {VERSION_KEYS} from './submission.mjs?v=7f5e5b1df6fc7ac525aa53ab7a1b9059fc291b97220143628521662f771ec930';
export const LESSONS=Object.freeze({922:'u207v3-922-20261207-p5',999:'u207v3-999-20261206-p1',917:'u207v3-917-20261207-p1'});
const fail=code=>{throw Object.assign(Error(code),{code});};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
export function shortText(value,max){
 if(typeof value!=='string'||!value.trim()||[...value].length>max||/[<>\u0000-\u001f\u007f]|(?:(?:https?|mailto|data|javascript):|www\.|[a-z][a-z0-9+.-]*:\/\/)|\b[a-z0-9-]+\.(?:com|org|net|io|edu|tw)(?:\b|\/)/i.test(value))fail('invalid_text');
 return value.trim();
}
export function validateArtifact(a,m){
 if(!exact(a,['result','claimCode','evidenceRefs','reasonText','alternativeCode'])||!m||!exact(a.result,Object.keys(m.resultOptions)))fail('invalid_artifact');
 for(const [key,options] of Object.entries(m.resultOptions))if(Array.isArray(options)?!options.includes(a.result[key]):
  !Number.isInteger(a.result[key])||a.result[key]<options.min||a.result[key]>options.max)fail('invalid_result');
 if(!m.claimCodes.includes(a.claimCode)||!m.alternativeCodes.includes(a.alternativeCode)||!Array.isArray(a.evidenceRefs)||
 !a.evidenceRefs.length||a.evidenceRefs.length>2||new Set(a.evidenceRefs).size!==a.evidenceRefs.length||a.evidenceRefs.some(v=>!m.evidenceRefs.includes(v)))fail('invalid_evidence');
 shortText(a.reasonText,80);return structuredClone(a);
}
export function validateNote(n,refs){
 if(!exact(n,['question','takeaway','verdict','evidenceRef','checkReason'])||!['agree','revise','unsure'].includes(n.verdict)||!refs.includes(n.evidenceRef))fail('invalid_note');
 shortText(n.question,120);shortText(n.takeaway,80);shortText(n.checkReason,40);return structuredClone(n);
}
export function validateReview(r,refs){
 if(!exact(r,['targetArtifactHash','kind','evidenceRef','text'])||!/^[a-f0-9]{64}$/.test(r.targetArtifactHash||'')||
 !['evidence','question','suggestion'].includes(r.kind)||!refs.includes(r.evidenceRef))fail('invalid_review');
 shortText(r.text,80);return structuredClone(r);
}
// One deadline includes queued work, session/claims inside getToken, transport and body.
// Racing the operation also bounds dependencies that ignore AbortSignal.
function boundedRequest({timeoutMs,signal:callerSignal,getIdentity,identity},run){
 const controller=new AbortController(),signal=callerSignal?AbortSignal.any([callerSignal,controller.signal]):controller.signal;
 const timer=setTimeout(()=>controller.abort(new DOMException('cooperation_timeout','TimeoutError')),timeoutMs);
 const check=()=>{signal.throwIfAborted();if(JSON.stringify(getIdentity())!==identity)fail('login_required');};
 return new Promise((resolve,reject)=>{
  const finish=(settle,value)=>{clearTimeout(timer);signal.removeEventListener('abort',abort);settle(value);};
  const abort=()=>finish(reject,signal.reason);
  signal.addEventListener('abort',abort,{once:true});
  try{check();Promise.resolve(run({signal,check})).then(value=>{
   try{check();finish(resolve,value);}catch(error){finish(reject,error);}
  },error=>finish(reject,error));}catch(error){finish(reject,error);}
 });
}
export function createCooperationApi({workerOrigin,getToken,getIdentity=()=>null,fetcher=globalThis.fetch,timeoutMs=20000}){
 const u=new URL(workerOrigin);
 if(u.origin!==workerOrigin||u.protocol!=='https:'||u.username||u.password||typeof getToken!=='function')fail('invalid_cooperation_api');
 async function request(lessonId,route,body,{signal}={}){
  if(!Object.values(LESSONS).includes(lessonId))fail('invalid_lesson');
  const identity=JSON.stringify(getIdentity());
  return boundedRequest({timeoutMs,signal,getIdentity,identity},async({signal,check})=>{
   const token=await getToken();check();if(!token)fail('login_required');
   const r=await fetcher(`${workerOrigin}/u207/lessons/${lessonId}/${route}`,{method:body===undefined?'GET':'POST',
    credentials:'omit',cache:'no-store',redirect:'error',signal,
    headers:{Authorization:`Bearer ${token}`,...(body===undefined?{}:{'Content-Type':'application/json'})},
    ...(body===undefined?{}:{body:JSON.stringify(body)})});check();
   let value;try{value=await r.json();}catch{check();throw Object.assign(Error('invalid_response'),{status:r.status,code:'temporarily_unavailable'});}check();
   if(!r.ok)throw Object.assign(Error('cooperation_request_failed'),{status:r.status,code:r.status===401?'login_required':value.error});
   return value;
  });
 }
 return Object.freeze({context:(id,o)=>request(id,'context',undefined,o),board:(id,o)=>request(id,'board',undefined,o),
  note:(id,o)=>request(id,'e-note',undefined,o),publish:(id,b,o)=>request(id,'artifact',b,o),
  review:(id,b,o)=>request(id,'review',b,o),saveNote:(id,b,o)=>request(id,'e-note',b,o)});
}
export function cooperationMessage(error){
 const code=error?.code;
 if(code==='login_required'||error?.status===401)return '請重新登入，再回來繼續。';
 if(['not_assigned','not_rostered','class_hint_required'].includes(code))return '目前無法確認你的課程身分。請確認登入的是你的課程帳號；仍無法進入時，請老師協助確認班級與帳號設定。';
 if(code==='school_identity_required')return '目前無法確認你的學校帳號，請老師協助確認。';
 if(code==='publisher_required')return '請把你的依據告訴交付員，由交付員送出。';
 if(['phase_denied','lesson_not_open','not_open'].includes(code))return '現在不在可操作的時間內。請老師確認是否已開放或已結束。';
 if(['assignment_changed','content_changed'].includes(code))return '目前題目版本已變更。請先保留你的文字，再按「更新小組狀態」；仍無法載入時請老師協助。';
 if(['already_published','already_reviewed','already_submitted'].includes(code))return '已經送出過，保留原來的內容。';
 if(code==='target_changed')return '回饋對象作品已更新，請按「更新成果」後重新預覽。';
 if(code==='invalid_result')return '請選完每個處理結果；數值須是欄位範圍內的整數。';
 if(code==='invalid_evidence')return '請選擇本題 1～2 處不同的依據位置，並選完主張及另一種做法。';
 if(code==='invalid_text')return '文字欄位不能留白或超過字數；請移除網址、換行或 <、>。';
 if(code==='invalid_note')return '請填完短記的問題、引導重點、查核判斷、依據與自己的結論。';
 if(code==='invalid_review')return '請選擇回饋類型及對象作品的依據，並填寫回饋文字。';
 if(error?.status===400||error?.status===413||code?.startsWith('invalid_'))return '內容未能送出。請確認選項都已選好，理由沒有超過 160 字，也沒有網址、換行或 <、>。';
 return '目前連線未完成。請先保留你輸入的文字，再按原本的送出按鈕重試。';
}
export function envelope(context,kind,value,requestId=crypto.randomUUID()){
 if(VERSION_KEYS.some(k=>context?.[k]==null)||!/^[\w-]{16,64}$/.test(requestId)||!['artifact','review','note'].includes(kind))fail('invalid_envelope');
 return {...Object.fromEntries(VERSION_KEYS.map(k=>[k,context[k]])),requestId,[kind]:structuredClone(value)};
}

// v4 keeps its writes separate from v3 lesson/round contracts.
export function createV4Api({workerOrigin,getToken,getIdentity=()=>null,fetcher=globalThis.fetch,timeoutMs=20000}){
 const origin=new URL(workerOrigin);
 if(origin.origin!==workerOrigin||origin.protocol!=='https:'||origin.username||origin.password)fail('invalid_cooperation_api');
 const reads=new Map();let mutations=Promise.resolve();
 async function request(id,action,body,teacher,{signal,check}){
  if(!Object.values(LESSONS).includes(id))fail('invalid_lesson');
  check();const token=await getToken();check();
  if(!token)fail('login_required');
  const response=await fetcher(`${workerOrigin}/u207/v4/${teacher?'teacher/':''}lessons/${id}${teacher?'':'/'+action}`,{
   method:body===undefined?'GET':'POST',credentials:'omit',cache:'no-store',redirect:'error',signal,
   headers:{Authorization:`Bearer ${token}`,...(body===undefined?{}:{'Content-Type':'application/json'})},
   ...(body===undefined?{}:{body:JSON.stringify(body)})});
  check();const value=await response.json();check();
  if(!response.ok)throw Object.assign(Error('v4_request_failed'),{status:response.status,code:value.error});
  return value;
 }
 return function call(id,action='context',body,teacher=false,{signal}={}){
  const identity=JSON.stringify(getIdentity()),key=JSON.stringify([identity,id,action,teacher]);
  const previous=mutations,start=()=>boundedRequest({timeoutMs,signal,getIdentity,identity},async scope=>{
   await previous;scope.check();return request(id,action,body,teacher,scope);
  });
  if(body!==undefined){
   // 每次寫入保留 payload 與操作順序，不合併 join／personal／artifact／teacher-set。
   reads.clear();const work=start();
   // 排隊中的操作先取消或逾時，仍等前一筆結束，避免後續寫入插隊。
   mutations=work.catch(()=>previous);return work;
  }
  if(reads.has(key))return reads.get(key);
  const work=start();reads.set(key,work);
  const clear=()=>{if(reads.get(key)===work)reads.delete(key);};work.then(clear,clear);return work;
 };
}
