import {createWorkStore,questionStamp,WORK_TTL,workExpiresAt} from './fullrev-work-store.mjs?v=5045aaba5b6927169b875fa925ee66bfa038ec7a92202ae236e25edeb729250f';
import {createAccountSession,createTeacherSession} from './fullrev-account-session.mjs?v=5045aaba5b6927169b875fa925ee66bfa038ec7a92202ae236e25edeb729250f';
import {mountTicketNotice,TICKET_WARNING_MS} from './fullrev-ticket-notice.mjs?v=5045aaba5b6927169b875fa925ee66bfa038ec7a92202ae236e25edeb729250f';
import {guestScope,isGuestContext,guestFields,guestCompletion,readGuestContext} from './fullrev-guest.mjs?v=5045aaba5b6927169b875fa925ee66bfa038ec7a92202ae236e25edeb729250f';
import {fail,id,int,time,versions,sameVersions,effectiveRecords,studentProgress,progressFailure,validBatchPeople} from './fullrev-progress.mjs?v=5045aaba5b6927169b875fa925ee66bfa038ec7a92202ae236e25edeb729250f';
import {createProgressCache} from './fullrev-progress-cache.mjs?v=5045aaba5b6927169b875fa925ee66bfa038ec7a92202ae236e25edeb729250f';
import {validItemHealth} from './fullrev-item-health.mjs?v=5045aaba5b6927169b875fa925ee66bfa038ec7a92202ae236e25edeb729250f';
import {firebaseIntegrity} from './firebase-sdk-integrity.mjs?v=5045aaba5b6927169b875fa925ee66bfa038ec7a92202ae236e25edeb729250f';

const scopeKey = (activity,round) => activity+':'+round;
const epochKeys = ['configVersion','bindingVersion','unitEpoch','roundEpoch','classUnitEpoch'];
const ticketErrors=new Set(['ticket_expired','ticket_invalid','ticket_not_owned','ticket_out_of_order','ticket_attempt_limit',
  'ticket_stale','ticket_replayed','tickets_disabled','ticket_secret_required','ticket_scope_not_supported']);
const ticketValid=v=>v?.ticketVersion===1&&typeof v.ticket==='string'&&v.ticket.startsWith('ybs-answer-v1.')&&v.ticket.length<=60000;
const previewKeys=['previewTicketVersion','previewTicket','previewExpiresAt'];
const hasPreview=v=>previewKeys.some(k=>Object.hasOwn(v,k));
const previewValid=v=>v.previewTicketVersion===1&&typeof v.previewTicket==='string'
  &&v.previewTicket.startsWith('ybs-guest-preview-v1.')&&v.previewTicket.length<=60000
  &&typeof v.previewExpiresAt==='string'&&Number.isFinite(Date.parse(v.previewExpiresAt))&&Date.parse(v.previewExpiresAt)<=workExpiresAt(v);
const validContext = c => isGuestContext(c) || c && id(c.subject) && /^[\w-]{1,40}$/.test(c.classKey)
  && versions(c.controlVersions) && epochKeys.every((k,i) => int(c[k],i<2?1:0));
const clone = value => JSON.parse(JSON.stringify(value));
const inProgress = d => d && !d.blocked && (d.pending || /^[\w-]{22}$/.test(d.sid)
  && int(d.nextSeq,1) && [0,1].includes(d.slot));
export function checkConfig(config) {
  const project = config?.firebase?.projectId;
  if (config?.enabled !== true || typeof project !== 'string' || !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project)
      || /class-score|classscore|pilot|^demo-|replace/i.test(project) || !config.firebase.apiKey) throw fail('configuration-pending');
  let origin;
  try { origin = new URL(config.workerOrigin); } catch { throw fail('configuration-pending'); }
  if (origin.protocol !== 'https:' || !origin.hostname.endsWith('.workers.dev') || origin.origin !== config.workerOrigin
      || origin.username || origin.password) throw fail('configuration-pending');
  return project;
}

