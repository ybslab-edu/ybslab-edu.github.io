import {node,button,select,renderSource,displayName} from './view.mjs?v=9d7334a6dd4e2d67222701faeae85b202e367212ece9386c5a5fecfb85ac557e';
import {cooperationMessage} from './cooperation-api.mjs?v=9d7334a6dd4e2d67222701faeae85b202e367212ece9386c5a5fecfb85ac557e';
import {V4,V4_ROLES,V4_TOPICS,V4_LABELS,fieldLabel,v4Sources} from './v4-materials.mjs?v=9d7334a6dd4e2d67222701faeae85b202e367212ece9386c5a5fecfb85ac557e';
const label=v=>V4_LABELS[v]||displayName(v);
export function v4Message(e){return ({group_locked:'選組後已鎖定；選錯請老師在投影頁移組。',group_full:'這組已滿 6 人，請選其他組。',role_locked:'團體任務已解鎖，角色已固定。',group_not_ready:'還有組員尚未完成個人任務，請更新小組狀態。',join_required:'請先選組與拼圖角色。',identity_changed:'班座已更新，請重新登入確認。',reauth_required:'教師驗證已逾 10 分鐘，請重新登入。',assignment_changed:'老師已調整組別，請按更新小組狀態後重新確認。'})[e?.code]||cooperationMessage(e);}
export async function mountV4Student({host,api,lessonId,manifest}){
 let state,disposed=false,busy=false;
 host.classList.add('u207-v4');
 const status=node('p');status.setAttribute('role','status');
 async function run(action,body){
  if(busy||disposed)return;busy=true;
  const controls=[...host.querySelectorAll('button,input,select,textarea')];controls.forEach(c=>c.disabled=true);
  try{const next=await api(lessonId,action,body);if(disposed)return;state=next;if(action!=='personal'||next.correct||next.personal?.score===100)render();
   if(action==='personal')status.textContent=next.correct?'三題正確，個人成績 100 分。':'還有題目需要核對；可以原題修正，不扣分。';
   else if(action==='artifact')status.textContent=next.group.artifact.correct?'判斷正確，成果已送出。':'成果已送出；判斷仍需核對，可以修改再送。';
  }catch(e){if(!disposed)status.textContent=v4Message(e);}
  finally{busy=false;if(!disposed)controls.forEach(c=>c.disabled=false);}
 }
 const field=(name,options)=>select(name,options.map(v=>({value:v,label:label(v)})));
 function render(){
  host.replaceChildren(status);
  status.textContent='';
  if(!state.member){
   const groups=select('組別',state.groups.map((g,i)=>({value:g.groupId,label:`第 ${i+1} 組：${V4_TOPICS[i][0]}`})));
   for(const option of groups.field.options)if(state.groups.find(g=>g.groupId===option.value)?.count>=6)option.disabled=true;
   const role=select('我的拼圖角色',V4_ROLES);
   host.append(groups.wrap,role.wrap,button('確定選組',()=>run('join',{version:V4,groupId:groups.field.value,role:role.field.value})));return;
  }
  const {member,group,personal}=state,n=Number(member.groupId.slice(1));
  const head=node('section');head.className='u207-section';
  head.append(node('h3',`第 ${n} 組：${V4_TOPICS[n-1][0]}`),node('p',`${member.seat} 號・${V4_ROLES.find(r=>r.value===member.role)?.label}`),
   node('p',`本組 ${group.members.filter(m=>m.completed).length} 人已完成／共 ${group.members.length} 人；還沒完成：${group.members.filter(m=>!m.completed).map(m=>m.seat+' 號').join('、')||'無'}`),
   button('更新小組狀態',()=>run('context')));
  if(!group.unlocked){const role=select('調整我的角色',V4_ROLES);role.field.value=member.role;head.append(role.wrap,button('儲存角色',()=>run('role',{version:V4,role:role.field.value})));}
  host.append(head);
  const solo=node('section');solo.className='u207-section v4-personal';solo.append(node('h3','個人任務：三題快速檢核'));
  if(member.completed)solo.append(node('p',`個人成績 ${personal.score} 分`));
  else{
   const fields=new Map();
   for(const c of personal.cards){const card=node('article');card.className='u207-card';card.append(node('h4',c.title),node('p',c.request));
    renderSource(card,typeof c.source==='object'?c.source:{type:'text',text:c.source},manifest);
    if(c.draft)renderSource(card,typeof c.draft==='object'?{...c.draft,type:'document'}:{type:'text',text:c.draft},manifest);
    const s=select(c.title+'：我的結果',c.options);fields.set(c.field,s.field);card.append(s.wrap);solo.append(card);
   }
   solo.append(button('送出三題個人檢核',()=>run('personal',{version:V4,datasetToken:personal.datasetToken,input:Object.fromEntries([...fields].map(([k,f])=>[k,f.value]))})));
  }
  host.append(solo);
  const task=node('section');task.className='u207-section v4-group';task.append(node('h3','團體拼圖任務'),node('p',V4_TOPICS[n-1][1]));
  if(!group.unlocked){host.append(task);return;}
  task.append(node('p','團體任務已解鎖'));
  const evidence=node('div');evidence.className='v4-evidence';
  v4Sources(member.groupId,member.role).forEach(source=>renderSource(evidence,source,manifest));task.append(evidence);
  const fields=new Map();
  for(const [k,options]of Object.entries(state.material.resultOptions)){
   if(Array.isArray(options)){const s=field(fieldLabel(k),options);fields.set(k,s.field);task.append(s.wrap);}
   else{const wrap=node('label',fieldLabel(k)),input=node('input');input.type='number';input.min=String(options.min);input.max=String(options.max);input.step='1';input.setAttribute('aria-label',fieldLabel(k));wrap.append(input);fields.set(k,input);task.append(wrap);}
  }
  const claim=field('我們的判斷',state.material.claimCodes),alternative=field('另一種做法的問題',state.material.alternativeCodes);task.append(claim.wrap,alternative.wrap);
  const refs=node('fieldset');refs.append(node('legend','引用的證據（可引用組員提供的位置，選 1～2 處）'));
  const checks=state.material.evidenceRefs.map(ref=>{const wrap=node('label'),input=node('input');input.type='checkbox';input.value=ref;wrap.append(input,document.createTextNode(displayName(ref)));refs.append(wrap);return input;});task.append(refs);
  const reasonWrap=node('label','看到的內容（最多 40 字）'),reason=node('textarea');reason.maxLength=40;reason.setAttribute('aria-label','看到的內容（最多 40 字）');reasonWrap.append(reason);task.append(reasonWrap);
  const preview=node('p','句型：我們選＿＿，因為在＿＿看到＿＿');
  function artifact(){const result=Object.fromEntries([...fields].map(([k,f])=>[k,f.type==='number'?Number(f.value):f.value]));
   const evidenceRefs=checks.filter(c=>c.checked).map(c=>c.value);
   return {result,claimCode:claim.field.value,alternativeCode:alternative.field.value,evidenceRefs,
    reasonText:`我們選${label(claim.field.value)}，因為在${evidenceRefs.map(displayName).map(v=>v.split('／').at(-1)).join('、')}看到${reason.value.trim()}`};}
  task.append(preview,button('預覽判斷與理由',()=>preview.textContent=artifact().reasonText),button('送出本組成果',()=>{
   if(!reason.value.trim()||[...fields.values()].some(f=>!f.value)){status.textContent='請填完判斷、結果與看到的內容，再勾選證據。';return;}
   return run('artifact',{version:V4,groupId:member.groupId,artifact:artifact()});
  }));
  if(group.artifact)task.append(node('p',`最近由 ${group.artifact.submittedSeat} 號送出：${group.artifact.reasonText}；${group.artifact.correct?'判斷正確，第 '+group.rank+' 名':'判斷待修正'}。可由任一組員修改並重新送出。`));
  host.append(task);
 }
 host.append(status,button('重新讀取任務',()=>run('context')));
 await run('context');
 return {dispose(){disposed=true;host.replaceChildren();},identityChanged(){this.dispose();},updateSummary(){},state:()=>state};
}
