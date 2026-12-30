import {identityMessage,identityStep,assertIdentity} from './fullrev-identity.mjs?v=64eab9a0b2d271a738b79c67abb8ca9767b2ea2ff636f0f98f18440b6eb8b49e';
import {renderTeacherXP} from './fullrev-teacher-xp.mjs?v=64eab9a0b2d271a738b79c67abb8ca9767b2ea2ff636f0f98f18440b6eb8b49e';
// Release chrome uses the existing client, login form and effective XP projection.
// Teaching DOM, interactions and Worker protocol are shared with the accepted kit.
import {mountWorkerActivity} from './dualsite-u206-worker.mjs?v=64eab9a0b2d271a738b79c67abb8ca9767b2ea2ff636f0f98f18440b6eb8b49e';
import {readConfirmedPerson,personLabel} from './fullrev-student-support.mjs?v=64eab9a0b2d271a738b79c67abb8ca9767b2ea2ff636f0f98f18440b6eb8b49e';
import {growth} from './fullrev-progress.mjs?v=64eab9a0b2d271a738b79c67abb8ca9767b2ea2ff636f0f98f18440b6eb8b49e';
import {creditedRecord,mergeTaskSections,recoveryMessage} from './fullrev-shell.mjs?v=64eab9a0b2d271a738b79c67abb8ca9767b2ea2ff636f0f98f18440b6eb8b49e';
import {ROUND_COPY} from './fullrev-activities.mjs?v=64eab9a0b2d271a738b79c67abb8ca9767b2ea2ff636f0f98f18440b6eb8b49e';
import {resetLoginForms,GUEST_PENDING} from './fullrev-guest.mjs?v=64eab9a0b2d271a738b79c67abb8ca9767b2ea2ff636f0f98f18440b6eb8b49e';
import {openTeacherQuestion,mountTeacherQuestion,checkTeacherAnswer} from './fullrev-teacher-view.mjs?v=64eab9a0b2d271a738b79c67abb8ca9767b2ea2ff636f0f98f18440b6eb8b49e';
import {CONFIG,ROUNDS} from '../shared/activities/u2-06/presentation.mjs?v=64eab9a0b2d271a738b79c67abb8ca9767b2ea2ff636f0f98f18440b6eb8b49e';
import {enterTrial} from './fullrev-trial.mjs?v=64eab9a0b2d271a738b79c67abb8ca9767b2ea2ff636f0f98f18440b6eb8b49e';
import {teachingHTML,learningHeaderHTML} from '../shared/activity-shell.mjs?v=64eab9a0b2d271a738b79c67abb8ca9767b2ea2ff636f0f98f18440b6eb8b49e';
import {shellCreateHints,shellCreateRoundFlow,shellCreateJudging} from '../shared/activity-flow.mjs?v=64eab9a0b2d271a738b79c67abb8ca9767b2ea2ff636f0f98f18440b6eb8b49e';
import {validateProjection} from '../shared/activities/u2-06/submission.mjs?v=64eab9a0b2d271a738b79c67abb8ca9767b2ea2ff636f0f98f18440b6eb8b49e';
import {examplePreview} from '../shared/activities/u2-06/preview.mjs?v=64eab9a0b2d271a738b79c67abb8ca9767b2ea2ff636f0f98f18440b6eb8b49e';

const releaseRounds=ROUNDS.map((r,i)=>({...r,instruction:()=>ROUND_COPY[8][i]}));

