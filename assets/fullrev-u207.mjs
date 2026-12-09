// Formal entry: the existing shell owns all four rounds, tickets and browser drafts.
import {personalView,renderSource,node} from '../shared/activities/u2-07/view.mjs?v=82adaaadcb8a916791da20f42ca419b85cb55d0ae6b99e18b9ebefdefdc2ee56';
import {mountStudentActivity} from '../shared/activities/u2-07/student-flow.mjs?v=82adaaadcb8a916791da20f42ca419b85cb55d0ae6b99e18b9ebefdefdc2ee56';
import {createV4Api,LESSONS} from '../shared/activities/u2-07/cooperation-api.mjs?v=82adaaadcb8a916791da20f42ca419b85cb55d0ae6b99e18b9ebefdefdc2ee56';
import {mountV4Student} from '../shared/activities/u2-07/v4-student.mjs?v=82adaaadcb8a916791da20f42ca419b85cb55d0ae6b99e18b9ebefdefdc2ee56';
import {CORE_ROUNDS} from '../shared/activities/u2-07/presentation.mjs?v=82adaaadcb8a916791da20f42ca419b85cb55d0ae6b99e18b9ebefdefdc2ee56';
import {materialURL,HINT_EXAMPLES} from '../shared/activities/u2-07/materials.mjs?v=82adaaadcb8a916791da20f42ca419b85cb55d0ae6b99e18b9ebefdefdc2ee56';
import {validateCoreQuestion,createFormalIdentity} from './u207-formal-adapter.mjs?v=82adaaadcb8a916791da20f42ca419b85cb55d0ae6b99e18b9ebefdefdc2ee56';

// profile.owner is set only after the client's course-owner verification.
export function mountU207ManagementLink({host,client}){
 const link=node('a','開啟分組管理');link.href='/115-g9/u2-07/projection/';link.className='btn';link.hidden=true;
 host.append(link);
 const update=state=>{link.hidden=state.profile?.owner!==true;};
 update(client.state());const unsubscribe=client.subscribe(update);
 return {dispose(){unsubscribe();link.remove();}};
}

export async function prepareU207({client,cfg,workerOrigin,getCompleted=()=>[],fetcher=globalThis.fetch,onComplete=()=>{},managementHost}){
 const response=await fetcher(materialURL('materials/manifest.json'),{cache:'no-store'});
 if(!response.ok)throw Error('u207_media_unavailable');
 const manifest=await response.json(),legacyRender=cfg.renderQuestion;
 if(managementHost)mountU207ManagementLink({host:managementHost,client});
 cfg.rounds=cfg.rounds.map((r,i)=>i<2?{...r,...CORE_ROUNDS[i]}:r);
 cfg.renderHintExample=(host,round)=>{
  const example=HINT_EXAMPLES[round===0?'conversion':'compression'];example.explanation.split('\n').forEach(text=>host.append(node('p',text)));
  if(example.image)renderSource(host,example.image,manifest);
 };
 cfg.renderQuestion=(question,host,api={})=>{
  if(question?.data?.mode!=='u207-core-v1'){
   if(host.dataset.round==='0'||host.dataset.round==='1')throw Error('u207_projection_required');
   return legacyRender(question,host,api);
  }
  host.dataset.questionType=question.type;host.dataset.slot=question.slot;
  const instance=validateCoreQuestion(question,host.dataset.round===undefined?undefined:Number(host.dataset.round)),h=personalView(instance,host,{...api,manifest});
  host.querySelector('.u207-data-badge').textContent=`第 ${question.slot+1}／2 份資料`;
  return {...h,get:()=>({schema:1,datasetToken:question.data.datasetToken,ops:[],input:h.get()}),draft:()=>h.draft(),
   applyTeacherSolution(answer){h.restoreDraft(answer.input);return true;}};
 };
 let mounted=null,scope='',revision=0,currentIdentity=null,currentProvider='',v4=false;
 function ready(){const p=client.state().profile;return !!mounted&&p?.uid===currentIdentity?.uid&&p?.provider===currentProvider&&!p.owner;}
 function update(){mounted?.updateSummary();}
 function clear(){revision++;v4=false;mounted?.identityChanged();mounted=null;scope='';currentIdentity=null;currentProvider='';}
 async function mountLesson(host,person){
  const profile=client.state().profile;
  if(!profile||profile.owner)return;
  const initial=JSON.stringify([profile.uid,profile.provider,person,client.state().snapshot?.controlVersions]);
  if(scope===initial)return;
  clear();scope=initial;const g=revision;
  const context=await client.context(9,0);
  if(g!==revision||client.state().profile?.uid!==profile.uid)return;
  const identity=createFormalIdentity(client,context,person);currentIdentity=identity;currentProvider=profile.provider;
  const getIdentity=()=>client.state().profile?.uid===identity.uid&&client.state().profile?.provider===profile.provider?currentIdentity:null;
  if(!identity.guest&&LESSONS[identity.cls]){
   v4=true;
   const api=createV4Api({workerOrigin,getIdentity,getToken:async()=>{
    const session=await client.session();return session.auth.currentUser?.getIdToken();}});
   const ui=await mountV4Student({host,api,lessonId:LESSONS[identity.cls],manifest});
   if(g!==revision){ui.dispose();return;}mounted=ui;return;
  }
  const ui=await mountStudentActivity({host,identity,getIdentity,manifest,onComplete,
   personal:{start:()=>{throw Error('use_formal_shell');},answer:()=>{throw Error('use_formal_shell');},summary:()=>{
    const completed=getCompleted();return `今天進度 ${completed.filter(r=>r<2).length}／2；全活動進度 ${completed.length}／4。`+
     (identity.guest?'訪客紀錄仍要請老師確認。':'請依畫面顯示的完成紀錄接著做。');
   }}});
  if(g!==revision){ui.dispose();return;}
  mounted=ui;
  // Keep the reviewed navigator and completion action. Replace only its
  // personal controls with a bridge to the existing four-round formal shell.
  const section=title=>[...host.querySelectorAll('section')].find(s=>s.firstElementChild?.textContent===title);
  const personal=section('我的個人檢核'),summary=section('我的完成狀態');
  if(!personal||!summary){clear();throw Error('u207_lesson_contract_changed');}
  const go=node('button','前往個人任務');go.type='button';go.onclick=()=>{
   const stage=document.querySelector('#stage');stage?.scrollIntoView({block:'start'});
   stage?.querySelector('button,input,select')?.focus();
  };
  personal.replaceChildren(node('h2','我的個人檢核'),node('p','今天要完成前兩關，每關答對兩份不同資料。重新整理後，請看畫面顯示的完成份數，接著做。'),go);
  update();
  const note=document.createElement('p');note.textContent='請選下方關卡。完成前兩關時，今天進度是 2／2；全活動進度是 2／4。第 3、4 關之後再做。';personal.append(note);
 }
 return {mountLesson,clear,update,ready,v4:()=>v4,completed:()=>mounted?.state()?.finished===true};
}
