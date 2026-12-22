import {identityMessage,identityStep,identityReady,assertIdentity} from './fullrev-identity.mjs?v=e890562e05a18ab83ad1de50496d24ea5e05410f19bf22d4e37673137c0eb276';
import {createBrowserClient} from './fullrev-client.mjs?v=e890562e05a18ab83ad1de50496d24ea5e05410f19bf22d4e37673137c0eb276';
import {mountTeacherRemember} from './fullrev-account-session.mjs?v=e890562e05a18ab83ad1de50496d24ea5e05410f19bf22d4e37673137c0eb276';
import {createV4Api,LESSONS} from '../shared/activities/u2-07/cooperation-api.mjs?v=e890562e05a18ab83ad1de50496d24ea5e05410f19bf22d4e37673137c0eb276';
import {node,button,select} from '../shared/activities/u2-07/view.mjs?v=e890562e05a18ab83ad1de50496d24ea5e05410f19bf22d4e37673137c0eb276';
import {V4,V4_ROLES,V4_TOPICS,V4_GROUP_SCHEMA,v4ArtifactLines,v4Sources} from '../shared/activities/u2-07/v4-materials.mjs?v=e890562e05a18ab83ad1de50496d24ea5e05410f19bf22d4e37673137c0eb276';
import {v4Message,renderV4Source} from '../shared/activities/u2-07/v4-student.mjs?v=e890562e05a18ab83ad1de50496d24ea5e05410f19bf22d4e37673137c0eb276';
import {materialURL} from '../shared/activities/u2-07/materials.mjs?v=e890562e05a18ab83ad1de50496d24ea5e05410f19bf22d4e37673137c0eb276';
export async function mountV4Teacher({host,client,workerOrigin,api,manifest}){
 host.classList.add('u207-v4','v4-projection');
 let data=null,busy=false,revision=0,broadcast=false,page=0;
 const lesson=select('投影班級',Object.entries(LESSONS).map(([cls,id])=>({value:id,label:cls+' 班'})));lesson.field.value=LESSONS[922];
 const status=node('p','載入中…');status.setAttribute('role','status');const board=node('div');board.className='v4-board';
 api||=createV4Api({workerOrigin,getIdentity:()=>client.state().profile,getToken:async()=>{
  const session=await client.session();return session.auth.currentUser?.getIdToken();}});
 async function refresh(body){
  if(busy)return;busy=true;const g=revision,lessonId=lesson.field.value;
  const controls=[...host.querySelectorAll('button,input,select')];controls.forEach(c=>c.disabled=true);
  try{const value=await api(lessonId,'teacher',body,true);if(g!==revision)return;data=value;draw();status.textContent=body?'操作完成。':'已更新。';}
  catch(e){if(g===revision){status.textContent=v4Message(e);if(e?.code==='reauth_required')signin.hidden=login.hidden=false;}}
  finally{busy=false;controls.forEach(c=>c.disabled=false);}
 }
 function go(i){if(!data?.groups.length)return;const n=data.groups.length;page=(i+n)%n;draw();board.scrollIntoView?.({block:'start'});}
 function drawBroadcast(){
  const n=data.groups.length;if(!n)return;page=Math.min(page,n-1);
  const nav=node('nav');nav.className='v4-broadcast-nav';nav.setAttribute('aria-label','切換組別');
  nav.append(button('← 上一組',()=>go(page-1)));
  data.groups.forEach((_,i)=>{const b=button(`第 ${i+1} 組`,()=>go(i));if(i===page)b.setAttribute('aria-current','true');nav.append(b);});
  nav.append(button('下一組 →',()=>go(page+1)));
  const i=page,g=data.groups[i],sec=node('section');sec.className='v4-broadcast-group';sec.dataset.group=g.groupId;
  sec.append(node('h2',`第 ${i+1} 組：${V4_TOPICS[i][0]}`));
  const q=node('p',V4_TOPICS[i][1]);q.className='v4-projection-question';sec.append(q);
  const evidence=node('div');evidence.className='v4-evidence v4-compare';
  for(const role of ['source','check']){
   try{if(!manifest)throw Error('manifest');v4Sources(g.groupId,role).forEach(source=>renderV4Source(evidence,source,manifest));}
   catch{evidence.append(node('p',(role==='source'?'A':'B')+' 卡資料讀取失敗，請重新整理頁面。'));}
  }
  sec.append(evidence);
  const answer=node('div');answer.className='v4-broadcast-answer';
  answer.append(node('h3','這組的回答'),node('p',`${g.members.filter(m=>m.completed).length}／${g.members.length} 人完成個人六題；團體任務：${g.unlocked?'可以開始':'等待全組完成個人六題'}`));
  if(g.artifact){
   answer.append(...v4ArtifactLines(g.groupId,g.artifact).map(line=>node('p',line)));
  }else answer.append(node('p','尚未送出小組答案'));
  sec.append(answer);board.append(nav,sec);
 }
 function draw(){
  board.replaceChildren();if(!data)return;
  if(broadcast){drawBroadcast();return;}
  for(const [i,g]of data.groups.entries()){
   const card=node('section');card.className='v4-projection-group';card.dataset.group=g.groupId;
   card.append(node('h2',`第 ${i+1} 組`),node('h3',V4_TOPICS[i][0]));
   card.append(node('p',`${g.members.filter(m=>m.completed).length}／${g.members.length} 人完成個人六題`),node('p',`團體任務：${g.unlocked?'可以開始':'等待全組完成個人六題'}${g.manual?'（老師手動）':''}`));
   {const list=node('ul');for(const m of g.members)list.append(node('li',`${m.seat} 號・${V4_ROLES.find(r=>r.value===m.role)?.label||'角色待確認'}：${m.completed?'已完成 100 分':'未完成'}（${m.attempts} 次作答）`));card.append(list);}
   if(g.artifact){
    const current=g.artifact.artifactSchema===V4_GROUP_SCHEMA;
    card.append(node('p',current&&g.artifact.correct?`答案與位置通過的順序：第 ${g.rank} 名；理由待老師確認`:'答案或資料位置還需檢查'),
     ...v4ArtifactLines(g.groupId,g.artifact).map(line=>node('p',line)));
    card.append(node('p',`送出者：${g.artifact.submittedSeat} 號`));
   }else card.append(node('p','尚未送出小組答案'));
   if(!g.unlocked)card.append(button('手動解鎖第 '+(i+1)+' 組',()=>refresh({version:V4,action:'unlock',groupId:g.groupId})));
   if(g.members.length){
    const member=select('移組學生（第 '+(i+1)+' 組）',g.members.map(m=>({value:m.subject,label:m.seat+' 號'}))),target=select('移至組別（第 '+(i+1)+' 組）',data.groups.filter(t=>t.groupId!==g.groupId).map(t=>({value:t.groupId,label:'第 '+t.groupId.slice(1)+' 組（'+t.members.length+' 人）'})));
    card.append(member.wrap,target.wrap,button('確認移組（第 '+(i+1)+' 組）',()=>refresh({version:V4,action:'move',groupId:target.field.value,subject:member.field.value})));
   }
   board.append(card);
  }
 }
 const signin=node('section'),remember=mountTeacherRemember({client,host:signin});
 const login=button('教師登入／重新驗證',()=>client.login('owner',undefined,undefined,{rememberTeacher:remember.checked}).catch(e=>status.textContent=v4Message(e))),logout=button('登出',()=>client.logout().catch(e=>status.textContent=v4Message(e)));
 const note=node('p','移組會清除兩組的團體成果。');
 const mode=button('開啟廣播模式',()=>{broadcast=!broadcast;mode.textContent=broadcast?'關閉廣播模式':'開啟廣播模式';mode.setAttribute('aria-pressed',String(broadcast));host.classList.toggle('v4-broadcast',broadcast);note.hidden=broadcast;signin.hidden=login.hidden=broadcast||!!client.state().profile?.owner;logout.hidden=broadcast||!client.state().profile?.owner;draw();});mode.setAttribute('aria-pressed','false');
 const controls=node('section');controls.className='v4-projection-controls';controls.hidden=true;controls.append(note,signin,login,logout,lesson.wrap,button('更新',()=>refresh()),mode,board);
 host.append(node('h1','問卷成果展・六組投影'),status,controls);
 lesson.field.onchange=()=>{revision++;data=null;board.replaceChildren();status.textContent='請按更新讀取這一班。';};
 const onKey=e=>{if(!broadcast||!data||e.target?.closest?.('input,select,textarea'))return;
  if(['ArrowRight','PageDown'].includes(e.key)){e.preventDefault();go(page+1);}else if(['ArrowLeft','PageUp'].includes(e.key)){e.preventDefault();go(page-1);}};
 host.ownerDocument?.addEventListener?.('keydown',onKey);
 let signedIn=false,restoring=true,restoreError;
 const renderIdentity=state=>{signin.hidden=login.hidden=!!state.profile?.owner;logout.hidden=!state.profile?.owner;controls.hidden=false;if(!state.profile?.owner){signedIn=false;revision++;data=null;board.replaceChildren();status.textContent='請以課程擁有者教師身分登入。';}
  else if(!signedIn){signedIn=true;if(!data)status.textContent='已登入教師帳號，請按更新。';}};
 const unsubscribe=client.subscribe(state=>{if(!restoring&&(!state.profile||identityReady(state)))renderIdentity(state);});
 try{const state=client.state(),p=state.profile;if(!p?.provider||typeof p.owner!=='boolean'||['idle','signed-out','stale'].includes(state.status))await identityStep(()=>client.restore?.());assertIdentity(client.state());}catch(e){restoreError=e;}
 finally{restoring=false;renderIdentity(restoreError?{profile:null}:client.state());if(restoreError)status.textContent=identityMessage(restoreError);}
 return {refresh,dispose(){revision++;unsubscribe();host.ownerDocument?.removeEventListener?.('keydown',onKey);host.replaceChildren();}};
}
export async function mountV4Projection(config){
 const host=document.querySelector('main');host.replaceChildren(node('p','載入中…'));
 let client;try{client=await identityStep(()=>createBrowserClient(config));}catch(e){host.replaceChildren(node('p','登入服務載入失敗，請重新整理。'));return;}
 let manifest=null;const controller=new AbortController();
 try{manifest=await identityStep(async()=>{
  const r=await fetch(materialURL('materials/manifest.json'),{cache:'no-store',signal:controller.signal});
  return r.ok?await r.json():null;
 });}catch{controller.abort();}
 host.replaceChildren();
 await mountV4Teacher({host,client,workerOrigin:config.workerOrigin,manifest});
}
