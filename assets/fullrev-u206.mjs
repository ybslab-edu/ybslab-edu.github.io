// Release chrome uses the existing client, login form and effective XP projection.
// Teaching DOM, interactions and Worker protocol are shared with the accepted kit.
import {mountWorkerActivity} from './dualsite-u206-worker.mjs?v=f9c9617b14ce89af387802e55d7cdf30a6bb86829a8c4c3390894e4975c20f98';
import {growth} from './fullrev-progress.mjs?v=f9c9617b14ce89af387802e55d7cdf30a6bb86829a8c4c3390894e4975c20f98';
import {resetLoginForms,GUEST_PENDING} from './fullrev-guest.mjs?v=f9c9617b14ce89af387802e55d7cdf30a6bb86829a8c4c3390894e4975c20f98';
import {openTeacherQuestion,mountTeacherQuestion} from './fullrev-teacher-view.mjs?v=f9c9617b14ce89af387802e55d7cdf30a6bb86829a8c4c3390894e4975c20f98';
import {CONFIG,ROUNDS} from '../shared/activities/u2-06/presentation.mjs?v=f9c9617b14ce89af387802e55d7cdf30a6bb86829a8c4c3390894e4975c20f98';
import {teachingHTML,learningHeaderHTML} from '../shared/activity-shell.mjs?v=f9c9617b14ce89af387802e55d7cdf30a6bb86829a8c4c3390894e4975c20f98';
import {shellCreateRoundFlow} from '../shared/activity-flow.mjs?v=f9c9617b14ce89af387802e55d7cdf30a6bb86829a8c4c3390894e4975c20f98';
import {validateProjection} from '../shared/activities/u2-06/submission.mjs?v=f9c9617b14ce89af387802e55d7cdf30a6bb86829a8c4c3390894e4975c20f98';
import {examplePreview} from '../shared/activities/u2-06/preview.mjs?v=f9c9617b14ce89af387802e55d7cdf30a6bb86829a8c4c3390894e4975c20f98';