// readModel 為 PR4 受控服務的 adapter；沒有 adapter 不猜版本、不直接 list／讀 gate。
export function createClient({config,session,readModel,course='115-g9',fetcher=globalThis.fetch,storage=globalThis.sessionStorage,
  shared=globalThis.localStorage,events=globalThis.window,now=Date.now,random=Math.random,
  requestId=()=>crypto.randomUUID(),schedule=setTimeout,cancel=clearTimeout,requestTimeoutMs=20000,
  deadlineSchedule=setTimeout,deadlineCancel=clearTimeout}) {
  const project = checkConfig(config);
  const teacherSession=createTeacherSession({storage:shared,project});
  let trialSuspended=false;
  if(course!=='115-g9')throw fail('invalid-course');
  const storageKey = 'ybs:fullrev:'+project+':'+course, signalKey = storageKey+':identity';
  const workStore=createWorkStore({shared,project,course,now});
  const progressWork=new Map(),aborters=new Set();
  let progressCache=createProgressCache({storage:shared,project,course});
  let progressActivities=null,binding=null,summaryIssue=null,legacyControlsFirst=false,legacyProgressBody=false,historyController=null;
  let batchSupported=true,personSupported=true;
  function acceptAuthorization(value,m){
    active(m);
    const a=value.authorization;
    if(a!==undefined){
      if(a?.uid!==m.uid||profile.provider!==undefined&&a.provider!==profile.provider||typeof a.owner!=='boolean')throw fail('subject-mismatch');
    }
  }
  const abortRequests=(keep=null)=>{readModel?.cancel?.();for(const c of aborters)if(c!==keep){c.abort();aborters.delete(c);}progressWork.clear();};
  function confirmBinding(m,classKey,subject,keep){
    const changed=binding&&(binding.classKey!==classKey||binding.subject&&subject&&binding.subject!==subject);
    if(changed){
      resetRecovery();
      restartRequired=null;abortRequests(keep);progressCache.purge();generation++;m.generation=generation;
      cancel(timer);timer=null;drafts={};view=null;snapshot=null;lastProgress=null;progressActivities=null;running.clear();gradingWork=Promise.resolve();save();
    }
    binding={classKey,subject:subject??(binding?.classKey===classKey?binding.subject:null)};
    if(changed)emit('binding-changed');
  }
  let profile=null, generation=0, startVersion=0, firebaseSession, sessionOpening, drafts={}, readVersion=0, signal='', timer;
  let status='signed-out', snapshot=null, lastProgress=null, view=null, readingRetry=null, guestXP=[], guestIdentity=null;
  let ticketTimer=null,expiredTicket=null,restartRequired=null;
  // 恢復只占用原本的一次重送／刷新；不另排探測、輪詢或延長草稿期限。
  let recovery=null,recoveryWork=null,recoveryAt=-Infinity,recoveryKey='',recoveryRevision=0,recoverySucceeded=false;
  const restoredRecovery=new Set();
  function resetRecovery(){recoveryRevision++;recovery=null;recoveryWork=null;recoveryAt=-Infinity;recoveryKey='';recoverySucceeded=false;restoredRecovery.clear();}
  const timingOf=(d,state)=>({state,activity:d.activity,round:d.round,expiresAt:d.expiresAt});
  function ticketTiming(){const d=Object.values(drafts).find(d=>d.ticketMode&&Number.isFinite(workExpiresAt(d)));
    return d?timingOf(d,workExpiresAt(d)-now()>TICKET_WARNING_MS?'active':'warning'):expiredTicket;}
  function checkTicketDeadline(notify=true){
    if(trialSuspended)return;
    deadlineCancel(ticketTimer);ticketTimer=null;if(!profile)return;
    if(savedSignal()!==signal||firebaseSession?.auth.currentUser?.uid!==profile.uid){signal=savedSignal();clear();return;}
    let expired=false,next=Infinity;
    for(const [key,d] of Object.entries(drafts))if(d.ticketMode&&Number.isFinite(workExpiresAt(d))){
      const left=workExpiresAt(d)-now();
      if(left<=0){expiredTicket=timingOf(d,'expired');delete drafts[key];expired=true;}
      else next=Math.min(next,left>TICKET_WARNING_MS?left-TICKET_WARNING_MS:left);
    }
    if(expired){cancel(timer);timer=null;view=null;save();emit('restart-required');abortRequests();}
    else if(notify&&Number.isFinite(next))emit(status);
    if(Number.isFinite(next)){ticketTimer=deadlineSchedule(()=>checkTicketDeadline(),Math.min(next,WORK_TTL));ticketTimer?.unref?.();}
  }
  let gradingWork=Promise.resolve();
  const listeners = new Set(), running = new Map();
  // 只保留可公開的錯誤種類，不保存伺服器錯誤內容。
  const uploadIssue=()=>Object.values(drafts).find(d=>d.pending&&!d.blocked)?.issue||null;
  const pendingOp=()=>Object.values(drafts).find(d=>d.pending&&!d.blocked)?.pending.op||null;
  const isAnswer=d=>d?.pending?.op==='answer'&&!d.blocked;
  const startRetry=()=>{
    const d=Object.values(drafts).find(d=>d.pending?.op==='start'&&d.startRateLimited&&!d.blocked);
    return d?{activity:d.activity,round:d.round,retryAt:d.retryAt,automatic:!d.startRetryUsed}:null;
  };
  const emit = next => { if(trialSuspended)return;status=profile&&(expiredTicket||restartRequired)&&!['stale','binding-changed','context-changed','not-open'].includes(next)?'restart-required':next; for (const f of listeners) f({profile:profile&&{...profile},guestIdentity:guestIdentity&&{...guestIdentity},status,
    pending:Object.values(drafts).some(d=>d.pending&&!d.blocked),pendingOp:pendingOp(),recovery,uploadIssue:uploadIssue(),startRetry:startRetry(),snapshot,view,readingRetry,restartRequired:restartRequired&&{...restartRequired},ticketTiming:ticketTiming()}); };
  readModel?.subscribeRetry?.(value=>{readingRetry=profile?value:null;emit(status);});
  const savedSignal = () => {try{return shared?.getItem(signalKey)||'';}catch{return signal;}};
  signal=savedSignal();
  let savedWork;
  let expiredWork={};
  function save(fresh=false) {if(trialSuspended)return true;
    if(savedWork===undefined){try{savedWork=JSON.parse(storage?.getItem(storageKey)||'null');}catch{}savedWork??={};}
    const previous=savedWork.uid===profile?.uid?savedWork.drafts||{}:{};
    const expiredBefore=savedWork.uid===profile?.uid?expiredWork:{};
    expiredWork=expiredBefore;
    savedWork={uid:profile?.uid,signal,drafts:clone(previous),
      guest:profile?.guest,...(profile?.provider==='anonymous'?{guestXP}:{})};
    // 每個關卡只在共享儲存成功後推進比較基準；失敗的輸入仍留在記憶體供下次重試。
    const accepted=workStore.write(profile?.uid,drafts,previous,(scope,d)=>{
      if(d)savedWork.drafts[scope]=clone(d);else delete savedWork.drafts[scope];
    },{expiredBefore,fresh,onExpired:(scope,old)=>{
      if(old)expiredWork[scope]=clone(old);else delete expiredWork[scope];
    }});
    // TTL 淘汰基準僅留本分頁記憶體；重新載入不帶回已淘汰草稿。
    const persisted={...savedWork,drafts:Object.fromEntries(Object.entries(savedWork.drafts).filter(([scope])=>!expiredWork[scope]))};
    try{storage?.setItem(storageKey,JSON.stringify(persisted));}catch{emit('storage-pending');}
    return accepted;}
  function purgeUID(uid){if(uid){workStore.purge(uid);
    try{
      const keys=Array.from({length:storage?.length||0},(_,i)=>storage.key(i)),roundPrefix='ybs:fullrev:round:'+project+':';
      for(const k of keys){
        if(k?.startsWith(roundPrefix)){
          // 外框值可能是關卡數字或過期摘要；以 key 的完整 UID 清理所有活動。
          const scope=k.slice(roundPrefix.length).match(/^(115-g9):([1-9]\d*):(.+)$/);
          if(scope&&(scope[3]===uid||scope[3]===uid+':guest-completed'))storage.removeItem(k);
        }else if(k?.startsWith('ybs:fullrev:'+project+':')){
          try{if(JSON.parse(storage.getItem(k))?.uid===uid)storage.removeItem(k);}catch{}
        }
      }
    }catch{}
    }}
  function storedUID(){try{const uid=JSON.parse(storage?.getItem(storageKey)||'null')?.uid;return typeof uid==='string'?uid:undefined;}catch{}}
  // 尚未還原身分的舊分頁也只清自己的 session 快照；明傳 null 仍保留其他分頁的目前身分。
  function clear(uid=profile?.uid||storedUID(),{preserveShared=false}={}) {if(trialSuspended)return;abortRequests();deadlineCancel(ticketTimer);ticketTimer=null;expiredTicket=null;restartRequired=null;
    resetRecovery();
    if(preserveShared)progressCache=createProgressCache({storage:shared,project,course});else progressCache.purge();
    progressActivities=null;binding=null;summaryIssue=null;purgeUID(uid);
    cancel(timer);timer=null;generation++;readVersion++;running.clear();gradingWork=Promise.resolve();drafts={};guestXP=[];guestIdentity=null;snapshot=null;lastProgress=null;view=null;readingRetry=null;profile=null;
    savedWork={};expiredWork={};try{storage?.removeItem(storageKey);}catch{} emit('signed-out');}
  function broadcast() {if(trialSuspended)return;signal=requestId();try{shared?.setItem(signalKey,signal);}catch{}}
  function active(mark) {
    if(trialSuspended)throw fail('identity-changed');
    if (savedSignal()!==signal) {signal=savedSignal();loginSeq++;clear();}
    if (!profile || mark.generation!==generation || mark.uid!==profile.uid
        || mark.startVersion!==undefined&&mark.startVersion!==startVersion
        || firebaseSession?.auth.currentUser?.uid!==mark.uid) throw fail('identity-changed');
  }
  const mark = () => {if(!profile)throw fail('login-required');const m={uid:profile.uid,generation};active(m);return m;};
  events?.addEventListener('storage',event=>{if(event.key===signalKey && savedSignal()!==signal){signal=savedSignal();loginSeq++;clear();}});
  events?.addEventListener('pagehide',()=>{resetRecovery();for(const d of Object.values(drafts))d.needsVersionCheck=true;if(profile?.provider&&savedWork)save();abortRequests();deadlineCancel(ticketTimer);ticketTimer=null;expiredTicket=null;generation++;readVersion++;running.clear();gradingWork=Promise.resolve();guestIdentity=null;snapshot=null;lastProgress=null;view=null;emit('stale');});
  events?.addEventListener('focus',()=>{if(profile)checkTicketDeadline();});
  events?.addEventListener('pageshow',()=>{if(profile)checkTicketDeadline();});
  events?.addEventListener('online',()=>{if(profile)recover().catch(()=>{});});
  async function getSession() {
    if(trialSuspended)throw fail('identity-changed');
    if (firebaseSession) return firebaseSession;
    if (!sessionOpening) sessionOpening=Promise.resolve().then(()=>{
      if(trialSuspended)throw fail('identity-changed');
      return session({active:()=>!trialSuspended});
    }).then(async value=>{
      if(trialSuspended)throw fail('identity-changed');
      if (value.app?.options?.projectId !== project) throw fail('wrong-project');
      if(value.browserSession?.isAccount(value.auth.currentUser)&&!value.browserSession.has()){
        const uid=value.auth.currentUser.uid;value.browserSession.clear();purgeUID(uid);progressCache.purge();broadcast();await value.auth.signOut();
      }
      firebaseSession=value;
      value.auth.onAuthStateChanged?.(user=>{if(profile && user?.uid!==profile.uid)clear();});
      return value;
    }).finally(()=>{sessionOpening=null;});
    return sessionOpening;
  }
  // SDK／Auth 初始化停住時，登入、登出不得永久排隊；逾時即放棄這次操作。
  function sessionWithin(){
    let timeout;
    return Promise.race([getSession(),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(fail('request-timeout')),requestTimeoutMs);})])
      .finally(()=>clearTimeout(timeout));
  }
  async function token(m,force=false) {
    active(m); const value=await firebaseSession.auth.currentUser.getIdToken(force);active(m);return value;
  }
  async function claims(m,force=false) {
    active(m);const value=await firebaseSession.auth.currentUser.getIdTokenResult(force);active(m);return value.claims;
  }
  async function assertOwner(m) {
    const c=await claims(m);
    if(c.firebase?.sign_in_provider!=='google.com'||c.email_verified!==true)throw fail('owner-required');
    const classKey=c.ybsClassKeys?.[course]||snapshot?.classKey;
    if(readModel?.controls&&classKey){
      let value;
      try{value=await readModel.controls({course,classKey,authorization:true});}
      catch(error){if(!['read-option-unsupported','class-not-found'].includes(error.code))throw error;}
      active(m);
      if(value?.authorization!==undefined){
        acceptAuthorization(value,m,classKey);
        if(value.authorization.provider!=='google.com'||value.authorization.owner!==true)throw fail('owner-required');
        return true;
      }
    }
    const db=firebaseSession.db||await firebaseSession.ensureDb?.();
    active(m);
    if(!db)throw fail('owner-required');
    let teacher;
    try{teacher=await db.doc('ybsTeachers/'+m.uid).get({source:'server'});}
    catch(error){active(m);if(error.code==='permission-denied')throw fail('owner-required');throw error;}
    active(m);
    if(teacher.metadata?.fromCache || !teacher.exists || teacher.data().schemaVersion!==1 || teacher.data().enabled!==true)throw fail('owner-required');
    const meta=await db.doc('ybsCourses/'+course).get({source:'server'});active(m);
    if(meta.metadata?.fromCache || !meta.exists || meta.data().schemaVersion!==1 || meta.data().ownerUid!==m.uid)throw fail('owner-required');
    return true;
  }
  let teacherController=null;
  async function teacherQuestion(activity,round){
    const m=mark();if(!profile.owner)throw fail('owner-required');
    if(course!=='115-g9'||!int(activity,1)||activity>30||!int(round)||round>4)throw fail('invalid-scope');
    teacherController?.abort();
    const controller=new AbortController();teacherController=controller;aborters.add(controller);startAborts.add(controller);
    const current=()=>{active(m);if(controller.signal.aborted)throw fail('identity-changed');};
    let timeout,stop;
    try{
      // 同一期限涵蓋權杖、fetch 與 JSON；忽略取消訊號的遲到替身也不得回傳題面。
      const value=await Promise.race([(async()=>{
        const bearer=await token(m);current();
        const response=await fetcher(config.workerOrigin+'/teacher-question',{method:'POST',credentials:'omit',cache:'no-store',
          redirect:'error',headers:{Authorization:'Bearer '+bearer,'Content-Type':'application/json'},body:JSON.stringify({course,activity,round}),signal:controller.signal});
        current();const value=await response.json();current();
        if(!response.ok)throw fail(value?.error==='reauth_required'?'reauth-required':response.status===401?'login-required':response.status===403?'owner-required':response.status===503&&value?.error==='teacher_solution_unavailable'?'teacher-solution-unavailable':'teacher-content-unavailable');
        if(response.headers.get('cache-control')!=='no-store'||value.sourceProject!==project||value.uid!==m.uid
          ||value.course!==course||value.activity!==activity||value.round!==round||!value.question?.data
          ||!value.solution||!Object.hasOwn(value.solution,'answer')||!Array.isArray(value.solution.notes))throw fail('response-invalid');
        return value;
      })(),new Promise((_,reject)=>{
        stop=()=>reject(fail('identity-changed'));controller.signal.addEventListener('abort',stop,{once:true});
      }),new Promise((_,reject)=>{timeout=setTimeout(()=>{reject(fail('request-timeout'));controller.abort();},requestTimeoutMs);})]);
      current();
      // Private teaching responses stay in this caller's memory, never drafts, view or storage.
      return value;
    }finally{
      clearTimeout(timeout);controller.signal.removeEventListener('abort',stop);aborters.delete(controller);startAborts.delete(controller);
      if(teacherController===controller)teacherController=null;
    }
  }
  // 登入動作序列化；換人立即作廢舊工作，慢回應不得覆蓋下一個人。
  let authWork=Promise.resolve();
  const serialAuth = fn => {const work=authWork.then(fn);authWork=work.catch(()=>{});return work;};
  // 每次登入取號；後按的登入作廢尚未完成的前一次。
  let loginSeq=0,loginGeneration=-1;
  async function login(kind,account,password,{rememberTeacher=teacherSession.preferred()}={}) {
    if(trialSuspended)throw fail('identity-changed');
    const keepTeacher=kind==='owner'&&rememberTeacher===true;
    const guest=kind==='guest'?guestScope(account):null;
    if(guest&&course!=='115-g9')throw fail('grading-not-supported');
    // 按下登入立即停用舊身分的工作並通知其他分頁；世代在排隊輪到時才記，restore 不會作廢這次登入。
    const seq=++loginSeq;let g;
    teacherSession.clear();firebaseSession?.browserSession?.clear();clear();broadcast();
    return serialAuth(async()=>{
      // 排在頁面載入的 restore() 之後才清除、廣播並記世代，先按登入不會被 restore 作廢。
      const {auth,googleProvider,persistence,accountPersistence,browserSession}=await sessionWithin();
      try {
      if(seq!==loginSeq)throw fail('identity-changed');
      browserSession?.clear();clear();g=generation;
      await auth.signOut();
      if(g!==generation)throw fail('identity-changed');
      browserSession?.clear();
      if(kind==='owner')teacherSession.preferred(rememberTeacher);
      await auth.setPersistence(keepTeacher||!['guest','google','owner'].includes(kind)?accountPersistence||persistence:persistence);
      if(g!==generation)throw fail('identity-changed');
      let credential;
      if(kind==='guest')credential=await auth.signInAnonymously();
      else if(kind==='google'||kind==='owner')credential=await auth.signInWithPopup(googleProvider());
      else {
        const name=String(account||'').trim().toLowerCase().replace(/@.*$/,'').replace(/\s+/g,'');
        const normalized=/^\d{3,12}$/.test(name)?'cgjh'+name:name;
        if(!/^cgjh\d{3,12}$/.test(normalized)||!password)throw fail('invalid-account');
        // 帳密正規化與 LOCAL＋瀏覽器 session cookie 沿用舊站。
        const text=String(password||'').trim(),match=text.match(/^cgjh([a-z][0-9a-d]\d{8})$/i);
        credential=await auth.signInWithEmailAndPassword(normalized+'@ybslab-edu.github.io',match?'cgjh'+match[1].toUpperCase():text);
      }
      if(g!==generation||seq!==loginSeq||savedSignal()!==signal){if(!trialSuspended)await auth.signOut();throw fail('identity-changed');}
      if(!['guest','google','owner'].includes(kind)&&browserSession&&!browserSession.mark()){
        await auth.signOut();throw fail('browser-cookie-required');
      }
      profile={uid:credential.user.uid,kind,...(guest?{guest}:{})};
      const m=mark(), c=await claims(m,true);
      const provider=c.firebase?.sign_in_provider;
      if(!['google.com','password','anonymous'].includes(provider))throw fail('provider-invalid');
      let owner=kind==='owner';
      if(owner)await assertOwner(m);
      else if(provider==='google.com')try{owner=await assertOwner(m);}catch(e){if(e.code!=='owner-required')throw e;}
      profile={...profile,provider,owner};
      if(keepTeacher&&!teacherSession.mark(profile.uid))throw fail('storage-pending');
      progressCache.retain(profile);
      workStore.retain(profile.uid);if(!owner)drafts=restorable(workStore.read(profile.uid));
      loginGeneration=generation;save();emit('signed-in');return {...profile};
      }catch(error){
        // 持久化彈窗若未通過教師查核，立即移除 Auth 憑證；在同一序列內完成，避免清掉下一個人。
        if(g!==undefined&&g===generation&&seq===loginSeq){
          if(kind==='owner'){teacherSession.clear();await auth.signOut();if(persistence)await auth.setPersistence(persistence);}
          clear();
        }
        throw error;
      }
    });
  }
  function restorable(value){
    savedWork={uid:profile.uid,signal,drafts:clone(value)};expiredWork={};
    const entries=Object.entries(value).filter(([key,d])=>inProgress(d)&&validContext(d.context)&&d.uid===profile.uid
          &&(isGuestContext(d.context)?profile.provider==='anonymous'&&profile.guest?.classKey===d.context.classKey
            &&profile.guest?.cls===d.context.cls&&profile.guest?.seat===d.context.seat&&!d.ticketMode&&d.ticket===undefined:profile.provider!=='anonymous')
          &&(!hasPreview(d)||isGuestContext(d.context)&&d.activity===8&&d.round===3&&previewValid(d)
            &&Date.parse(d.previewExpiresAt)<=now()+WORK_TTL)
          &&(!d.ticketMode||config.answerTickets===true)
          &&d.project===project&&d.course===course&&key===scopeKey(d.activity,d.round)&&int(d.activity,1)&&d.activity<=30
          &&int(d.round)&&d.round<=4&&(!d.pending||['start','answer','resume'].includes(d.pending.op)));
    for(const [,d] of entries)if(d.input&&(!Number.isFinite(d.input.savedAt)||now()-d.input.savedAt>=WORK_TTL||d.input.savedAt>now()))delete d.input;
    for(const [,d] of entries)d.needsVersionCheck=true;
    const live=entries.filter(([,d])=>{if(workExpiresAt(d)<=now()){if(d.ticketMode)expiredTicket=timingOf(d,'expired');return false;}return true;});
    return live.length<=8?Object.fromEntries(live):{};
  }
  // restore 與登入／登出同一條序列；已由登入建立的相同身分不重建、不清除。
  // 身分讀取（claims／教師授權）設期限；逾時後放棄這次還原，遲到結果不得改動身分或草稿，也不卡住登入佇列。
  function restore({recoverPending=false}={}){
    if(trialSuspended)return Promise.resolve(null);
    return serialAuth(async()=>{
      // 期限從取 session 前起算；SDK 初始化停住也會逾時，遲到的 session 由 dead() 擋下。
      const seq=loginSeq;let timeout,expired=false;
      if(trialSuspended)return null;
      const work=restoreNow(()=>trialSuspended||expired||seq!==loginSeq,recoverPending);work.catch(()=>{});
      try{
        return await Promise.race([work,new Promise((_,reject)=>{timeout=setTimeout(()=>{
          expired=true;abortRequests();generation++;readVersion++;profile=null;emit('signed-out');reject(fail('request-timeout'));},requestTimeoutMs);})]);
      }catch(error){if(seq!==loginSeq&&error?.code==='identity-changed')return null;throw error;}
      finally{clearTimeout(timeout);}
    });
  }
  async function restoreNow(dead=()=>false,recoverPending=false) {
    const markRecovery=()=>{if(recoverPending)for(const d of Object.values(drafts))if(d.pending)restoredRecovery.add(d.pending.body.requestId);};
    const {auth,persistence}=await getSession();
    if(dead())return null;
    if(profile&&loginGeneration===generation&&auth.currentUser?.uid===profile.uid&&savedSignal()===signal){markRecovery();emit('signed-in');checkTicketDeadline();return {...profile};}
    if (!auth.currentUser) {workStore.retain(null);clear();return null;}
    signal=savedSignal();
    let saved;
    try{saved=JSON.parse(storage?.getItem(storageKey)||'null');}catch{}
    const rememberedTeacher=teacherSession.has(auth.currentUser);
    if(rememberedTeacher&&(saved?.uid!==auth.currentUser.uid||saved.signal!==signal)){
      if(saved?.uid&&saved.uid!==auth.currentUser.uid)purgeUID(saved.uid);
      saved={uid:auth.currentUser.uid,signal,drafts:{}};
    }
    if(!saved){const local=workStore.read(auth.currentUser.uid);if(Object.keys(local).length||firebaseSession.browserSession?.isAccount(auth.currentUser)&&firebaseSession.browserSession.has())saved={uid:auth.currentUser.uid,signal,drafts:local};}
    if(saved?.uid!==auth.currentUser.uid||saved.signal!==signal){
      // 舊分頁只丟棄自己的快照；目前的 LOCAL 登入、cookie 與新草稿屬於其他分頁。
      const previousUID=saved?.uid||profile?.uid;
      clear(previousUID&&previousUID!==auth.currentUser.uid?previousUID:null,{preserveShared:true});return null;
    }
    // 帳密與已選保持登入的教師可跨分頁還原；學生 Google／訪客仍限分頁。
    const g=generation;
    profile={uid:auth.currentUser.uid,kind:'student',owner:false};
    const m=mark(), c=await claims(m);
    if(dead())return null;
    if(g!==generation)throw fail('identity-changed');
    profile.provider=c.firebase?.sign_in_provider;
    if(profile.provider==='anonymous'){try{profile.guest=guestScope(saved.guest);}catch{clear();await auth.signOut();return null;}
      guestXP=Array.isArray(saved.guestXP)&&saved.guestXP.length<=150?saved.guestXP
        .filter(r=>int(r?.activity,1)&&r.activity<=30&&int(r.round)&&r.round<=4&&Number.isFinite(r.at)&&r.at>0&&r.at<=now())
        .map(({activity,round,at})=>({activity,round,at})):[];
    }
    if(!['google.com','password','anonymous'].includes(profile.provider)){clear();throw fail('provider-invalid');}
    if(profile.provider==='google.com')try{profile.owner=await assertOwner(m);}catch(e){if(dead())return null;if(e.code!=='owner-required'){
      // SDK 或網路暫時失敗不代表換人。停止使用未驗證的身分，保留原分頁快照供重整。
      profile=null;emit('signed-out');throw e;
    }}
    if(dead())return null;
    if(rememberedTeacher&&!profile.owner){teacherSession.clear();clear();await auth.signOut();if(persistence)await auth.setPersistence(persistence);throw fail('owner-required');}
    try {
      if(saved?.uid===profile.uid&&saved.signal===signal&&saved.drafts) {
        drafts=restorable(saved.drafts);
      }
    }catch{} progressCache.retain(profile);workStore.retain(profile.uid);save();markRecovery();emit('signed-in');checkTicketDeadline();return {...profile};
  }
  function logout() {
    if(trialSuspended)return Promise.resolve();
    const wasTeacher=profile?.owner===true||teacherSession.has(firebaseSession?.auth.currentUser);
    loginSeq++;teacherSession.clear();firebaseSession?.browserSession?.clear();clear(profile?.uid||firebaseSession?.auth.currentUser?.uid);broadcast();
    return serialAuth(async()=>{const {auth,browserSession,persistence}=await sessionWithin();const resetPersistence=wasTeacher||!!auth.currentUser?.providerData?.some(p=>p.providerId==='google.com');browserSession?.clear();purgeUID(auth.currentUser?.uid);await auth.signOut();if(resetPersistence&&persistence)await auth.setPersistence(persistence);});
  }
  async function classHint(m,force=false,current=()=>active(m)) {
    const c=await claims(m,force);current();const map=c.ybsClassKeys;
    if(c.firebase?.sign_in_provider!==profile.provider){clear();throw fail('identity-changed');}
    if(!map||typeof map!=='object'||Array.isArray(map)||!/^[\w-]{1,40}$/.test(map[course]||''))throw fail('binding-pending');
    return map[course];
  }
  async function context(activity,round,outer,{fresh=false}={}) {
    const m=mark();if(profile.owner)throw fail('demonstration-only');
    if(summaryIssue&&!fresh)throw fail(summaryIssue);
    if(profile.provider==='anonymous') {
      const controller=new AbortController();aborters.add(controller);let timeout;
      // cancelStart 放棄時一併中止訪客 context，釋放換關佇列。
      const stop=()=>controller.abort();outer?.addEventListener('abort',stop,{once:true});if(outer?.aborted)stop();
      try {
        // One deadline covers token retry, fetch and the full JSON body.
        const confirmed=await Promise.race([
          readGuestContext({profile,course,project,activity,round,active:()=>active(m),request:async body=>{
            let response;
            for(let refresh=0;refresh<2;refresh++){
              const bearer=await token(m,refresh===1);
              response=await fetcher(config.workerOrigin+'/guest/context',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
                headers:{Authorization:'Bearer '+bearer,'Content-Type':'application/json'},body:JSON.stringify(body),signal:controller.signal});
              active(m);if(response.status!==401)break;
            }
            return response;
          }}),
          new Promise((_,reject)=>controller.signal.addEventListener('abort',()=>reject(fail('identity-changed')),{once:true})),
          new Promise((_,reject)=>{timeout=setTimeout(()=>{reject(fail('request-timeout'));controller.abort();},requestTimeoutMs);})
        ]);
        active(m);guestIdentity={cls:confirmed.cls,seat:confirmed.seat};emit(status);return confirmed;
      } catch(error){if(profile?.uid===m.uid&&generation===m.generation){guestIdentity=null;emit(status);}throw error;}
      finally {clearTimeout(timeout);aborters.delete(controller);outer?.removeEventListener('abort',stop);}
    }
    if(typeof readModel?.context!=='function')throw fail('read-model-pending');
    // claims 設期限（讀取本身已有逐次期限與伺服器冷卻等待，不加總逾時）；逾時或呼叫端放棄（cancelStart）即中止、釋放佇列，遲到結果不得改動綁定。
    const controller=new AbortController();aborters.add(controller);let timeout;
    const stop=()=>controller.abort();outer?.addEventListener('abort',stop,{once:true});if(outer?.aborted)stop();
    let classKey,value;
    try{
      ({classKey,value}=await Promise.race([(async()=>{
        const classKey=await classHint(m);clearTimeout(timeout);
        const saved=snapshot, hints=saved?.startContext, unit=progressActivities?.find(a=>a.course===course&&a.week===activity)?.unit;
        const cached=hints&&saved.classKey===classKey&&saved.provider===profile.provider?{
          schemaVersion:1,sourceProject:project,course,uid:m.uid,classKey,subject:saved.subject,activity,round,
          bindingVersion:hints.bindingVersion,configVersion:hints.configVersions?.[activity],
          unitEpoch:hints.unitEpochs?.[unit],roundEpoch:hints.roundEpochs?.[`${activity}:${round}`],
          classUnitEpoch:hints.classUnitEpochs?.[unit],controlVersions:saved.controlVersions}:null;
        return {classKey,value:!fresh&&activity!==9&&validContext(cached)?cached:await readModel.context({course,classKey,activity,round},{signal:controller.signal})};
      })(),
      new Promise((_,reject)=>controller.signal.addEventListener('abort',()=>reject(fail('identity-changed')),{once:true})),
      new Promise((_,reject)=>{timeout=setTimeout(()=>{reject(fail('request-timeout'));controller.abort();},requestTimeoutMs);})]));
    }finally{clearTimeout(timeout);aborters.delete(controller);outer?.removeEventListener('abort',stop);}
    active(m);if(controller.signal.aborted)throw fail('identity-changed');
    acceptAuthorization(value,m);
    if(!validContext(value)||value.schemaVersion!==1||value.sourceProject!==project||value.course!==course
      ||value.uid!==m.uid||value.classKey!==classKey||value.activity!==activity||value.round!==round
      ||activity===9&&(!(typeof value.contentVersion==='string'&&value.contentVersion.length>0)||!/^[a-f0-9]{64}$/.test(value.contentHash||'')
        ||!(typeof value.graderVersion==='string'&&value.graderVersion.length>0)))throw fail('context-unconfirmed');
    confirmBinding(m,classKey,value.subject);
    return Object.fromEntries(['schemaVersion','sourceProject','course','uid','classKey','subject','activity','round',
      ...epochKeys,'controlVersions',...(activity===9?['contentVersion','contentHash','graderVersion']:[])].map(k=>[k,clone(value[k])]));
  }
  function arm(d) {
    cancel(timer); if(d.failures>=4||d.blocked||d.autoRetryUsed||d.startRetryUsed||d.issue==='storage-quota'||d.issue?.startsWith('summary-'))return;
    const g=generation;timer=schedule(()=>{if(g===generation)retry({automatic:true}).catch(()=>{});},Math.max(0,d.retryAt-now()));
  }
  function invalidateActivity(d,reason='version-changed',fresh=null){
    resetRecovery();
    // 只丟棄同活動尚未入帳的作答；其他活動草稿保留，正式成果留給 fresh progress 判定。
    for(const [key,value] of Object.entries(drafts))if(value.activity===d.activity){value.blocked=true;delete drafts[key];}
    cancel(timer);timer=null;view=null;snapshot=lastProgress=fresh;
    if(!fresh){readVersion++;progressWork.clear();}progressCache.purge();
    restartRequired={activity:d.activity,round:d.round,reason};save();emit('restart-required');
  }
  function reconcileDrafts(result,activities){
    const hints=result.startContext;if(!hints)return;
    for(const d of Object.values(drafts)){
      const unit=activities?.find(a=>a.week===d.activity&&a.course===course)?.unit;
      if(unit===undefined)continue;
      const current={bindingVersion:hints.bindingVersion,configVersion:hints.configVersions?.[d.activity],
        unitEpoch:hints.unitEpochs?.[unit],roundEpoch:hints.roundEpochs?.[scopeKey(d.activity,d.round)],classUnitEpoch:hints.classUnitEpochs?.[unit]};
      if(epochKeys.every(k=>int(current[k],k==='bindingVersion'||k==='configVersion'?1:0))
        &&epochKeys.some(k=>current[k]!==d.context[k]))invalidateActivity(d,'version-changed',result);
    }
  }
  async function verifyDraft(d,m){
    const c=await context(d.activity,d.round,undefined,{fresh:true});active(m);
    if(drafts[scopeKey(d.activity,d.round)]!==d)throw fail('identity-changed');
    if(!epochKeys.every(k=>c[k]===d.context[k])||!sameVersions(c.controlVersions,d.context.controlVersions)
      ||['contentVersion','contentHash','graderVersion'].some(k=>c[k]!==d.context[k])){
      invalidateActivity(d);throw fail('version-changed');
    }
    delete d.needsVersionCheck;save();
  }
  async function send(d,m) {
    if(course!=='115-g9')throw fail('grading-not-supported');
    if(profile?.owner)throw fail('demonstration-only');
    const pending=d.pending;if(!pending)throw fail('nothing-pending');
    if(d.blocked)throw fail('restart-required');
    if(d.retryAt>now())throw fail('retry-later');
    active(m);if(d.ticketMode&&workExpiresAt(d)<=now()){checkTicketDeadline();throw fail('ticket-expired');}delete d.issue;delete d.serverWait;emit('sending');
    let response;
    try {
      if(d.needsVersionCheck)await verifyDraft(d,m);
      const body=JSON.stringify(pending.body);
      if(new TextEncoder().encode(body).length>(d.ticketMode?70000:8192))throw fail('answer-too-large');
      let data;
      for(let refresh=0;refresh<2;refresh++) {
        // 刷新後失聯時，不能把前一次 401 當成本次 HTTP 狀態。
        response=null;
        const controller=new AbortController();aborters.add(controller);let timeout;
        try{
          // 標頭到達後本文仍可能停住；同一個期限須涵蓋 fetch 與 JSON 讀取。
          ({response,data}=await Promise.race([
            (async()=>{
              // 取權杖也在同一個 20 秒期限內。
              const bearer=await token(m,refresh===1);
              try{response=await fetcher(config.workerOrigin+'/'+(isGuestContext(d.context)?'guest/':d.ticketMode?'ticket/':'')+pending.op,{method:'POST',credentials:'omit',cache:'no-store',
                redirect:'error',headers:{Authorization:'Bearer '+bearer,'Content-Type':'application/json'},body,signal:controller.signal});}catch(cause){throw Object.assign(fail('pending'),{cause});}
              active(m);
              const data=response.status===401?null:await response.json().catch(cause=>{if(response.ok)throw Object.assign(fail('response-invalid'),{cause});return null;});
              return {response,data};
            })(),
            new Promise((_,reject)=>controller.signal.addEventListener('abort',()=>reject(fail('identity-changed')),{once:true})),
            new Promise((_,reject)=>{timeout=setTimeout(()=>{controller.abort();reject(fail('request-timeout'));},requestTimeoutMs);})
          ]));
        }finally{clearTimeout(timeout);aborters.delete(controller);}active(m);
        if(drafts[scopeKey(d.activity,d.round)]!==d)throw fail('identity-changed');
        if(response.status!==401)break;
      }
      if(!response.ok) {
        if(response.status===401)throw fail('login-required');
        if(data?.error==='not_open'){
          delete drafts[scopeKey(d.activity,d.round)];save();emit('not-open');throw fail('not-open');
        }
        if(['ticket_stale','stale_start','stale_session','control_changed','version_changed'].includes(data?.error)){
          invalidateActivity(d);throw fail(data.error.replaceAll('_','-'));
        }
        if(d.ticketMode&&ticketErrors.has(data?.error)){
          if(data.error==='ticket_expired')expiredTicket=timingOf(d,'expired');
          d.blocked=true;delete drafts[scopeKey(d.activity,d.round)];save();emit('restart-required');
          throw fail(data.error.replaceAll('_','-'));
        }
        if(['summary_unconfirmed','summary_capacity'].includes(data?.error)){
          snapshot=null;lastProgress=null;summaryIssue=d.issue=data.error.replaceAll('_','-');throw fail(d.issue);
        }
        if(response.status===400&&pending.op==='answer'){
          const error=data;active(m);
          if(error?.error==='invalid_answer'){
            d.pending=null;d.failures=0;d.retryAt=0;save();emit('ready');throw fail('invalid-answer');
          }
        }
        if(data?.error==='capacity_deferred'){delete drafts[scopeKey(d.activity,d.round)];save();emit('capacity-deferred');throw fail('capacity-deferred');}
        if(response.status===429||response.status>=500) {
          const error=data;active(m);
          d.issue=error?.error==='storage_quota'||response.status===429&&!['rate_limited','storage_busy'].includes(error?.error)?'storage-quota':response.status===429?'rate-limited':'connection-failed';
          const header=response.headers.get('retry-after'), seconds=Number(header);
          const until=header && !Number.isNaN(seconds)?now()+Math.max(0,seconds)*1000:Date.parse(header||'');
          d.startRateLimited=pending.op==='start'&&response.status===429&&error?.error==='rate_limited';
          const bodyWait=d.startRateLimited&&Number.isFinite(error?.retryAfter)&&error.retryAfter>=0?now()+error.retryAfter*1000:0;
          d.serverWait=bodyWait>now()||Number.isFinite(until)&&until>now();
          d.retryAt=Math.max(bodyWait,Number.isFinite(until)?until:0,now()+Math.min(60000,1000*2**Math.min(d.failures||0,6))+Math.floor(random()*500));
          throw fail('pending');
        }
        d.blocked=true;delete drafts[scopeKey(d.activity,d.round)];save();emit('restart-required');throw fail('restart-required');
      }
      const value=data;active(m);
      if(!value)throw fail('response-invalid');
      const guest=isGuestContext(d.context),previewAttached=hasPreview(value);
      if(guest&&(value.ticket!==undefined||value.ticketVersion!==undefined))throw fail('response-invalid');
      if(previewAttached&&(!guest||profile.provider!=='anonymous'||d.activity!==8||d.round!==3
        ||value.completed||value.awaitingTeacher||!value.question||!previewValid(value)
        ||Date.parse(value.previewExpiresAt)<=now()||Date.parse(value.previewExpiresAt)>now()+WORK_TTL))throw fail('response-invalid');
      if(d.ticketMode&&!value.completed&&!value.awaitingTeacher&&!ticketValid(value)
        &&!(pending.op==='start'&&value.ticketVersion===undefined&&value.ticket===undefined))throw fail('response-invalid');
      if(typeof value.completed!=='boolean'||(value.awaitingTeacher===true?value.completed||! /^[\w-]{22}$/.test(value.sid):value.completed ? (isGuestContext(d.context)?!guestCompletion(value):!id(value.resultId))
        : !/^[\w-]{22}$/.test(value.sid)||!int(value.nextSeq,1)||!value.question||![0,1].includes(value.question.slot)))throw fail('response-invalid');
      if(!value.question||d.input?.stamp!==questionStamp(value)||now()-d.input.savedAt>=WORK_TTL)delete d.input;
      d.expiresAt=value.expiresAt;d.stamp=value.question?questionStamp(value):null;
      d.pending=null;delete d.issue;summaryIssue=null;d.failures=0;d.retryAt=0;
      delete d.startRateLimited;delete d.startRetryUsed;delete d.autoRetryUsed;delete d.needsVersionCheck;
      d.sid=value.sid||d.sid;d.nextSeq=value.nextSeq;d.slot=value.question?.slot;
      if(ticketValid(value)){d.ticketMode=true;d.ticket=value.ticket;}
      // A pre-existing legacy session keeps its original protocol after opt-in.
      else if(pending.op==='start'){delete d.ticketMode;delete d.ticket;}
      for(const k of previewKeys){delete d[k];if(previewAttached)d[k]=value[k];}
      if(value.completed||value.awaitingTeacher)delete drafts[scopeKey(d.activity,d.round)];
      const output={activity:d.activity,round:d.round,...clone(value)};
      // 完成回條的有效範圍取自此作答的已驗證 context，不信任回應自帶的欄位。
      if(guestCompletion(value))output.completionContext=clone(Object.fromEntries(
        ['configVersion','unitEpoch','roundEpoch','classUnitEpoch','controlVersions'].map(k=>[k,d.context[k]])));
      // 本次登入親自完成才累積展示 XP；start／resume 回看的舊待審回條不補發。
      // 僅存 sessionStorage，不進入 workStore、正式投影、請求 body 或雲端。
      if(isGuestContext(d.context)&&guestCompletion(value)&&pending.op==='answer'
        &&!guestXP.some(r=>r.activity===d.activity&&r.round===d.round))guestXP.push({activity:d.activity,round:d.round,at:now()});
      view=output;
      save(true);
      if(value.completed&&!isGuestContext(d.context)){
        // 進度投影失敗只退回重查；已提交的過關回條仍須送達畫面。
        try{applyProgressDelta(value,d);}catch{snapshot=null;lastProgress=null;progressCache.purge();}
      }
      emit(guestCompletion(value)?'guest-pending':value.awaitingTeacher?'teacher-pending':value.completed?'confirmation-pending':'ready');
      checkTicketDeadline(false);
      // 只有 Worker 已提交且 epoch 相符的 v2 投影可直接更新進度。
      return clone(output);
    } catch(error) {
      active(m);
      if(error?.code==='login-required'){clear();throw error;}
      if(drafts[scopeKey(d.activity,d.round)]!==d)throw expiredTicket?.activity===d.activity&&expiredTicket.round===d.round?fail('ticket-expired'):error;
      if(error.code==='not-open'){
        delete drafts[scopeKey(d.activity,d.round)];view=null;save();emit('not-open');throw error;
      }
      if(['invalid-answer','capacity-deferred'].includes(error.code))throw error;
      if(error.code?.startsWith('summary-')){save();emit('confirmation-pending');throw error;}
      if(d.blocked||error.code==='answer-too-large'){emit('restart-required');throw error;}
      d.needsVersionCheck=true;d.issue||='connection-failed';
      d.failures=(d.failures||0)+1;
      if(!d.retryAt||d.retryAt<=now())d.retryAt=now()+Math.min(60000,1000*2**Math.min(d.failures-1,6))+Math.floor(random()*500);
      save();emit('pending');arm(d);
      const pendingError=error?.code==='pending'?error:Object.assign(fail('pending'),{cause:error});
      if(response)pendingError.status=response.status;
      throw pendingError;
    }
  }
  async function exclusive(key,fn) {
    if(running.has(key))throw fail('request-in-flight');
    const m=mark(),previous=gradingWork;
    let release;gradingWork=new Promise(resolve=>{release=resolve;});
    const lock=Symbol();running.set(key,lock);
    // A switch must reach the Worker after the previous answer, never race its commit.
    try{await previous;active(m);return await fn();}finally{release();if(running.get(key)===lock)running.delete(key);}
  }
  async function start(activity,round,{restart=false}={}) {
    // 在進入序列佇列前標記，涵蓋排隊、context、token 及回應等待。
    const key=scopeKey(activity,round),version=startVersion,abandon=new AbortController();startAborts.add(abandon);
    return exclusive(key,async()=>{
      const m={...mark(),startVersion:version};active(m);if(profile.owner)throw fail('demonstration-only');
      const waiting=Object.values(drafts).find(isAnswer);
      if(waiting&&(restart||!isAnswer(drafts[key])))throw fail(waiting.issue?.startsWith('summary-')?waiting.issue:'answer-pending');
      const restored=restoredRecovery.has(drafts[key]?.pending?.body.requestId);
      resetRecovery();
      if(course!=='115-g9')throw fail('grading-not-supported');
      if(!int(activity,1)||activity>30||!int(round)||round>4)throw fail('invalid-scope');
      expiredTicket=null;restartRequired=null;
      if(drafts[key]&&!restart){
        const d=drafts[key];
        // Older versions could restore several drafts; selecting one abandons the others too.
        if(isAnswer(d)&&!serverWait(d))d.retryAt=0;
        drafts={[key]:d};save();
        return d.pending?(restored?sendRestored(d,m):send(d,m)):resume(activity,round,true);
      }
      for(let refresh=0;refresh<2;refresh++){
      const summaryContext=!!snapshot?.startContext;
      const c=await context(activity,round,abandon.signal);active(m);
      // One Worker session per course: choosing another scope abandons old work, as on the old site.
      // Cancel retries before dropping it so an offline start cannot later replace the chosen round.
      cancel(timer);timer=null;
      drafts={};
      const body={course,classKey:c.classKey,...guestFields(c),activity,round,requestId:requestId()};
      for(const name of epochKeys)if(name!=='bindingVersion'||!isGuestContext(c))body[name]=c[name];
      const d={project,course,uid:m.uid,activity,round,context:c,startRequestId:body.requestId,pending:{op:'start',body},failures:0,retryAt:0,
        ...(config.answerTickets===true&&course==='115-g9'&&!isGuestContext(c)?{ticketMode:true}:{})};
      drafts[key]=d;save();
      try{return await send(d,m);}catch(error){
        if(error.code!=='restart-required'||!summaryContext||refresh||!progressActivities)throw error;
        snapshot=null;lastProgress=null;view=null;progressCache.purge();emit('context-changed');
        await progress({activities:progressActivities});active(m);
      }
      }
    }).finally(()=>startAborts.delete(abandon));
  }
  async function answer(activity,round,answer) {
    const key=scopeKey(activity,round);
    return exclusive(key,async()=>{
      const m=mark(),d=drafts[key];
      if(profile.owner)throw fail('demonstration-only');
      if(!d||!d.sid||d.blocked)throw fail('restart-required');
      if(d.pending)throw fail('answer-pending');
      recovery=null;
      const body={course,classKey:d.context.classKey,...guestFields(d.context),activity,round,requestId:requestId(),sid:d.sid,seq:d.nextSeq,slot:d.slot,answer:clone(answer)};
      if(new TextEncoder().encode(JSON.stringify(body)).length>8192)throw fail('answer-too-large');
      if(d.ticketMode)body.ticket=d.ticket;
      // 活動 10 改道題與活動 11、12 保留作答草稿（含局部鎖定與送出比對值）；同題錯答／重播／reload 後可恢復。
      // 後續仍由 questionStamp、期限與換組檢查淘汰草稿，pending 期間不可編輯。
      const keepDraft=(activity===10&&round===0&&view?.question?.type==='u401-v1'&&view.question.data?.mode==='u401-route')
        ||(activity===11&&view?.question?.type==='u402-v1')||activity===12;
      if(!keepDraft)delete d.input;
      d.pending={op:'answer',body};save();return send(d,m);
    });
  }
  async function resume(activity,round,locked=false) {
    const work=async()=>{
      const m=mark(),d=drafts[scopeKey(activity,round)];
      if(!d||d.blocked)throw fail('restart-required');
      if(!d.pending)d.pending={op:'resume',body:{course,classKey:d.context.classKey,...guestFields(d.context),activity,round,sid:d.sid,requestId:requestId(),
        ...(d.ticketMode?{ticket:d.ticket}:{})}};
      save();return send(d,m);
    };
    return locked?work():exclusive(scopeKey(activity,round),work);
  }
  // 伺服器明確要求等待（限流、額度）才保留退避；連線失敗時手動重試或恢復連線立即重送同一請求。
  const serverWait=d=>d.serverWait||d.startRateLimited||['rate-limited','storage-quota'].includes(d.issue);
  const retryable=(d,{automatic,online})=>d.pending&&!d.blocked
    &&(d.retryAt<=now()||(!automatic||online)&&!serverWait(d))
    &&(!automatic||!d.autoRetryUsed&&!d.startRetryUsed&&!d.issue?.startsWith('summary-'));
  async function sendRestored(d,m){
    const request=d.pending.body.requestId;recovery='recovering';
    try{const value=await send(d,m);recovery='recovered';emit(status);return value;}
    catch(error){active(m);recovery=d.pending&&d.issue==='connection-failed'?'offline':null;emit(status);throw error;}
    finally{restoredRecovery.delete(request);}
  }
  function recover({automatic=true,online=true,restore:restorePage=false,refresh,retryOnly=false}={}){
    if(trialSuspended)return Promise.resolve([]);
    const key=Object.values(drafts).filter(d=>d.pending&&!d.blocked).map(d=>d.pending.body.requestId).join(':');
    const restoring=restorePage||status==='stale';
    const pending=Object.values(drafts).some(d=>d.pending&&!d.blocked);
    if(!restoring&&!pending&&!refresh)return Promise.resolve([]);
    // 本人確認畫面尚未掛上作答區；由確認後的 start 接收原回條。
    if(!restoring&&automatic&&profile?.provider!=='anonymous'&&Object.values(drafts).some(
      d=>isAnswer(d)&&restoredRecovery.has(d.pending.body.requestId)))return Promise.resolve([]);
    // 同一筆操作共用結果（包含失敗），快速失敗也不能讓連點重查版本。
    if(recoveryWork&&(key===recoveryKey||!key&&recoverySucceeded)){
      if(recoveryAt===Infinity||now()-recoveryAt<1000)return recoveryWork;
    }
    // 原送出還在處理時，恢復事件不能排成另一筆重送；由原回應及原定時器接續。
    if(!restoring&&Object.entries(drafts).some(([key,d])=>d.pending&&running.has(key)))return Promise.resolve([]);
    if(!restoring&&(!profile||retryOnly&&!pending||pending&&!Object.values(drafts).some(d=>retryable(d,{automatic,online}))))return Promise.resolve([]);
    const revision=++recoveryRevision,m=profile&&{uid:profile.uid,generation};recoveryKey=key;recoveryAt=Infinity;recoverySucceeded=false;
    const current=()=>revision===recoveryRevision;
    const work=Promise.resolve().then(async()=>{
      if(!current()){
        // 同一身分換關或取消時，尚未執行的舊重試安全結束；換人仍須拒絕。
        if(!restoring&&m){active(m);return [];}
        throw fail('identity-changed');
      }
      // BFCache 沿用原本的還原／本人確認入口；確認後 start 重送原 pending，避免多讀一次續題。
      if(restoring){
        await restore({recoverPending:true});
        return [];
      }
      active(m);
      if(pending){
        recovery='recovering';emit(status);
        await gradingWork;active(m);
        return retryNow({automatic,online});
      }
      await refresh?.();return [];
    }).then(values=>{
      if(current()){
        recoverySucceeded=true;
        recovery=values.length?'recovered':null;
        emit(status);
      }
      return values;
    },error=>{
      if(current()){
        recovery=Object.values(drafts).some(d=>d.pending&&!d.blocked)&&uploadIssue()==='connection-failed'?'offline':null;
        // 彙整錯誤只合併處理中的重送；結束後仍可立即手動確認，不重用舊失敗。
        if(error?.code?.startsWith('summary-')&&recoveryWork===work)recoveryWork=null;
        emit(status);
      }
      throw error;
    }).finally(()=>{if(current()&&recoveryWork===work)recoveryAt=now();});
    recoveryWork=work;return work;
  }
  function retry(options={}){
    if(!Object.values(drafts).some(d=>d.pending&&!d.blocked))return Promise.resolve([]);
    return recover({automatic:false,online:false,...options,retryOnly:true});
  }
  async function retryNow({automatic=false,online=false}={}) {
    if(trialSuspended)return [];
    const m=mark(), output=[];
    for(const d of Object.values(drafts))if(d.pending&&!d.blocked&&d.retryAt>now()&&(!automatic||online)&&!serverWait(d))d.retryAt=0;
    for(const [key,d] of Object.entries(drafts))if(d.pending&&!d.blocked&&d.retryAt<=now()&&(!automatic||!d.autoRetryUsed&&!d.startRetryUsed&&!d.issue?.startsWith('summary-'))) {
      if(automatic){d.autoRetryUsed=true;if(d.startRateLimited)d.startRetryUsed=true;}else delete d.autoRetryUsed;
      d.needsVersionCheck=true;
      const attempt=d.pending.op==='start'?{...m,startVersion}:m;
      const value=await exclusive(key,()=>drafts[key]===d?send(d,attempt):null);active(attempt);
      if(value)output.push(value);
    }
    return output;
  }
  // 回看已完成關卡不建立 session，也不讓離開的 start 在背景自動重送。
  // 放棄的 start 若仍在讀 context，立即中止，不再重送舊關，也不佔住後續換關的佇列。
  const startAborts=new Set();
  function cancelStart(){
    resetRecovery();
    startVersion++;for(const c of startAborts)c.abort();startAborts.clear();
    if(!Object.values(drafts).some(d=>d.pending?.op==='start'))return;
    cancel(timer);timer=null;
    for(const [key,d] of Object.entries(drafts))if(d.pending?.op==='start')delete drafts[key];
    view=null;save();emit('ready');
  }
  function applyProgressDelta(value,d){
    const previous=snapshot||lastProgress;snapshot=null;lastProgress=null;
    readVersion++;progressWork.clear();
    if(!previous||previous.progressVersion!==2||previous.activity!==undefined||!progressActivities
      ||!value.progressDelta?.records?.some(r=>r.resultId===value.resultId))return;
    const coldRead=()=>{snapshot=null;lastProgress=null;progressCache.purge();};
    // 同 epoch 的同關不同完成識別不可用 delta 覆蓋；保留回條並冷讀對帳。
    if(value.progressDelta.records.some(r=>previous.records.some(old=>old.source==='worker-validated'
      &&old.validity?.state==='effective'&&old.activity===r.activity&&old.round===r.round&&old.resultId!==r.resultId))){coldRead();return;}
    const next=progressCache.delta({...profile,classKey:previous.classKey},value.progressDelta,
      {...previous,activity:d.activity,round:d.round});
    if(!next)return;
    delete next.result.activity;delete next.result.round;
    const projected=studentProgress(next.result,{project,course,subject:previous.subject,activities:progressActivities});
    if(projected.ignoredRecords.some(r=>r.reason==='completion-collision')){coldRead();return;}
    next.result=projected;
    // Reads already in flight used an older baseline; their replies cannot overwrite this receipt.
    progressCache.commit(next.state,next.cached,previous);lastProgress=snapshot=next.result;
  }
  function guestGrowth({activities,xp}){
    mark();if(profile.provider!=='anonymous'||!profile.guest)throw fail('guest-seat-required');
    // 獨立於正式 growth／effectiveRecords，無 subject、正式結果或解鎖依據。
    return {...xp.calculate(activities,guestXP.map(r=>({...r,course}))),state:'local',local:true,records:[]};
  }
  // 分頁前後重查控制版；完整空頁也是確認後的空集合，查詢失敗絕不回傳 []。
  async function progress({activities,classKey,activity,subject,teacher=false,signal}={}) {
    if(profile?.provider==='anonymous')throw fail('guest-pending');
    // A caller-owned query must not reuse an earlier, cancelled read of the same class.
    if(signal)return readProgress({activities,classKey,activity,subject,teacher,signal});
    const key=JSON.stringify([profile?.uid,teacher,classKey,activity,subject]);
    if(progressWork.has(key))return progressWork.get(key);
    const work=readProgress({activities,classKey,activity,subject,teacher});progressWork.set(key,work);
    try{return await work;}finally{if(progressWork.get(key)===work)progressWork.delete(key);}
  }
  async function readProgress({activities,classKey,activity,subject:targetSubject,teacher,signal}) {
    const m=mark(), request=++readVersion;snapshot=null;emit('confirmation-pending');
    const controller=new AbortController();aborters.add(controller);
    const abort=()=>controller.abort();signal?.addEventListener('abort',abort,{once:true});
    if(signal?.aborted)abort();
    const current=()=>{active(m);if(controller.signal.aborted||request!==readVersion)throw fail('read-superseded');};
    try {
      current();
      if(!readModel?.page||!readModel?.controls)throw fail('read-model-pending');
      if(teacher){if(!profile.owner)throw fail('owner-required');}else{
        // claims 也可能停滯；只限制 SDK 等待，保留 adapter 既有逐次期限與冷卻。
        let timeout,rejectAbort;
        const stopped=()=>rejectAbort(fail('read-superseded'));
        const aborted=new Promise((_,reject)=>{rejectAbort=reject;});
        controller.signal.addEventListener('abort',stopped,{once:true});
        try{
          classKey=await Promise.race([classHint(m,false,current),aborted,new Promise((_,reject)=>{
            timeout=setTimeout(()=>{reject(fail('request-timeout'));controller.abort();},requestTimeoutMs);
          })]);current();
        }finally{clearTimeout(timeout);controller.signal.removeEventListener('abort',stopped);}
      }
      current();
      if(!/^[\w-]{1,40}$/.test(classKey||''))throw fail('invalid-class');
      const input={course,classKey,...(activity===undefined?{}:{activity}),limit:100,signal:controller.signal};
      let fallback;
      if(teacher&&batchSupported){
        if(targetSubject!==undefined&&!id(targetSubject))throw fail('invalid-scope');
        const result=await batchProgress({...input,limit:targetSubject?1:30,...(targetSubject?{subject:targetSubject}:{})},m,current,activities);
        if(result?.fallback)fallback=result;
        else if(result){snapshot=result;emit('confirmed');return clone(result);}
      }
      if(!teacher&&course==='115-g9'){
        confirmBinding(m,classKey,undefined,controller);
        return await incrementalProgress({input,m,request,activities,activity,controller,current});
      }
      // 新 Worker 可由第一頁確認控制版；摘要回退沿用已驗證的版號，
      // summary-not-ready 沒有回傳版號時以 null 要求第一頁提供，省去重複 controls。
      // 舊 Worker 的選項不支援路徑仍先查 controls。
      let before=fallback?fallback.controlVersions:await readModel.controls(input);current();
      if(before!==null&&!versions(before))throw fail('control-unconfirmed');
      const records=[],people=[],guestPages=new Map();let cursor=null,subject,provider,seen=new Set();
      // V1 不支援 subject；Worker 會將此欄位解讀為 batch 查詢，不能直接沿用。
      for(let pageNumber=0;pageNumber<100;pageNumber++) {
        const page=await readModel.page({...input,cursor,controlVersions:before});current();
        if(before===null){if(!versions(page.controlVersions))throw fail('control-unconfirmed');before=clone(page.controlVersions);}
        if(page.schemaVersion!==1||page.sourceProject!==project||page.course!==course||page.classKey!==classKey
          ||page.state!=='confirmed'||!sameVersions(page.controlVersions,before)||!Array.isArray(page.records)
          ||page.records.length>121||typeof page.complete!=='boolean')throw fail('page-unconfirmed');
        if(!teacher){if(!id(page.subject)||subject&&subject!==page.subject)throw fail('subject-mismatch');subject=page.subject;provider=profile.provider;}
        const person=cursor?.person??0,previous=guestPages.get(person);
        if(page.guestVersion!==undefined||page.guestRecords!==undefined){
          const target=page.people?.[0]?.subject??previous?.subject??subject;
          if(!id(target)||!/^[\w-]{43}$/.test(page.guestVersion)||!Array.isArray(page.guestRecords)||page.guestRecords.length>121
            ||page.guestRecords.some(r=>r.source!=='worker-guest-approved'||r.subject!==target)
            ||new Set(page.guestRecords.map(r=>`${r.activity}:${r.round}`)).size!==page.guestRecords.length
            ||previous&&(previous.subject!==target||previous.version!==page.guestVersion||JSON.stringify(previous.records)!==JSON.stringify(page.guestRecords)))throw fail('page-unconfirmed');
          guestPages.set(person,{subject:target,version:page.guestVersion,records:clone(page.guestRecords)});
        }else if(previous)throw fail('page-unconfirmed');
        records.push(...clone(page.records));if(page.people)people.push(...clone(page.people));
        if(page.complete){if(page.nextCursor!=null)throw fail('cursor-invalid');cursor=null;break;}
        const next=JSON.stringify(page.nextCursor);
        if(!page.nextCursor||seen.has(next))throw fail('cursor-invalid');seen.add(next);cursor=page.nextCursor;
      }
      if(cursor)throw fail('page-capacity');
      const after=await readModel.controls(input);current();
      if(!sameVersions(before,after))throw fail('control-changed');
      for(const page of guestPages.values())records.push(...page.records);
      const result={schemaVersion:1,sourceProject:project,course,classKey,subject,provider,state:'confirmed',complete:true,
        controlVersions:after,records,people};
      const validity=effectiveRecords(result,{project,course,subject,activities});
      if(validity.state!=='confirmed')throw progressFailure(result,{project,course,subject,activities},validity.reason);
      snapshot=result;emit('confirmed');return clone(result);
    }catch(error){active(m);if(request===readVersion&&!controller.signal.aborted){snapshot=null;if(error.code?.startsWith('summary-')){lastProgress=null;summaryIssue=error.code;}emit('confirmation-pending');}throw error;}
    finally{aborters.delete(controller);signal?.removeEventListener('abort',abort);}
  }
  async function batchProgress(input,m,current,activities){
    for(let attempt=0;attempt<3;attempt++)try{
      let cursor=null,controlVersions=null,envelope;const records=[],people=[],seen=new Set();
      for(let n=0;n<100;n++){
        let page;
        try{page=await readModel.page({...input,batch:true,cursor,controlVersions});}
        catch(error){
          current();
          if(n===0&&error.code==='read-option-unsupported'){batchSupported=false;return null;}
          // 錯誤沒有控制版；新 Worker 的 V1 首頁可直接查核最新控制版。
          if(error.code==='summary-not-ready')return {fallback:true,controlVersions:null};
          // 舊版／未分片班級的不存在語意只能由 owner controls 探查確認。
          if(n===0&&error.code==='controls-unconfirmed')await readModel.controls(input);
          throw error;
        }
        current();
        if(n===0&&page?.batchVersion===undefined&&page?.schemaVersion===1&&page.sourceProject===project
          &&page.course===course&&page.classKey===input.classKey&&page.state==='confirmed'){
          batchSupported=false;return null;
        }
        if(!validBatchPeople(page)||page.schemaVersion!==1||page.sourceProject!==project||page.course!==course
          ||page.classKey!==input.classKey||page.state!=='confirmed'||!versions(page.controlVersions)
          ||typeof page.complete!=='boolean'||!Array.isArray(page.records)||!Array.isArray(page.guestRecords)
          ||page.records.length>121*page.people.length||page.guestRecords.length>121*page.people.length
          ||page.guestRecords.some(r=>r.source!=='worker-guest-approved')
          ||input.subject&&page.people.some(p=>p.subject!==input.subject))throw fail('page-unconfirmed');
        acceptAuthorization(page,m,input.classKey);
        if(controlVersions&&!sameVersions(controlVersions,page.controlVersions))throw fail('control-changed');
        controlVersions=clone(page.controlVersions);
        const own={...page,complete:true,records:[...page.records,...page.guestRecords]};
        // 歷史核可匿名紀錄原可沒有快照，V1 也保留此語意，直接採用 batch。
        // 正式摘要缺少 XP 時間才退回，沿用本頁已確認的控制版。
        if(page.records.some(r=>r?.source==='worker-validated'&&r.validity?.state==='effective'&&r.xpPolicySnapshot?.openedAt===undefined))
          return {fallback:true,controlVersions};
        const valid=effectiveRecords(own,{project,course,activities});if(valid.state!=='confirmed')throw progressFailure(own,{project,course,activities},valid.reason);
        envelope=page;people.push(...clone(page.people));records.push(...clone(own.records));
        if(page.complete){if(page.nextCursor!=null)throw fail('cursor-invalid');cursor=null;break;}
        const next=page.nextCursor,key=JSON.stringify(next);
        if(!next||!int(next.person)||next.person!==(cursor?.person||0)+page.people.length||next.offset!==0
          ||!page.people.length||seen.has(key))throw fail('cursor-invalid');
        seen.add(key);cursor=clone(next);
      }
      if(cursor)throw fail('page-capacity');
      const result={...envelope,complete:true,nextCursor:null,records,people,guestRecords:records.filter(r=>r.source==='worker-guest-approved')};
      const valid=effectiveRecords(result,{project,course,activities});if(valid.state!=='confirmed')throw progressFailure(result,{project,course,activities},valid.reason);
      return result;
    }catch(error){current();if(error.code!=='control-changed'||attempt===2)throw error;}
  }
  async function incrementalProgress({input,m,request,activities,activity,controller,current}){
    for(let attempt=0;attempt<3;attempt++)try{
      let before=legacyControlsFirst?await readModel.controls(input):null;current();
      if(before!==null&&!versions(before))throw fail('control-unconfirmed');
      const state=progressCache.begin({...profile,classKey:input.classKey},activity);
      const records=[];let cursor=null,subject,protocol,startContext,guestVersion,guests,person,authorization,legacyBridgeEnabled,seen=new Set();
      for(let pageNumber=0;pageNumber<100;pageNumber++){
        const load=()=>readModel.page({...input,cursor,controlVersions:before,...(personSupported&&cursor===null?{person:true}:{}),...(!legacyProgressBody?{progressVersion:2,
          since:state.since,legacyVersion:state.legacy?.version??null}:{})});
        const compatibleLoad=async()=>{try{const page=await load();current();return page;}catch(error){
          current();
          if(error.code!=='read-option-unsupported'||!personSupported||cursor!==null)throw error;
          personSupported=false;return load();
        }};
        let page;
        try{page=await compatibleLoad();current();}catch(error){
          current();
          // Only explicit old-protocol rejection can select the compatibility path.
          if(cursor!==null||before!==null||!['control-changed','progress-unsupported'].includes(error.code))throw error;
          legacyControlsFirst=true;legacyProgressBody=error.code==='progress-unsupported';
          before=await readModel.controls(input);current();if(!versions(before))throw fail('control-unconfirmed');
          page=await compatibleLoad();
        }current();
        if(request!==readVersion)throw fail('read-superseded');
        if(before===null){if(!versions(page.controlVersions))throw fail('control-unconfirmed');before=clone(page.controlVersions);}
        else if(!sameVersions(page.controlVersions,before))throw fail('control-changed');
        if(page.schemaVersion!==1||page.sourceProject!==project||page.course!==course||page.classKey!==input.classKey
          ||page.state!=='confirmed'||!sameVersions(page.controlVersions,before)||!Array.isArray(page.records)
          ||page.records.length>121||typeof page.complete!=='boolean')throw fail('page-unconfirmed');
        if(!id(page.subject)||subject&&subject!==page.subject)throw fail('subject-mismatch');
        subject=page.subject;
        acceptAuthorization(page,m,input.classKey);
        if(page.authorization!==undefined)authorization=clone(page.authorization);
        if(page.legacyBridgeEnabled!==undefined)legacyBridgeEnabled=page.legacyBridgeEnabled;
        // 只有首頁要求確認名冊；續頁仍可能帶未確認的 memberPerson。
        if(cursor===null&&Object.hasOwn(page,'person'))person=clone(page.person);
        confirmBinding(m,input.classKey,subject,controller);
        const v2=page.progressVersion===2;
        if(protocol!==undefined&&protocol!==v2)throw fail('control-changed');protocol=v2;
        if(page.startContext){
          if(startContext&&JSON.stringify(startContext)!==JSON.stringify(page.startContext))throw fail('control-changed');
          startContext=clone(page.startContext);
        }
        if(v2){if(page.provider!==profile.provider)throw fail('subject-mismatch');progressCache.merge(state,page);}
        else{
          records.push(...clone(page.records));
          if(page.guestRecords!==undefined||page.guestVersion!==undefined){
            if(!/^[\w-]{43}$/.test(page.guestVersion)||!Array.isArray(page.guestRecords)||page.guestRecords.length>121
              ||page.guestRecords.some(r=>r.source!=='worker-guest-approved')
              ||guestVersion&&(guestVersion!==page.guestVersion||JSON.stringify(guests)!==JSON.stringify(page.guestRecords)))throw fail('page-unconfirmed');
            guestVersion=page.guestVersion;guests=clone(page.guestRecords);
          }else if(guestVersion)throw fail('page-unconfirmed');
        }
        if(page.complete){if(page.nextCursor!=null)throw fail('cursor-invalid');cursor=null;break;}
        const next=JSON.stringify(page.nextCursor);
        if(!page.nextCursor||seen.has(next))throw fail('cursor-invalid');seen.add(next);cursor=page.nextCursor;
      }
      if(cursor)throw fail('page-capacity');
      // v2 checks controls on every page. v1 keeps its original before/after check.
      const after=protocol?before:await readModel.controls(input);current();
      if(request!==readVersion)throw fail('read-superseded');
      if(!sameVersions(before,after))throw fail('control-changed');
      const envelope={schemaVersion:1,sourceProject:project,course,classKey:input.classKey,subject,provider:profile.provider,
        state:'confirmed',complete:true,controlVersions:after,people:[],...(startContext?{startContext}:{}),...(activity===undefined?{}:{activity}),
        ...(person===undefined?{}:{person}),...(authorization?{authorization}:{}),...(legacyBridgeEnabled===undefined?{}:{legacyBridgeEnabled})};
      const next=protocol?progressCache.finish(state,envelope):{result:{...envelope,...(guests?{guestRecords:guests,guestVersion}:{}),records:[...records,...(guests||[])]}};
      next.result=studentProgress(next.result,{project,course,subject,activities});
      if(protocol)progressCache.commit(state,next.cached,envelope);else progressCache.purge();
      reconcileDrafts(next.result,activities);
      summaryIssue=null;progressActivities=activities;lastProgress=snapshot=next.result;emit('confirmed');return clone(snapshot);
    }catch(error){
      current();if(error.code!=='control-changed'||attempt===2||request!==readVersion)throw error;
    }
  }
  async function history({classKey,subject,kind='formal',after=null}={}){
    const m=mark();
    if(profile.provider==='anonymous')return {historyOnly:true,next:null,local:true,records:kind==='formal'&&!after
      ?guestXP.map(r=>({activity:r.activity,round:r.round,completedAt:new Date(r.at).toISOString(),validity:{state:'pending'}})):[]};
    if(!readModel?.history||!['formal','legacy'].includes(kind))throw fail('history-unconfirmed');
    if(!profile.owner){
      classKey=await classHint(m);subject=snapshot?.subject;
      if(snapshot?.classKey!==classKey)throw fail('history-unconfirmed');
    }
    if(!/^[\w-]{1,40}$/.test(classKey||'')||!id(subject))throw fail('history-unconfirmed');
    historyController?.abort();const controller=new AbortController();historyController=controller;aborters.add(controller);
    try{
      const page=await readModel.history({course,classKey,subject,kind,after,signal:controller.signal});active(m);
      if(controller.signal.aborted)throw fail('identity-changed');
      if(page?.historyOnly!==true||page.sourceProject!==project||page.course!==course||page.classKey!==classKey
        ||!versions(page.controlVersions)||!Array.isArray(page.records)||page.records.length>50
        ||page.records.some(r=>r.subject!==subject)||page.next!==null&&(!id(page.next)||page.next===after))throw fail('history-unconfirmed');
      acceptAuthorization(page,m);
      return clone(page);
    }finally{aborters.delete(controller);if(historyController===controller)historyController=null;}
  }
  async function itemHealth({classKey,activity=null}={}){
    const m=mark();if(!profile.owner)throw fail('owner-required');
    if(course!=='115-g9'||!/^[\w-]{1,40}$/.test(classKey||'')||activity!==null&&(!int(activity,1)||activity>30))throw fail('invalid-scope');
    const controller=new AbortController();aborters.add(controller);let timeout;
    try{
      const bearer=await token(m);const deadline=new Promise((_,reject)=>{timeout=setTimeout(()=>{controller.abort();reject(fail('read-model-pending'));},requestTimeoutMs);});
      const value=await Promise.race([(async()=>{
        const r=await fetcher(config.workerOrigin+'/item-health',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal,
          headers:{Authorization:'Bearer '+bearer,'Content-Type':'application/json'},body:JSON.stringify({course,classKey,activity})});
        const v=await r.json();active(m);
        if(!r.ok)throw fail(r.status===403?'owner-required':v.error==='health_class_incomplete'?'health-class-incomplete':v.error==='read_budget'?'health-read-budget':v.error==='storage_quota'?'storage-quota':'health-unconfirmed');
        return v;
      })(),deadline]);active(m);
      if(!validItemHealth(value,{project,course,classKey,activity}))throw fail('health-unconfirmed');return clone(value);
    }finally{clearTimeout(timeout);aborters.delete(controller);}
  }
  // Preview requests stay outside the answer queue; guest renewal uses the existing resume.
  async function previewChart(activity,round,operation){
    const m=mark(),d=drafts[scopeKey(activity,round)],stamp=view&&questionStamp(view);
    const guest=isGuestContext(d?.context),ticketKey=guest?'previewTicket':'ticket';
    if(activity!==8||round!==3||profile.owner||!d||d.pending||d.blocked
      ||!view?.question||view.activity!==activity||view.round!==round||stamp!==d.stamp||workExpiresAt(d)<=now()
      ||(guest?profile.provider!=='anonymous'||!previewValid(d):profile.provider==='anonymous'||!d.ticketMode||!d.ticket))throw fail("restart-required");
    // Renew only the guest preview capability through the existing stateful resume.
    // send preserves input when the returned question stamp is unchanged.
    if(guest&&Date.parse(d.previewExpiresAt)<=now()){
      await resume(activity,round);active(m);
      if(drafts[scopeKey(activity,round)]!==d||d.pending||d.blocked||!view?.question||questionStamp(view)!==stamp
        ||!previewValid(d)||Date.parse(d.previewExpiresAt)<=now())throw fail('identity-changed');
    }
    const ticket=d[ticketKey],datasetToken=view.question.data?.datasetToken,slot=view.question.slot;
    const preview={schema:1,datasetToken,operation:clone(operation)};
    if(new TextEncoder().encode(JSON.stringify(preview)).length>8192)throw fail("invalid-answer");
    const body=JSON.stringify({course,classKey:d.context.classKey,...guestFields(d.context),activity,round,requestId:requestId(),sid:d.sid,slot,ticket,preview});
    if(new TextEncoder().encode(body).length>70000)throw fail("answer-too-large");
    const controller=new AbortController();aborters.add(controller);let timeout;
    try{
      const current=()=>{active(m);if(controller.signal.aborted)throw fail('identity-changed');
        if(drafts[scopeKey(activity,round)]!==d||d[ticketKey]!==ticket||d.pending||d.blocked||!view||questionStamp(view)!==stamp)throw fail('identity-changed');};
      const result=await Promise.race([(async()=>{
        current();const bearer=await token(m);current();
        const response=await fetcher(config.workerOrigin+(guest?"/guest/preview":"/ticket/preview"),{method:"POST",credentials:"omit",cache:"no-store",redirect:"error",signal:controller.signal,
          headers:{Authorization:"Bearer "+bearer,"Content-Type":"application/json"},body});
        current();const value=await response.json();current();
        if(!response.ok)throw fail(value?.error==="rate_limited"?"rate-limited":ticketErrors.has(value?.error)?value.error.replaceAll("_","-"):"connection-failed");
        return value;
      })(),new Promise((_,reject)=>{timeout=setTimeout(()=>{reject(fail("request-timeout"));controller.abort();},requestTimeoutMs);}),
      new Promise((_,reject)=>controller.signal.addEventListener("abort",()=>reject(fail("identity-changed")),{once:true}))]);
      current();
      if(!result||Object.keys(result).join()!=="code"||!["filter_required","source_invalid","title_invalid","stats_invalid","chart_ready"].includes(result.code))throw fail("response-invalid");
      return clone(result);
    }finally{clearTimeout(timeout);aborters.delete(controller);}
  }
  function saveInput(activity,round,value){
    mark();const d=drafts[scopeKey(activity,round)];
    if(!d||d.pending||d.blocked||!d.stamp||profile.owner||!view?.question||view.activity!==activity||view.round!==round||questionStamp(view)!==d.stamp||!(Date.parse(d.expiresAt)>now()))return false;
    const text=JSON.stringify(value);if(text===undefined||text.length>16384)return false;
    d.input={stamp:d.stamp,savedAt:now(),value:JSON.parse(text)};return save();
  }
  function loadInput(activity,round){
    mark();const d=drafts[scopeKey(activity,round)];
    return d&&!d.pending&&d.input?.stamp===d.stamp&&view?.question&&view.activity===activity&&view.round===round&&questionStamp(view)===d.stamp&&now()-d.input.savedAt<WORK_TTL&&Date.parse(d.expiresAt)>now()?clone(d.input.value):undefined;
  }
  function savedRound(activity){return Object.values(drafts).find(d=>d.activity===activity)?.round;}
  function suspendForTrial(){
    // Terminal for this page; returning to login reloads the page. Invalidate
    // late restore/answer work without signing out, broadcasting or touching storage.
    trialSuspended=true;resetRecovery();loginSeq++;generation++;readVersion++;startVersion++;
    abortRequests();cancel(timer);deadlineCancel(ticketTimer);timer=null;ticketTimer=null;
    profile=null;drafts={};view=null;snapshot=null;guestIdentity=null;guestXP=[];running.clear();
  }
  return Object.freeze({project,course,workerOrigin:config.workerOrigin,suspendForTrial,teacherRemember:value=>teacherSession.preferred(value),studentGoogleLogin:config.studentGoogleLogin===true,session:getSession,login,restore,logout,context,start,answer,resume,retry,recover,cancelStart,progress,guestGrowth,history,cancelHistory:()=>historyController?.abort(),teacherQuestion,itemHealth,previewChart,saveInput,loadInput,savedRound,
    hasPendingAnswer:()=>Object.values(drafts).some(isAnswer)||
      (!!profile?.uid&&Object.values(workStore.read(profile.uid)).some(isAnswer)),
    owner:()=>assertOwner(mark()),refreshClaims:async()=>{const m=mark();await claims(m,true);return classHint(m);},
    subscribe(f){listeners.add(f);emit(status);return()=>listeners.delete(f);},
    state:()=>({profile:profile&&{...profile},guestIdentity:guestIdentity&&{...guestIdentity},status,recovery,snapshot:clone(snapshot),readingRetry,restartRequired:restartRequired&&{...restartRequired},ticketTiming:ticketTiming(),uploadIssue:uploadIssue(),startRetry:startRetry(),pending:Object.values(drafts).some(d=>d.pending&&!d.blocked),pendingOp:pendingOp()})});
}