let disposePrevious;
export async function mountReleaseActivity({client:promise,cfg,mountLogin,xpCore,explain,explainTeacher=explain,header,main,gate,login,identityBox,lock,scheduleLocked,showDeadline,closeAccount,identityLoading}){
 disposePrevious?.();
 const $=id=>header.querySelector('#'+id)||identityBox.querySelector('#'+id);
 main.className='';main.replaceChildren();header.id='account-header';
 // Both teaching headers use an isolated layer at 6; the account menu stays above them.
 header.style.zIndex='7';
 for(const child of [...header.children])if(!child.matches('.header-bar,#restart-notice'))child.remove();
 const status=$('sync'),retry=$('b-retry'),recovery=$('restart-notice'),confirm=$('g-isme');
 const reread=document.createElement('button');reread.type='button';reread.className='btn';reread.textContent='重新讀取';identityBox.append(reread);
 const restart=document.createElement('button');restart.type='button';restart.className='linkbtn';restart.textContent='重新開始';restart.hidden=true;recovery.append(restart);
 const controller=new AbortController(),listen=(target,type,fn)=>target.addEventListener(type,fn,{signal:controller.signal});
 let client,app=null,generation=0,identity='',round=0,confirmed=null,read=0,readWork=null,lastRefresh=-Infinity,alive=true,unsubscribe,wasPending=false,person=null,personKey='',rosterMissing=false,versionNotice='',teacherLogin=false,manualLogin=false;
 const catalog=()=>typeof ACTIVITIES==='undefined'?[]:ACTIVITIES.filter(a=>a.course===cfg.course).map(a=>({...a,openedAt:typeof activityOpenAt==='function'?activityOpenAt(a):a.openedAt}));
 const current=g=>alive&&g===generation;
 const roundKey=()=>`ybs:fullrev:round:${client.project}:${cfg.course}:8:${client.state().profile?.uid}`;
 const say=message=>{message=client&&recoveryMessage(client.state())||message;status.textContent=message;status.title=message;status.hidden=!message;const needsRestart=client?.state().status==='restart-required';restart.hidden=!needsRestart;recovery.hidden=!needsRestart;$('restart-message').textContent=needsRestart?message||explain({code:'restart-required'}):'';};
 const problem=error=>{
  if(!client?.state().profile||showDeadline?.(client.state(),error.code))return;
  if(client.state().restartRequired?.activity===8)error={code:'version-changed'};if(error.code==='guest-seat-unavailable'){generation++;app?.dispose();app=null;main.replaceChildren();main.hidden=true;gate.hidden=false;login.hidden=true;identityBox.hidden=false;confirm.hidden=true;reread.hidden=true;$('who').textContent=$('account-name').textContent='班座尚未確認';$('g-whotext').textContent=explain(error);$('g-notme').textContent='重新填班座';$('xp-header').hidden=true;$('xp-detail').hidden=true;say('');return;}say(client?.state().profile?.owner?explainTeacher(error):explain(error,{...client?.state(),answerState:client?.state().pending?'saved':app?.handle?'page':undefined}));};
 function clear(showLogin=true){
  teacherLogin=false;generation++;read++;app?.dispose();app=null;confirmed=null;readWork=null;identity='';wasPending=false;person=null;personKey='';rosterMissing=false;say('');$('g-whotext').textContent='';$('g-notme').textContent='不是我';$('who').textContent=$('account-name').textContent='尚未登入';$('account-info').textContent='請先登入或填班級座號。';$('account-info').hidden=false;$('xp-detail').hidden=true;
  header.parentElement.hidden=true;globalThis.window?.ybsTheme?.mount();main.replaceChildren();main.hidden=true;gate.hidden=!showLogin;login.hidden=!showLogin;identityBox.hidden=true;
  $('xp-header').hidden=true;resetLoginForms(login);closeAccount();
 }
 function blocked(){
  if(!lock.hidden&&!teacherLogin&&showDeadline?.(client.state(),client.state().status))return true;
  if(client.state().profile?.owner||!scheduleLocked()){teacherLogin=false;lock.hidden=true;return false;}
  const wantsTeacher=teacherLogin;clear(false);teacherLogin=wantsTeacher;login.hidden=!teacherLogin;lock.hidden=teacherLogin;gate.hidden=!teacherLogin;say('');return true;
 }
 function renderXP(result){
  const guest=client.state().profile?.provider==='anonymous';$('xp-detail').hidden=false;
  $('xp-progress').setAttribute('aria-label','升級進度');
  $('xp-header').hidden=result.totalXP===null;$('xp-level').textContent='Lv '+result.level+' ';
  const title=document.createElement('span');title.className='xp-wide';title.textContent=result.title;$('xp-level').append(title);
  $('xp-total').textContent=result.totalXP+' XP';$('xp-progress').hidden=false;$('xp-progress').value=result.progress;
  $('xp-next').textContent=result.next===null?'已達最高等級':'下一級還差 '+result.remaining+' XP';
 }
 async function refresh(fresh){
  const g=generation,n=++read,profile=client.state().profile;if(!profile||profile.owner)return null;
  try{
   const xp=await xpCore();
   const data=profile.provider==='anonymous'?null:fresh||await client.progress({activities:catalog()});
   const result=profile.provider==='anonymous'?client.guestGrowth({activities:catalog(),xp}):growth(data,{project:client.project,course:cfg.course,subject:data.subject,provider:profile.provider,activities:catalog()},xp);
   if(!current(g)||n!==read)return null;
   confirmed=result.state==='confirmed'||result.reason==='guest-xp-policy-pending'||profile.provider==='anonymous'&&result.state==='local'?result:null;
   if(!confirmed){$('xp-header').hidden=true;app?.setCompleted([]);confirm.hidden=true;throw Object.assign(Error('read-model-pending'),{code:result.reason||'read-model-pending'});}
   if(profile.provider!=='anonymous'){
    const cacheKey=JSON.stringify([profile.uid,data.subject,data.controlVersions]);
    if(cacheKey!==personKey){let missing=false;const row=await readConfirmedPerson(client,cfg.course,data,{missing:value=>{missing=value;}}).catch(()=>null);if(!current(g)||n!==read)return null;person=row;rosterMissing=missing;personKey=missing?'':cacheKey;}
    $('who').textContent=$('account-name').textContent=person?personLabel(person):'已登入';
    $('account-info').textContent=person?'你的班級座號已確認。':'你的班級座號尚未確認。';
    $('g-whotext').textContent=rosterMissing?'你還沒加入班級名單，請告訴老師。':person?personLabel(person)+'，準備好開始了嗎？':'你的身分已登入，班級座號尚未確認。';
   }
   renderXP(confirmed);app?.setCompleted(completed());confirm.hidden=rosterMissing;lastRefresh=Date.now();return confirmed;
  }catch(error){if(!current(g)||n!==read)return null;confirmed=null;$('xp-header').hidden=true;app?.setCompleted([]);confirm.hidden=true;problem(error);throw error;}
 }
 const completed=()=>confirmed?.records?.filter(r=>r.activity===8&&creditedRecord(r)).map(r=>r.round)||[];
 async function begin(restarting=false){
  if(blocked()||!client.state().profile||client.state().profile.owner)return;
  const g=++generation;app?.dispose();app=null;gate.hidden=true;main.hidden=false;
  retry.hidden=!client.state().pending;
  const host=document.createElement('div');main.replaceChildren(host);
  try{
   const mounted=await mountWorkerActivity({host,client,rounds:releaseRounds,prepareTeaching:mergeTaskSections,initialRound:round,restart:restarting,completed:completed(),onError:error=>{if(current(g))problem(error);},
    onRound:value=>{round=value;try{sessionStorage.setItem(roundKey(),String(value));}catch{}},
    confirmCompletion:async (finished,value)=>{
     const result=await refresh(client.state().snapshot);
     if(!current(g)||!result||client.state().profile.provider!=='anonymous'&&!completed().includes(finished))throw Object.assign(Error('read-model-pending'),{code:'read-model-pending'});
     say(client.state().profile.provider==='anonymous'?GUEST_PENDING:'✓ 紀錄已上傳給老師');
    }});
   if(!current(g)){mounted.dispose();return;}app=mounted;
  }catch(error){if(current(g))problem(error);}
 }
 async function teacher(value=round){
  round=value;const g=++generation;app?.dispose();app=null;gate.hidden=true;main.hidden=false;
  const host=document.createElement('div');host.className='wrap';main.replaceChildren(host);
  const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  host.innerHTML='<header class="top">'+learningHeaderHTML(CONFIG,esc)+'</header>'+teachingHTML;
  mergeTaskSections(host);
  const $=id=>host.querySelector('#'+id);
  try{
   const value=await openTeacherQuestion({client,activity:8,round,current:()=>current(g)});if(!value)return;
   const instance=validateProjection(value.question.data).instance;
   const rounds=releaseRounds.map((r,index)=>({...r,gen:()=>instance,
    check:(_,answer)=>checkTeacherAnswer(value.question,value.solution.answer,answer)?true:'請再核對這一組的題目與資料。',
    view:(i,el,api)=>ROUNDS[index].view(i,el,{...api,datasetToken:value.question.data.datasetToken,previewChart:examplePreview(value.solution.answer)})}));
   // 使用學生共用的題目、送出與回饋元件；教師的操作只留在記憶體。
   const flow={cfg:CONFIG,R:rounds,$,esc,ri:round,teacher:false,ident:client.state().profile,done:new Set(),streak:0,previousKey:null,identityGeneration:0,
    adapter:{},isIdentityCurrent:()=>current(g)&&!!client.state().profile?.owner,
    prog:{mask:0,tries:[0,0,0,0]},saveProg(){},upload(){},attempt(){},onError:problem};
   Object.assign(flow,shellCreateHints(flow),shellCreateRoundFlow(flow),shellCreateJudging(flow));
   const submit=flow.submit;flow.submit=()=>{if(flow.handle?.isTeacherSolution?.())return;return submit();};
   flow.attempt=()=>{};
   flow.renderStreak=()=>{$('round-status').hidden=true;$('round-status').textContent='';$('streak').hidden=true;};
   flow.fresh=()=>teacher(round);flow.load=teacher;
   flow.renderRounds();
   $('says').textContent=ROUND_COPY[8][round];
   const h=rounds[round].view(instance,$('stage'),{changed:()=>flow.changed(),esc});flow.handle=h;flow.inst=instance;
   const handle=mountTeacherQuestion({host:$('stage'),value,questionHandle:h,
    renderQuestion:(_question,target)=>{const preview=rounds[round].view(structuredClone(instance),target,{changed(){},esc});return {...preview,applyTeacherSolution(answer){preview.fill(answer,true);return true;}};},
    toolsHost:$('b-send').closest('.btns'),solutionHost:$('original-work'),changed:()=>flow.changed(),onNew:()=>teacher(round)});
   flow.handle=handle;flow.renderStreak();flow.renderHints();flow.changed();
   app={dispose(){flow.identityGeneration++;handle.dispose();host.remove();}};say('');
  }catch(error){if(current(g)){
   problem(error);
   const note=document.createElement('p'),again=document.createElement('button');
   note.textContent=explainTeacher(error);note.setAttribute('role','status');
   again.type='button';again.className='btn';again.textContent=error.code==='reauth-required'?'重新登入教師帳號':'重新讀取';again.onclick=error.code==='reauth-required'?()=>client.login('owner').catch(problem):()=>teacher(round);
   $('stage').replaceChildren(note,again);
  }}
 }
 function stateChanged(state){
  if(identityLoading?.pending(state))return;
  if(state.status==='signed-in')teacherLogin=false;
  if(!state.profile||state.status==='stale'||['binding-changed','context-changed'].includes(state.status)){const wantsTeacher=teacherLogin&&manualLogin;clear();if(!state.profile){teacherLogin=wantsTeacher;blocked();return;}if(state.status==='stale')return;}
  if(blocked())return;
  const id=state.profile.uid+':'+state.profile.provider+':'+!!state.profile.owner;
  if(id!==identity){
   clear(false);header.parentElement.hidden=false;globalThis.window?.ybsTheme?.mount(header.querySelector('.header-bar'));identity=id;round=0;
   const saved=client.savedRound?.(8);try{const n=saved??Number(sessionStorage.getItem(roundKey()));if(Number.isInteger(n)&&n>=0&&n<4)round=n;}catch{}
   $('who').textContent=state.profile.owner?'教師模式':state.profile.provider==='anonymous'?'班座尚未確認':'已登入';
   $('account-name').textContent=$('who').textContent;
   $('account-avatar').textContent=state.profile.owner?'師':state.profile.provider==='anonymous'?'訪':'生';
   $('account-info').textContent=state.profile.owner?'':state.profile.provider==='anonymous'?'你的本次紀錄待老師審核，XP 僅供本次參考。':'你的班級座號尚未確認。';
   $('account-info').hidden=!!state.profile.owner;
   $('account-growth').hidden=!!state.profile.owner;
   if(state.profile.owner){renderTeacherXP($);teacher(round);return;}
   if(state.profile.provider==='anonymous'){begin();refresh().catch(problem);}
   else{
    login.hidden=true;identityBox.hidden=false;confirm.hidden=true;$('g-whotext').textContent='正在確認你的身分…';gate.hidden=false;
    reread.hidden=false;refresh().catch(problem);
   }
  }
  if(state.profile.provider==='anonymous')$('who').textContent=$('account-name').textContent=state.guestIdentity?personLabel(state.guestIdentity,{guest:true})+'（待審）':'班座尚未確認';
  retry.hidden=!gate.hidden||!state.pending;restart.hidden=state.status!=='restart-required';recovery.hidden=restart.hidden;
  if(wasPending&&!state.pending&&(typeof state.view?.correct==='boolean'||state.view?.completed===true)){
   const mounted=app,g=generation;
   queueMicrotask(()=>{if(current(g)&&mounted&&app===mounted&&!mounted.busy&&!mounted.passed)mounted.retry().catch(problem);});
  }else if(wasPending&&!state.pending&&app&&!app.handle&&!app.busy&&!app.passed&&state.status==='ready'){
   // start 在背景重試成功時回應不含 correct；題目仍空白就重新載入本關。
   const mounted=app,g=generation;
   queueMicrotask(()=>{if(current(g)&&app===mounted&&!mounted.handle&&!mounted.busy&&!mounted.passed)mounted.retry().catch(problem);});
  }
  wasPending=state.pending;
  if(state.pending)say('上傳中，請稍候，答案已保留。');
  else if(state.status==='ready'&&status.textContent==='上傳中，請稍候，答案已保留。')say('');
  else if(state.status==='guest-pending')say(GUEST_PENDING);
  if(!state.pending&&!recoveryMessage(state)&&['recovering','recovered','offline'].some(recovery=>status.textContent===recoveryMessage({status:'ready',recovery})))say('');
  if(recoveryMessage(state))say('');
  if(state.restartRequired?.activity===8&&versionNotice!==JSON.stringify(state.restartRequired)){
   versionNotice=JSON.stringify(state.restartRequired);confirmed=null;$('xp-header').hidden=true;$('xp-detail').hidden=true;
   refresh(state.snapshot).catch(problem);
  }
  if(!state.restartRequired)versionNotice='';
  if(state.status==='restart-required'&&!state.view){app?.dispose();app=null;problem({code:'restart-required'});}
 }
 try{client=await identityStep(promise);}catch(error){identityLoading?.failed();login.append(Object.assign(document.createElement('p'),{textContent:identityMessage(error),role:'alert'}));return;}
 $('b-logout').onclick=()=>{if(typeof ybsLogoutPending==='function'&&ybsLogoutPending($('logout-pending')||status))return;teacherLogin=false;closeAccount();return client.logout().catch(problem);};
 $('g-notme').onclick=()=>{if(typeof ybsLogoutPending==='function'&&ybsLogoutPending($('g-whotext')))return;teacherLogin=false;closeAccount();return client.logout().catch(problem);};
 confirm.onclick=()=>begin();
 reread.onclick=()=>{personKey='';return refresh().catch(problem);};
 restart.onclick=()=>client.state().profile?.owner?teacher(round):begin(true);
 retry.onclick=async()=>{
  if(retry.disabled)return;
  retry.disabled=true;
  const g=generation;
  // 手動與背景重試都由 stateChanged 接回條；再呼叫 app.retry 會送出剛載好的空白題。
  try{await client.retry();}catch(error){if(current(g))problem(error);}
  finally{retry.disabled=false;}
 };
 unsubscribe=client.subscribe(stateChanged);
 lock.querySelector('button').onclick=()=>{teacherLogin=true;lock.hidden=true;gate.hidden=false;main.hidden=true;login.hidden=false;identityBox.hidden=true;login.querySelector('[data-teacher-login]')?.focus();};
 disposePrevious=()=>{alive=false;controller.abort();unsubscribe?.();clear();};
 const loginClient={...client,login:async(...args)=>{manualLogin=true;try{return await client.login(...args);}finally{manualLogin=false;}}};
 try{await identityStep(()=>mountLogin({client:loginClient,host:login,oldlook:true,onTrial:()=>enterTrial({client,cfg})}));
  await identityStep(()=>client.restore({recoverPending:true}));assertIdentity(client.state());if(identityLoading?.finish())stateChanged(client.state());}catch(error){identityLoading?.failed();login.append(Object.assign(document.createElement('p'),{textContent:identityMessage(error),role:'alert'}));}
 const focus=()=>{
  if(identityLoading?.active||identityLoading?.failedState)return;
  if(blocked()||!client.state().profile||client.state().profile.owner||Date.now()-lastRefresh<60000)return;
  return readWork??=refresh().catch(problem).finally(()=>{readWork=null;});
 };
 const recover=()=>{if(identityLoading?.active||identityLoading?.failedState||teacherLogin)return;return (client.recover?client.recover({refresh:focus}):Promise.resolve(focus())).catch(problem);};
 listen(window,'focus',recover);listen(document,'visibilitychange',()=>{if(document.visibilityState==='visible')recover();});
 listen(window,'pagehide',()=>clear());listen(window,'pageshow',event=>{if(event.persisted)(client.recover?client.recover({restore:true}):client.restore()).catch(problem);});
 return {get activity(){return app;},dispose:disposePrevious};
}