let disposePrevious;
export async function mountReleaseActivity({client:promise,cfg,mountLogin,xpCore,explain,explainTeacher=explain,header,main,gate,login,identityBox,lock,scheduleLocked,closeAccount}){
 disposePrevious?.();
 const $=id=>header.querySelector('#'+id)||identityBox.querySelector('#'+id);
 const footer=main.querySelector('.foot');
 main.className='';main.replaceChildren();header.id='account-header';
 // Both teaching headers use an isolated layer at 6; the account menu stays above them.
 header.style.zIndex='7';
 for(const child of [...header.children])if(!child.matches('.header-bar,.upload-status,#activity-tools'))child.remove();
 const status=$('sync'),retry=$('b-retry'),tools=$('activity-tools'),confirm=$('g-isme');
 const reread=document.createElement('button');reread.type='button';reread.className='btn';reread.textContent='重新讀取';identityBox.append(reread);
 const restart=document.createElement('button');restart.type='button';restart.className='linkbtn';restart.textContent='重新開始';tools.append(restart);
 const controller=new AbortController(),listen=(target,type,fn)=>target.addEventListener(type,fn,{signal:controller.signal});
 let client,app=null,generation=0,identity='',round=0,confirmed=null,read=0,readWork=null,lastRefresh=-Infinity,alive=true,unsubscribe,wasPending=false;
 const catalog=()=>typeof ACTIVITIES==='undefined'?[]:ACTIVITIES.filter(a=>a.course===cfg.course).map(a=>({...a,openedAt:typeof activityOpenAt==='function'?activityOpenAt(a):a.openedAt}));
 const current=g=>alive&&g===generation;
 const roundKey=()=>`ybs:fullrev:round:${client.project}:${cfg.course}:8:${client.state().profile?.uid}`;
 const say=message=>{status.textContent=message;status.hidden=!message;};
 const problem=error=>say(client?.state().profile?.owner?explainTeacher(error):explain(error,{...client?.state(),answerState:client?.state().pending?'saved':app?.handle?'page':undefined}));
 function clear(){
  generation++;read++;app?.dispose();app=null;confirmed=null;readWork=null;identity='';wasPending=false;
  header.parentElement.hidden=true;main.replaceChildren();main.hidden=true;gate.hidden=false;login.hidden=false;identityBox.hidden=true;
  $('xp-header').hidden=true;resetLoginForms(login);closeAccount();
 }
 function blocked(){
  if(client.state().profile?.owner||!scheduleLocked()){lock.hidden=true;return false;}
  clear();lock.hidden=false;gate.hidden=true;say('');return true;
 }
 function renderXP(result){
  $('xp-header').hidden=result.totalXP===null;$('xp-level').textContent='Lv '+result.level+' ';
  const title=document.createElement('span');title.className='xp-wide';title.textContent=result.title;$('xp-level').append(title);
  $('xp-total').textContent=result.totalXP+' XP';$('xp-progress').hidden=false;$('xp-progress').value=result.progress;
  $('xp-next').textContent=result.next===null?'已達最高等級':'下一級還差 '+result.remaining+' XP';
 }
 async function refresh(fresh){
  const g=generation,n=++read,profile=client.state().profile;if(!profile||profile.owner)return null;
  try{
   const xp=await xpCore();
   const result=profile.provider==='anonymous'?client.guestGrowth({activities:catalog(),xp}):growth(fresh||await client.progress({activities:catalog()}),{project:client.project,course:cfg.course,subject:client.state().snapshot?.subject,provider:profile.provider,activities:catalog()},xp);
   if(!current(g)||n!==read)return null;
   confirmed=result.state==='confirmed'||result.reason==='guest-xp-policy-pending'||profile.provider==='anonymous'&&result.state==='local'?result:null;
   if(!confirmed){$('xp-header').hidden=true;app?.setCompleted([]);confirm.hidden=true;throw Object.assign(Error('read-model-pending'),{code:result.reason||'read-model-pending'});}
   renderXP(confirmed);app?.setCompleted(completed());confirm.hidden=false;lastRefresh=Date.now();return confirmed;
  }catch(error){if(current(g)&&n===read){confirmed=null;$('xp-header').hidden=true;app?.setCompleted([]);confirm.hidden=true;problem(error);}throw error;}
 }
 const completed=()=>confirmed?.records?.filter(r=>r.activity===8&&r.provider!=='anonymous').map(r=>r.round)||[];
 async function begin(){
  if(blocked()||!client.state().profile||client.state().profile.owner)return;
  const g=++generation;app?.dispose();app=null;gate.hidden=true;main.hidden=false;
  const host=document.createElement('div');main.replaceChildren(host);
  try{
   const mounted=await mountWorkerActivity({host,client,initialRound:round,completed:completed(),onError:error=>{if(current(g))problem(error);},
    onRound:value=>{round=value;try{sessionStorage.setItem(roundKey(),String(value));}catch{}},
    confirmCompletion:async (finished,value)=>{
     const result=await refresh(client.state().snapshot);
     if(!current(g)||!result||client.state().profile.provider!=='anonymous'&&!completed().includes(finished))throw Object.assign(Error('read-model-pending'),{code:'read-model-pending'});
     say(client.state().profile.provider==='anonymous'?GUEST_PENDING:'✓ 紀錄已上傳給老師');
    }});
   if(!current(g)){mounted.dispose();return;}app=mounted;host.append(footer);
  }catch(error){if(current(g))problem(error);}
 }
 async function teacher(value=round){
  round=value;const g=++generation;app?.dispose();app=null;gate.hidden=true;main.hidden=false;
  const host=document.createElement('div');host.className='wrap';main.replaceChildren(host);
  const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  host.innerHTML='<header class="top">'+learningHeaderHTML(CONFIG,esc)+'</header>'+teachingHTML;
  const $=id=>host.querySelector('#'+id),flow={cfg:CONFIG,R:ROUNDS,$,esc,ri:round,teacher:true,done:new Set(),load:teacher};
  const {renderRounds}=shellCreateRoundFlow(flow);renderRounds();
  $('b-send').hidden=$('b-hint').hidden=$('answer-status').hidden=$('streak').hidden=$('hint-ladder').hidden=true;
  $('round-status').textContent='教師示範，不送出成績。';
  try{
   const value=await openTeacherQuestion({client,activity:8,round,current:()=>current(g)});if(!value)return;
   const instance=validateProjection(value.question.data).instance;
   $('says').innerHTML=ROUNDS[round].instruction(instance);
   const handle=mountTeacherQuestion({host:$('stage'),value,onNew:()=>teacher(round),renderQuestion:(question,el,api)=>{
    const h=ROUNDS[round].view(instance,el,{...api,datasetToken:question.data.datasetToken,previewChart:examplePreview(value.solution.answer)});
    return {...h,applyTeacherSolution(answer){h.fill(answer);return true;}};
   }});
   app={dispose(){handle.dispose();host.remove();}};host.append(footer);say('教師示範，不送出成績。');
  }catch(error){if(current(g))problem(error);}
 }
 function stateChanged(state){
  if(!state.profile||state.status==='stale'||['binding-changed','context-changed'].includes(state.status)){clear();if(!state.profile||state.status==='stale')return;}
  if(blocked())return;
  const id=state.profile.uid+':'+state.profile.provider+':'+!!state.profile.owner;
  if(id!==identity){
   clear();header.parentElement.hidden=false;identity=id;round=0;
   const saved=client.savedRound?.(8);try{const n=saved??Number(sessionStorage.getItem(roundKey()));if(Number.isInteger(n)&&n>=0&&n<4)round=n;}catch{}
   $('who').textContent=state.profile.owner?'教師模式':state.profile.guest?state.profile.guest.cls+' 班 '+state.profile.guest.seat+' 號（待審）':'已登入';
   $('account-name').textContent=$('who').textContent;
   if(state.profile.owner){teacher(round);return;}
   if(state.profile.provider==='anonymous'){begin();refresh().catch(problem);}
   else{
    login.hidden=true;identityBox.hidden=false;confirm.hidden=true;$('g-whotext').textContent='正在確認你的身分…';
    const g=generation;refresh().then(()=>{if(current(g))$('g-whotext').textContent='已登入，準備好開始了嗎？';}).catch(problem);
   }
  }
  retry.hidden=!state.pending;
  if(wasPending&&!state.pending&&typeof state.view?.correct==='boolean'){
   const mounted=app,g=generation;
   queueMicrotask(()=>{if(current(g)&&mounted&&app===mounted)mounted.retry().catch(problem);});
  }
  wasPending=state.pending;
  if(state.pending)say('上傳中，請稍候，答案已保留。');
  else if(state.status==='guest-pending')say(GUEST_PENDING);
  if(state.status==='restart-required'&&!state.view){app?.dispose();app=null;problem({code:'restart-required'});}
 }
 try{client=await promise;}catch(error){say(explain(error));return;}
 $('b-swap').onclick=$('b-logout').onclick=$('g-notme').onclick=()=>{closeAccount();return client.logout().catch(problem);};
 confirm.onclick=begin;
 reread.onclick=()=>refresh().catch(problem);
 restart.onclick=()=>client.state().profile?.owner?teacher(round):begin();
 retry.onclick=async()=>{try{await client.retry();if(app)await app.retry();else await begin();}catch(error){problem(error);}};
 unsubscribe=client.subscribe(stateChanged);
 lock.querySelector('button').onclick=()=>{lock.hidden=true;gate.hidden=false;main.hidden=true;login.hidden=false;identityBox.hidden=true;login.querySelector('[data-teacher-login]')?.focus();};
 disposePrevious=()=>{alive=false;controller.abort();unsubscribe?.();clear();};
 await mountLogin({client,host:login,oldlook:true});
 try{await client.restore();}catch(error){problem(error);}
 const focus=()=>{
  if(blocked()||!client.state().profile||client.state().profile.owner||Date.now()-lastRefresh<60000)return;
  readWork??=refresh().catch(problem).finally(()=>{readWork=null;});
 };
 listen(window,'focus',focus);listen(document,'visibilitychange',()=>{if(document.visibilityState==='visible')focus();});
 listen(window,'pagehide',()=>clear());listen(window,'pageshow',event=>{if(event.persisted)client.restore().catch(problem);});
 return {get activity(){return app;},dispose:disposePrevious};
}
