// Formal entry: the existing shell owns all four rounds, tickets and browser drafts.
import {personalView,renderSource,node} from '../shared/activities/u2-07/view.mjs?v=29736d18c777cb26a6e3607bc1edcc2f4fd15623cf4e1a7383430df012ee2589';
import {mountStudentActivity} from '../shared/activities/u2-07/student-flow.mjs?v=29736d18c777cb26a6e3607bc1edcc2f4fd15623cf4e1a7383430df012ee2589';
import {CORE_ROUNDS} from '../shared/activities/u2-07/presentation.mjs?v=29736d18c777cb26a6e3607bc1edcc2f4fd15623cf4e1a7383430df012ee2589';
import {materialURL,HINT_EXAMPLES} from '../shared/activities/u2-07/materials.mjs?v=29736d18c777cb26a6e3607bc1edcc2f4fd15623cf4e1a7383430df012ee2589';
import {createCooperationApi,LESSONS} from '../shared/activities/u2-07/cooperation-api.mjs?v=29736d18c777cb26a6e3607bc1edcc2f4fd15623cf4e1a7383430df012ee2589';
import {validateCoreQuestion,createFormalIdentity} from './u207-formal-adapter.mjs?v=29736d18c777cb26a6e3607bc1edcc2f4fd15623cf4e1a7383430df012ee2589';

export async function prepareU207({client,cfg,workerOrigin,getCompleted=()=>[],fetcher=globalThis.fetch,onComplete=()=>{}}){
 const response=await fetcher(materialURL('materials/manifest.json'),{cache:'no-store'});
 if(!response.ok)throw Error('u207_media_unavailable');
 const manifest=await response.json(),legacyRender=cfg.renderQuestion;
 cfg.rounds=cfg.rounds.map((r,i)=>i<2?{...r,...CORE_ROUNDS[i]}:r);
 cfg.renderHintExample=(host,round)=>{
  const example=HINT_EXAMPLES[round===0?'conversion':'compression'];host.append(node('p',example.explanation));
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
 let mounted=null,scope='',revision=0,currentIdentity=null,currentProvider='';
 function ready(){const p=client.state().profile;return !!mounted&&p?.uid===currentIdentity?.uid&&p?.provider===currentProvider&&!p.owner;}
 function update(){mounted?.updateSummary();}
 function clear(){revision++;mounted?.identityChanged();mounted=null;scope='';currentIdentity=null;currentProvider='';}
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
  const cooperative=!identity.guest&&identity.project==='ybs-lab'&&!!LESSONS[identity.cls];
  const rawCooperation=cooperative?createCooperationApi({workerOrigin,getIdentity,fetcher,getToken:async()=>{
   const firebase=await client.session();
   if(getIdentity()!==identity||firebase.app?.options?.projectId!==identity.project||firebase.auth.currentUser?.uid!==identity.uid)throw Error('identity-changed');
   const token=await firebase.auth.currentUser.getIdToken();
   if(getIdentity()!==identity)throw Error('identity-changed');return token;
  }}):null;
  const cooperation=rawCooperation?{...rawCooperation,context:async(...args)=>{
   const c=await rawCooperation.context(...args);
   if(Object.keys(identity.versions).some(k=>c[k]!==identity.versions[k]))throw Object.assign(Error('content_changed'),{code:'content_changed',status:409});
   return c;
  }}:null;
  const ui=await mountStudentActivity({host,identity,getIdentity,manifest,cooperation,
   mode:cooperative?'cooperative':'individual',onComplete,
   personal:{start:()=>{throw Error('use_formal_shell');},answer:()=>{throw Error('use_formal_shell');},summary:()=>{
    const completed=getCompleted();return `核心 ${completed.filter(r=>r<2).length}／2；整個活動 ${completed.length}／4。`+
     (identity.guest?'訪客回條仍待老師核對。':'以正式讀回的紀錄為準。');
   }}});
  if(g!==revision){ui.dispose();return;}
  mounted=ui;
  // Keep the reviewed navigator and completion action. Replace only its
  // personal controls with a bridge to the existing four-round formal shell.
  const section=title=>[...host.querySelectorAll('section')].find(s=>s.firstElementChild?.textContent===title);
  const personal=section('我的個人檢核'),summary=section('我的完成狀態');
  if(!personal||!summary){clear();throw Error('u207_lesson_contract_changed');}
  const go=node('button','前往個人檢核');go.type='button';go.onclick=()=>{
   const stage=document.querySelector('#stage');stage?.scrollIntoView({block:'start'});
   stage?.querySelector('button,input,select')?.focus();
  };
  personal.replaceChildren(node('h2','我的個人檢核'),node('p','每關各有兩份不同資料。使用下方四關入口，重整後請依讀回的份數續作。'),go);
  update();
  const note=document.createElement('p');note.textContent='個人檢核請選下方關卡。課內核心為前兩關，核心 2／2 時整個活動仍是 2／4；延伸關卡留待另節安排。';personal.append(note);
 }
 return {mountLesson,clear,update,ready,completed:()=>mounted?.state().finished===true};
}
