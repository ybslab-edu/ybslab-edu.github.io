import {createBrowserClient} from './fullrev-client.mjs?v=5fc3df686206b94cdec3cd13e84cf2783466272a85f1ccbddb4c268d73e3ec83';
import {createV4Api,LESSONS} from '../shared/activities/u2-07/cooperation-api.mjs?v=5fc3df686206b94cdec3cd13e84cf2783466272a85f1ccbddb4c268d73e3ec83';
import {node,button,select} from '../shared/activities/u2-07/view.mjs?v=5fc3df686206b94cdec3cd13e84cf2783466272a85f1ccbddb4c268d73e3ec83';
import {V4,V4_TOPICS,V4_LABELS,fieldLabel} from '../shared/activities/u2-07/v4-materials.mjs?v=5fc3df686206b94cdec3cd13e84cf2783466272a85f1ccbddb4c268d73e3ec83';
import {v4Message} from '../shared/activities/u2-07/v4-student.mjs?v=5fc3df686206b94cdec3cd13e84cf2783466272a85f1ccbddb4c268d73e3ec83';
export async function mountV4Teacher({host,client,workerOrigin,api}){
 host.classList.add('u207-v4','v4-projection');
 let data=null,busy=false,revision=0;
 const lesson=select('投影班級',Object.entries(LESSONS).map(([cls,id])=>({value:id,label:cls+' 班'})));lesson.field.value=LESSONS[922];
 const status=node('p');status.setAttribute('role','status');const board=node('div');board.className='v4-board';
 api||=createV4Api({workerOrigin,getIdentity:()=>client.state().profile,getToken:async()=>{
  const session=await client.session();return session.auth.currentUser?.getIdToken();}});
 async function refresh(body){
  if(busy)return;busy=true;const g=revision,lessonId=lesson.field.value;
  const controls=[...host.querySelectorAll('button,input,select')];controls.forEach(c=>c.disabled=true);
  try{const value=await api(lessonId,'teacher',body,true);if(g!==revision)return;data=value;draw();status.textContent=body?'操作完成。':'已更新。';}
  catch(e){if(g===revision)status.textContent=v4Message(e);}
  finally{busy=false;controls.forEach(c=>c.disabled=false);}
 }
 function draw(){
  board.replaceChildren();if(!data)return;
  for(const [i,g]of data.groups.entries()){
   const card=node('section');card.className='v4-projection-group';card.dataset.group=g.groupId;
   card.append(node('h2',`第 ${i+1} 組`),node('h3',V4_TOPICS[i][0]),node('p',`${g.members.filter(m=>m.completed).length}／${g.members.length} 人完成個人任務`),node('p',`團體任務：${g.unlocked?'已解鎖':'等待全組完成'}${g.manual?'（老師手動）':''}`));
   const list=node('ul');for(const m of g.members)list.append(node('li',`${m.seat} 號：${m.completed?'已完成 100 分':'未完成'}（${m.attempts} 次檢核）`));card.append(list);
   if(g.artifact){
    card.append(node('p',g.artifact.correct?`判斷正確；完成排名：第 ${g.rank} 名`:'判斷待修正'),node('p',g.artifact.reasonText),node('p',Object.entries(g.artifact.result).map(([k,v])=>`${fieldLabel(k)}：${V4_LABELS[v]||v}`).join('；')),node('p',`送出者：${g.artifact.submittedSeat} 號`));
   }else card.append(node('p','尚未送出成果'));
   if(!g.unlocked)card.append(button('手動解鎖第 '+(i+1)+' 組',()=>refresh({version:V4,action:'unlock',groupId:g.groupId})));
   if(g.members.length){
    const member=select('移組學生（第 '+(i+1)+' 組）',g.members.map(m=>({value:m.subject,label:m.seat+' 號'}))),target=select('移至組別（第 '+(i+1)+' 組）',data.groups.filter(t=>t.groupId!==g.groupId).map(t=>({value:t.groupId,label:'第 '+t.groupId.slice(1)+' 組（'+t.members.length+' 人）'})));
    card.append(member.wrap,target.wrap,button('確認移組（第 '+(i+1)+' 組）',()=>refresh({version:V4,action:'move',groupId:target.field.value,subject:member.field.value})));
   }
   board.append(card);
  }
 }
 const login=button('教師登入／重新驗證',()=>client.login('owner').catch(e=>status.textContent=v4Message(e))),logout=button('登出',()=>client.logout().catch(e=>status.textContent=v4Message(e)));
 host.append(node('h1','問卷成果展・六組投影'),node('p','移組會清除兩組的團體成果。'),login,logout,lesson.wrap,button('更新',()=>refresh()),status,board);
 lesson.field.onchange=()=>{revision++;data=null;board.replaceChildren();status.textContent='請按更新讀取這一班。';};
 let signedIn=false;
 const unsubscribe=client.subscribe(state=>{if(!state.profile?.owner){signedIn=false;revision++;data=null;board.replaceChildren();status.textContent='請以課程擁有者教師身分登入。';}
  else if(!signedIn){signedIn=true;if(!data)status.textContent='已登入教師帳號，請按更新。';}});
 return {refresh,dispose(){revision++;unsubscribe();host.replaceChildren();}};
}
export async function mountV4Projection(config){
 const client=await createBrowserClient(config);
 await mountV4Teacher({host:document.querySelector('main'),client,workerOrigin:config.workerOrigin});
 await client.restore();
}