export async function createBrowserClient(config) {
  const project=checkConfig(config);
  const course=location.pathname.split('/').filter(Boolean)[0];
  let opening,loadGeneration=0,dbOpening,dbInstance;
  const loadedSDKs=new Set();
  const script=(src,generation)=>new Promise((resolve,reject)=>{
    const element=document.createElement('script');let settled=false,timeout;
    const finish=error=>{
      if(settled||generation!==loadGeneration)return;
      settled=true;clearTimeout(timeout);element.onload=null;element.onerror=null;
      if(error){element.remove();reject(error);}else resolve();
    };
    element.src=src;element.integrity=firebaseIntegrity(src);element.crossOrigin='anonymous';element.onload=()=>finish();
    element.onerror=()=>finish(fail('sdk-unavailable'));
    timeout=setTimeout(()=>finish(fail('sdk-unavailable')),15000);
    try{document.head.appendChild(element);}catch{finish(fail('sdk-unavailable'));}
  });
  const session=({active=()=>true}={})=>{
    if(opening)return opening;
    // Each SDK gets 15 seconds, so slow successful downloads do not consume the
    // next one's budget. The existing 20-second operation deadline still applies.
    const generation=++loadGeneration;
    opening=(async()=>{
    // 現行 Worker 下學生端不使用 Firestore；僅在舊版相容 fallback 時透過 ensureDb() 懶載入。
    for(const name of ['app','auth']){
      if(!active())throw fail('identity-changed');
      if(loadedSDKs.has(name))continue;
      await script('https://www.gstatic.com/firebasejs/10.14.1/firebase-'+name+'-compat.js',generation);
      loadedSDKs.add(name);
    }
    if(!active())throw fail('identity-changed');
    const app=firebase.apps.find(a=>a.name==='ybs-fullrev')||firebase.initializeApp({...config.firebase,authDomain:project+'.firebaseapp.com'},'ybs-fullrev');
    const auth=app.auth();
    await new Promise((resolve,reject)=>{const off=auth.onAuthStateChanged(()=>{resolve();Promise.resolve().then(off);},reject);});
    if(!active())throw fail('identity-changed');
    const browserSession=createAccountSession({document,location,project});
    const teacherSession=createTeacherSession({storage:globalThis.localStorage,project});
    if(browserSession.isAccount(auth.currentUser)&&browserSession.has())await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL);
    else if(!browserSession.isAccount(auth.currentUser)&&!teacherSession.has(auth.currentUser))await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION);
    const ensureDb=()=>{
      if(dbInstance)return Promise.resolve(dbInstance);
      if(dbOpening)return dbOpening;
      const dbGeneration=++loadGeneration;
      dbOpening=(async()=>{
        if(!loadedSDKs.has('firestore')){
          await script('https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js',dbGeneration);
          loadedSDKs.add('firestore');
        }
        dbInstance=app.firestore();
        return dbInstance;
      })().catch(error=>{
        if(dbGeneration===loadGeneration){loadGeneration++;dbOpening=null;}
        throw error;
      });
      return dbOpening;
    };
    return {app,auth,ensureDb,persistence:firebase.auth.Auth.Persistence.SESSION,accountPersistence:firebase.auth.Auth.Persistence.LOCAL,browserSession,
      googleProvider:()=>{const p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});return p;}};
    })().catch(error=>{
      if(generation===loadGeneration){loadGeneration++;opening=null;}
      throw error;
    });
    return opening;
  };
  let readModel;
  if(config.readModelModule) {
    const url=new URL(config.readModelModule,location.href);
    if(url.origin!==location.origin)throw fail('read-model-origin');
    readModel=await (await import(url.href)).createReadModel({session,project,course,workerOrigin:config.workerOrigin});
  }
  const client=createClient({config,session,readModel,course});mountTicketNotice(client,document);return client;
}
