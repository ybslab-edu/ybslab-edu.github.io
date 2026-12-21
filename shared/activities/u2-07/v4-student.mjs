import {node,button,select,renderSource} from './view.mjs?v=0829d55f7c5c21242d10bdb40a9dfaf111262f31717d8ec6fced8105de720062';
import {cooperationMessage} from './cooperation-api.mjs?v=0829d55f7c5c21242d10bdb40a9dfaf111262f31717d8ec6fced8105de720062';
import {V4,V4_REASON_HELP,V4_ROLES,V4_TOPICS,V4_GROUP_SCHEMA,v4Sources,composeV4Reason,v4ArtifactLines} from './v4-materials.mjs?v=0829d55f7c5c21242d10bdb40a9dfaf111262f31717d8ec6fced8105de720062';
export function v4Message(e){return ({group_locked:'你已選好組別，不能自行更換。選錯組時，請老師幫你換組。',group_full:'這組已滿 6 人，請選其他組。',group_not_ready:'還有組員沒完成個人六題。請先完成，再按「更新小組狀態」。',invalid_artifact:'目前答案無法送出。請先確認都已選好；仍無法送出時，按「更新小組狀態」重新確認題目。',invalid_result:'目前答案無法送出。請先確認都已選好；仍無法送出時，按「更新小組狀態」重新確認題目。',invalid_reason:'理由不能空白，也不能太長或含有網址、<、> 等符號。請修改後再送出。',invalid_answer:'目前答案無法送出。請先確認每題都已選好；仍無法送出時，按「更新小組狀態」重新確認題目。',join_required:'請先選擇你的組別，再按「確定選組」。',identity_changed:'你的班級或座號已更新，請重新登入確認。',reauth_required:'老師的驗證時間已過，請老師重新登入。',assignment_changed:'老師已調整組別。請按「更新小組狀態」，確認你的新組別。'})[e?.code]||cooperationMessage(e);}
// Split bundled comparison material into sibling sources so every pair shares the same scroller.
function compareSource(parent,source,manifest){
 let sources=[source];
 if(source.original!==undefined&&source.dictionary!==undefined){
  const {original,...encoded}=source;
  sources=[{type:'text',format:'原文',text:original},{...encoded,format:'對照表與代號'}];
 }else if(source.required&&source.unpacked){
  sources=[{type:'file-list',format:'應交檔案',files:source.required},{type:'file-list',format:'打開 ZIP 後的檔案',files:source.unpacked}];
 }else if(source.variants)sources=source.variants.map(path=>({...source,variants:[path]}));
 else if(source.clips)sources=source.clips.map(id=>({...source,clips:[id]}));
 sources.forEach(part=>renderSource(parent,part,manifest));
}
// Group overrides apply only to v4 cards; legacy and personal sources retain their renderer.
export function renderV4Source(parent,source,manifest){
 if(source.clips?.length>1){source.clips.forEach(id=>renderV4Source(parent,{...source,clips:[id]},manifest));return;}
 if(source.variants?.length>1){source.variants.forEach(path=>renderV4Source(parent,{...source,variants:[path]},manifest));return;}
 const {cardTitle,note,dictionary,...data}=source;
 const box=renderSource(parent,data,manifest);
 box.querySelector('h4').textContent=cardTitle;
 if(note)note.split(/(?=觀察區①)/u).forEach(text=>box.append(node('p',text)));
 if(dictionary)box.append(node('p','代號對照表：'+dictionary));
 if(source.clips){
  box.querySelectorAll('.u207-reading-script h5').forEach(h=>h.textContent=`朗讀稿${source.clips[0]==='g-east'?'甲':'乙'}`);
  // Replace the shared legacy instructions with the card's one-line provenance.
  const instruction=[...box.children].find(el=>el.tagName==='P');if(instruction)instruction.remove();
 }
 if(source.variants){
  box.querySelectorAll('label').forEach(el=>el.remove());
  box.querySelectorAll('figcaption').forEach((caption,i)=>{
   const path=source.variants[i],file=manifest.files.find(f=>f.path===path);
   caption.textContent=`${path.endsWith('.png')?'PNG 原圖':path.includes('j82')?'JPEG 較清晰版（j82）':'JPEG 較小版（j14）'} · ${path.split('/').at(-1)} · 圖片尺寸：${file.width||480}×${file.height||320} 像素；檔案大小：${file.bytes.toLocaleString()} bytes`;
  });
  const instruction=[...box.children].find(el=>el.tagName==='P');if(instruction)instruction.remove();
 }
}
export async function mountV4Student({host,api,lessonId,manifest}){
 let state,groupForm,personalForm,disposed=false,busy=false;
 host.classList.add('u207-v4');
 const status=node('p');status.setAttribute('role','status');
 function feedback(message,action){
  const section=host.querySelector(action==='personal'?'.v4-personal':'.v4-group');
  const slot=section?.querySelector('.v4-feedback');
  if(slot)slot.append(status);else host.append(status);
  status.textContent=message;status.scrollIntoView({block:'nearest',behavior:'smooth'});
 }
 async function run(action,body){
  if(busy||disposed)return;busy=true;
  const controls=[...host.querySelectorAll('button,input,select,textarea')];controls.forEach(c=>c.disabled=true);
  try{const next=await api(lessonId,action,body);if(disposed)return;state=next;if(action!=='personal'||next.correct||next.personal?.score===100)render();
   if(action==='personal')feedback(next.correct?'六題全對，個人成績 100 分。請按「更新小組狀態」確認全組進度。':`有 ${next.wrongCount} 題需要再檢查。請重新比較資料，修改後再送出六題。`,action);
   else if(action==='artifact')feedback('已送出小組答案。老師會在課堂上一起檢討；要修改可以再送一次。',action);
  }catch(e){if(!disposed)feedback(v4Message(e),action);}
  finally{busy=false;if(!disposed)controls.forEach(c=>c.disabled=false);}
 }
 // Group option labels must preserve complete filenames and candidate wording.
 const field=(name,options)=>{
  const wrap=node('label',name),field=node('select');field.setAttribute('aria-label',name);
  field.append(new Option('請選擇',''));options.forEach(o=>field.append(new Option(o.label,o.value)));
  wrap.append(field);return {wrap,field};
 };
 function render(){
  // Personal drafts belong only to this mounted student and the current dataset.
  const personalScope=state.member&&!state.member.completed&&state.personal?.datasetToken?
   JSON.stringify([lessonId,state.member.seat,state.member.groupId,state.personal.datasetToken]):null;
  const personalDraft=personalScope&&personalForm?.scope===personalScope?
   Object.fromEntries([...personalForm.fields].map(([key,field])=>[key,field.value])):null;
  personalForm=null;
  const draft=groupForm&&groupForm.groupId===state.member?.groupId?{
   answerId:groupForm.answer.value,locationId:groupForm.location.value,reasonText:groupForm.reason.value
  }:null;
  groupForm=null;
  host.replaceChildren();
  status.textContent='';
  if(!state.member){
   const groups=select('組別',state.groups.map((g,i)=>({value:g.groupId,label:`第 ${i+1} 組：${V4_TOPICS[i][0]}`})));
   for(const option of groups.field.options)if(state.groups.find(g=>g.groupId===option.value)?.count>=6)option.disabled=true;
   host.append(node('p','請依老師指示選組；確定後若選錯，要請老師幫你換組。'),groups.wrap,button('確定選組',()=>run('join',{version:V4,groupId:groups.field.value})));return;
  }
  const {member,group,personal}=state,n=Number(member.groupId.slice(1));
  const head=node('section');head.className='u207-section';
  head.append(node('h3',`第 ${n} 組：${V4_TOPICS[n-1][0]}`),node('p',`${member.seat} 號`),
   node('p',`本組 ${group.members.filter(m=>m.completed).length} 人已完成／共 ${group.members.length} 人；還沒完成：${group.members.filter(m=>!m.completed).map(m=>m.seat+' 號').join('、')||'無'}`),
   button('更新小組狀態',()=>run('context')));
  host.append(head);
  const solo=node('section');solo.className='u207-section v4-personal';solo.append(node('h3','個人任務：六題練習'));
  if(member.completed)solo.append(node('p',`個人成績 ${personal.score} 分`),button('送出個人六題',()=>{}));
  if(member.completed)solo.querySelector('button').disabled=true;
  else{
   solo.append(node('p','請讀每題的資料，再選一項。六題都選好後，按「送出個人六題」。'));
   const fields=new Map();personalForm={scope:personalScope,fields};
   for(const c of personal.cards){const card=node('article');card.className='u207-card';card.append(node('h4',c.title),node('p',c.request));
    const compare=node('div');compare.className='v4-compare';card.append(compare);
    compareSource(compare,typeof c.source==='object'?{...c.source,...(c.field.startsWith('document')?{format:'原公告'}:{})}:{type:'text',format:c.clips?'原文':'說話內容',text:c.source,...(c.translation?{translation:c.translation}:{})},manifest);
    if(c.draft)compareSource(compare,typeof c.draft==='object'?{...c.draft,type:'document',format:'轉換後草稿'}:{type:'text',format:'電腦辨識草稿',text:c.draft},manifest);
    if(c.clips)renderSource(compare,{type:'fixed-audio',clips:c.clips},manifest);
    const s=select(c.title+'：我的答案',c.options);
    const saved=personalDraft?.[c.field];
    if(saved&&[...s.field.options].some(option=>option.value===saved))s.field.value=saved;
    s.field.classList.add('v4-answer');fields.set(c.field,s.field);card.append(s.wrap);solo.append(card);
   }
   solo.append(button('送出個人六題',()=>{
    const missing=[...fields.values()].filter(f=>!f.value).length;
    if(missing){feedback(`還有 ${missing} 題沒選，請選好後再按「送出個人六題」。`,'personal');return;}
    return run('personal',{version:V4,datasetToken:personal.datasetToken,input:Object.fromEntries([...fields].map(([k,f])=>[k,f.value]))});
   }));
  }
  const soloFeedback=node('div');soloFeedback.className='v4-feedback';solo.append(soloFeedback);
  host.append(solo);
  const task=node('section');task.className='u207-section v4-group';task.append(node('h3','團體任務：合看 A、B 卡'),node('p',`你的角色：${V4_ROLES.find(r=>r.value===member.role)?.label}`),node('p',state.material?.question||V4_TOPICS[n-1][1]));
  task.append(node('p',member.role==='source'?'你看到需求與原稿，請告訴拿 B 卡的組員。':'你看到處理後的資料，請和拿 A 卡的組員一起比較。'),node('p','你們各自只有部分資料。先互相說明，再一起選答案、位置並寫理由。商量後請一位組員送出。'));
  if(!group.unlocked){task.append(node('p','你們全組完成個人六題後，就能看到團體資料卡。還沒完成的組員請先作答；完成後按「更新小組狀態」。'));host.append(task);return;}
  task.append(node('p','你現在可以和組員交換 A、B 卡資料。'));
  const evidence=node('div');evidence.className='v4-evidence v4-compare';
  v4Sources(member.groupId,member.role).forEach(source=>renderV4Source(evidence,source,manifest));task.append(evidence);
  const m=state.material;
  if(m?.artifactSchema!==V4_GROUP_SCHEMA){task.append(node('p','題目資料已變更。請按「更新小組狀態」，重新確認題目與答案。'));host.append(task);return;}
  const answer=field('你們的答案',m.answerOptions),location=field(m.locationLabel,m.locationOptions);
  const reasonWrap=node('label','一句理由（最多 160 字）'),reason=node('textarea');
  reason.setAttribute('aria-label','一句理由（最多 160 字）');reason.placeholder='我們選＿＿，因為在＿＿看到＿＿';
  // A current server artifact takes precedence over local edits on every refresh.
  const saved=group.artifact?.artifactSchema===V4_GROUP_SCHEMA?group.artifact:draft;
  if(saved){answer.field.value=saved.answerId;location.field.value=saved.locationId;reason.value=saved.reasonText;}
  groupForm={groupId:member.groupId,answer:answer.field,location:location.field,reason};
  reasonWrap.append(reason);task.append(answer.wrap,location.wrap,reasonWrap,node('p',V4_REASON_HELP));
  task.append(button('送出小組答案',()=>{
   if(!answer.field.value||!location.field.value){feedback('請先選好答案和資料位置，再送出。','artifact');return;}
   const labelOf=(options,id)=>options?.find(o=>o.value===id)?.label;
   let reasonText;try{reasonText=composeV4Reason(reason.value,labelOf(m.answerOptions,answer.field.value),labelOf(m.locationOptions,location.field.value));}catch(e){feedback(v4Message(e),'artifact');return;}
   return run('artifact',{version:V4,groupId:member.groupId,artifact:{answerId:answer.field.value,locationId:location.field.value,reasonText}});
  }));
  const groupFeedback=node('div');groupFeedback.className='v4-feedback';task.append(groupFeedback);
  if(group.artifact){
   const a=group.artifact;
   task.append(...v4ArtifactLines(member.groupId,a).map(line=>node('p',line)),node('p',`最近由 ${a.submittedSeat} 號組員送出。老師會在課堂上一起檢討。`));
  }
  host.append(task);
 }
 host.append(status,button('重新讀取任務',()=>run('context')));
 await run('context');
 return {dispose(){disposed=true;personalForm=null;groupForm=null;host.replaceChildren();},identityChanged(){this.dispose();},updateSummary(){},state:()=>state};
}
