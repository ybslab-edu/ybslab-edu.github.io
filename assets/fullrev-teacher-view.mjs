import {selectU401SecondCut,isU401RouteValid} from './fullrev-u401.mjs?v=b1665250511fe4c4ec9ad757d757c823f0c27608018d4f858b10a68767c1c7f1';
import {gradeU402Teacher,renderU402UrlBreakdown} from './fullrev-u402.mjs?v=b1665250511fe4c4ec9ad757d757c823f0c27608018d4f858b10a68767c1c7f1';
import {isU403} from './fullrev-u403.mjs?v=b1665250511fe4c4ec9ad757d757c823f0c27608018d4f858b10a68767c1c7f1';
// 題面及解答只接受教師授權回應；不載入公開舊教材、不持久保存。
const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
export async function openTeacherQuestion({client,activity,round,current=()=>true}){
 const profile=client.state().profile;if(!profile?.owner)return null;
 const value=await client.teacherQuestion(activity,round);
 if(!current()||!client.state().profile?.owner||client.state().profile.uid!==profile.uid)return null;
 return value;
}
// 只比對本次教師授權的解答；不建立作答 session，也不保存輸入。
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
const contentKey=value=>JSON.stringify(canonical(value));
export function checkTeacherAnswer(question,expected,actual){
 const d=question.data;
 if(d.mode?.startsWith('u402-'))return gradeU402Teacher(question,expected,actual).correct;
 if(d.mode==='u401-route'){
  const cut=selectU401SecondCut(d,actual?.path);
  return cut!==null&&isU401RouteValid({...d,cut:[...d.cut,cut]},actual?.reroute);
 }
 if(expected?.placements&&actual?.placements){
  const normalize=ps=>ps.map(p=>[...p]).sort((a,b)=>contentKey(a).localeCompare(contentKey(b)));
  return contentKey(normalize(expected.placements))===contentKey(normalize(actual.placements));
 }
 return contentKey(actual)===contentKey(expected);
}
function feedbackCode(d,expected,actual){
 if(d.mode?.startsWith('u402-'))return gradeU402Teacher({data:d},expected,actual).feedback;
 if(d.mode==='u401-route')return 'ROUTE';
 if(d.mode==='u401-concept')return 'CONCEPT';
 const ps=actual?.placements||[],matched=slot=>{const chosen=ps.filter(p=>p[1]===slot);return chosen.length===1&&expected.placements.some(p=>p[1]===slot&&p[0]===chosen[0][0]);};
 if(d.mode==='u401-medium'){
  const errors=new Set();
  for(const [slot,figure] of d.slots){
   const chosen=ps.filter(p=>p[1]===slot).map(p=>p[0]),layer=card=>['router','provider'].includes(d.cards.find(c=>c[0]===card)?.[2]);
   if(chosen.some(layer))errors.add('MEDIUM_LAYER');
   if(!matched(slot)&&(!chosen.length||chosen.length!==1||chosen.some(c=>!layer(c))))errors.add(['news-relay','gps-link','bluetooth-link','wifi-link'].includes(figure)?'MEDIUM_WIRELESS':'MEDIUM_MATERIAL');
  }
  return ['MEDIUM_LAYER','MEDIUM_MATERIAL','MEDIUM_WIRELESS'].filter(c=>errors.has(c)).join('|');
 }
 if(d.mode==='u401-device'){
  if(d.layoutId!=='diagnose')return 'DEVICE_FLOW';
  const codes=[];
  if(d.slots.slice(0,2).some(([slot])=>!matched(slot)))codes.push('DEVICE_REPLACEMENT');
  if(d.slots.slice(2).some(([slot])=>!matched(slot)))codes.push('DEVICE_EXPANSION');
  return codes.join('|');
 }
 return '';
}

// 將已授權的 Worker 解答轉成 renderer 輸入；不推算或載入任何解答。
export function fillTeacherAnswer(handle,host,question,answer){
 try{return fillAnswer(handle,host,question,answer);}catch{return false;}
}
function fillAnswer(handle,host,question,answer){
 if(answer===undefined||answer===null)return false;
 if(handle.applyTeacherSolution)return handle.applyTeacherSolution(answer)!==false;
 const d=question.data,fields=[...host.querySelectorAll('[data-answer-field]')];
 if(fields.length){
  for(const input of fields){
   const key=input.dataset.answerField,v=d.mode==='ascii-encode'&&Array.isArray(answer)?answer.join(' '):answer&&typeof answer==='object'?answer[key]:answer;
   if(v===undefined)return false;input.value=String(v);input.oninput?.();input.onchange?.();
  }
  return true;
 }
 let draft=answer;
 if(d.mode==='photo'&&Array.isArray(answer)){
  const [n,d,...values]=answer;draft={n,d,answers:[values]};
 }
 if(d.mode==='cpu-schedule'){
  if(!Array.isArray(answer))return false;
  const cards=d.tasks.flatMap((t,k)=>Array(t[1]).fill(k)),used=new Set();
  draft=answer.map(task=>{const k=cards.findIndex((v,j)=>v===task&&!used.has(j));used.add(k);return k;});
  if(draft.includes(-1))return false;
 }else if(d.mode==='components'){if(!Array.isArray(answer)||!answer.every(Array.isArray))return false;draft=answer.flat();}
 else if(d.mode==='route'){if(!Array.isArray(answer))return false;draft=answer.slice(1);}
 else {
  const shape=handle.draft?.();
  if(Array.isArray(shape)&&!Array.isArray(answer))draft=[answer];
  if(shape&&Object.hasOwn(shape,'powerOff'))draft={values:answer,powerOff:false};
  if(d.mode?.startsWith('recording-')){
   const keys=d.mode==='recording-sound'?['rate','levels']:d.mode==='recording-image'?['res','colors']:['fps','one','total','parts'];
   if(typeof answer!=='object'||Array.isArray(answer)||Object.keys(answer).length!==keys.length||!keys.every(k=>Number.isSafeInteger(answer[k])))return false;
   draft={values:keys.map(k=>String(answer[k])),seen:[]};
  }
 }
 return handle.restoreDraft?.(draft)===true;
}
export function mountTeacherQuestion({host,value,renderQuestion,onNew,questionHandle,toolsHost,solutionHost,changed=()=>{},showSolution=false,solutionTitle='本組解答與說明',onPairChange=null}){
 const tools=node('div'),stage=node('section'),solution=node('section');tools.id='tbar';tools.className='teacher-tools';tools.setAttribute('role','group');tools.setAttribute('aria-label','教師工具');solution.id='teacher-solution';solution.hidden=true;
 // 保留原 renderer（含未完成操作、展開狀態與回饋），解答只在同位置的唯讀 renderer 顯示。
 let disposed=false,solutionShown=false,preview=null,showingOriginal=false,savedOriginal=false;
 const previewStage=node('section');previewStage.hidden=true;previewStage.dataset.teacherAnswer='';
 const button=(id,text,run)=>{const b=node('button',text);b.id=id;b.type='button';b.className='btn';b.onclick=run;tools.append(b);return b;};
 const entries=Array.isArray(value.pair)&&value.pair.length?value.pair:[{question:value.question,solution:value.solution}];
 let currentIndex=Math.max(0,entries.findIndex(e=>e?.question?.slot===value.question?.slot));
 let currentQuestion=entries[currentIndex]?.question||value.question;
 let currentSolution=entries[currentIndex]?.solution||value.solution;
 const reveal=button('tb-ans','顯示解答',()=>setSolution(!solutionShown));
 const pairButtons=entries.length>1?entries.map((entry,idx)=>{
  const label=entry.question?.slot===1?'第 2 組':entry.question?.slot===0?'第 1 組':`第 ${idx+1} 組`;
  const b=button('tb-slot-'+idx,label,()=>selectPair(idx));
  b.setAttribute('aria-pressed',String(idx===currentIndex));
  return b;
 }):[];
 button('tb-new','換一組',onNew);
 if(questionHandle){
  stage.append(...host.childNodes);host.append(stage,previewStage);
  const sendAnchor=toolsHost?.querySelector('#send-control')||toolsHost?.querySelector('#b-send');
  if(sendAnchor)sendAnchor.after(tools);else (toolsHost||host).append(tools);
  (solutionHost||host).append(solution);
 }
 else host.replaceChildren(stage,previewStage,tools,solution);
 let currentHandle=questionHandle||renderQuestion(currentQuestion,stage,{changed,demonstration:true,shell:true,originals:value.originals});
 const unavailable=node('p','');unavailable.setAttribute('role','status');unavailable.hidden=true;
 function hasSolutionBody(sol,q){
  return Boolean((Array.isArray(sol.notes)&&sol.notes.length)||(q.data?.mode==='u402-url-parts'&&sol.urlBreakdown));
 }
 function renderSolutionPanel(sol,q){
  solution.replaceChildren();
  const notes=Array.isArray(sol.notes)?sol.notes:[];
  const hasBreakdown=Boolean(q.data?.mode==='u402-url-parts'&&sol.urlBreakdown);
  const title=(q.data?.mode?.startsWith('u401-')||q.data?.mode?.startsWith('u402-')||isU403(q))&&solutionTitle==='本組解答與說明'?'解答與說明':solutionTitle;
  if(notes.length||hasBreakdown)solution.append(node('h3',title));
  if(hasBreakdown)renderU402UrlBreakdown(solution,q,sol.urlBreakdown);
  notes.forEach(text=>solution.append(node('p',text)));
  unavailable.textContent=notes.length||hasBreakdown?'解答暫時無法套入作答區，請先參考下方說明。':'解答暫時無法套入作答區。';
  unavailable.hidden=true;
  solution.append(unavailable);
 }
 renderSolutionPanel(currentSolution,currentQuestion);
 const activeHandle=()=>solutionShown?preview:currentHandle;
 function clearPreview(){preview?.dispose?.();preview=null;previewStage.replaceChildren();}
 function setSolution(show){
  if(disposed||show===solutionShown)return;
  if(show){
   // 隱藏元件仍在記憶體中；移出 DOM 可保留原 id 與 label 關係，又不與預覽重複。
   savedOriginal=showingOriginal;stage.hidden=true;stage.remove();previewStage.hidden=false;
   try{
    preview=renderQuestion(structuredClone(currentQuestion),previewStage,{changed(){},demonstration:true,shell:false,originals:structuredClone(value.originals)});
    if(!fillTeacherAnswer(preview,previewStage,currentQuestion,currentSolution.answer))clearPreview();
   }catch{clearPreview();}
   unavailable.hidden=!!preview;
   previewStage.inert=true;
   previewStage.querySelectorAll('button,input,select,textarea').forEach(e=>e.disabled=true);
   previewStage.querySelectorAll('[role="button"]').forEach(e=>{e.setAttribute('aria-disabled','true');e.setAttribute('tabindex','-1');});
   preview?.setOriginal?.(showingOriginal);
  }else{
   clearPreview();previewStage.hidden=true;stage.hidden=false;host.replaceChildren(stage,...host.childNodes);
   showingOriginal=savedOriginal;tools.querySelector('#tb-orig')?.setAttribute('aria-pressed',String(showingOriginal));
  }
  solutionShown=show;solution.hidden=!show||(!hasSolutionBody(currentSolution,currentQuestion)&&unavailable.hidden);reveal.textContent=show?'隱藏解答':'顯示解答';reveal.setAttribute('aria-pressed',String(show));changed();
 }
 function selectPair(idx){
  if(disposed||idx<0||idx>=entries.length||idx===currentIndex)return false;
  if(solutionShown)setSolution(false);
  currentIndex=idx;
  currentQuestion=entries[currentIndex].question;
  currentSolution=entries[currentIndex].solution;
  currentHandle?.dispose?.();
  stage.replaceChildren();
  currentHandle=renderQuestion(currentQuestion,stage,{changed,demonstration:true,shell:true,originals:value.originals});
  renderSolutionPanel(currentSolution,currentQuestion);
  pairButtons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===currentIndex)));
  onPairChange?.({question:currentQuestion,solution:currentSolution,slot:currentQuestion.slot,index:currentIndex});
  changed();
  return true;
 }
 if(value.originals?.length===currentQuestion.data.photos?.length&&currentHandle.setOriginal){
  const original=button('tb-orig','對照原圖',()=>{showingOriginal=!showingOriginal;activeHandle()?.setOriginal?.(showingOriginal);original.setAttribute('aria-pressed',String(showingOriginal));});original.setAttribute('aria-pressed','false');
 }
 if(currentSolution.performance)button('tb-play','播放解答演出',()=>{setSolution(true);preview?.feedback?.(currentSolution.performance);});
 if(showSolution)setSolution(true);
 const {applyTeacherSolution,fill,...publicHandle}=currentHandle;
 return {...publicHandle,
  isTeacherSolution:()=>solutionShown,
  get:()=>activeHandle()?.get?.(),
  ready:()=>!solutionShown&&(currentHandle.ready?.()??true),
  readyReason:()=>!solutionShown?currentHandle.readyReason?.()||'':'請先隱藏解答，再送出自己的作答。',
  fields:()=>activeHandle()?.fields?.()||[],
  snapshot:()=>activeHandle()?.snapshot?.(),
  draft:()=>currentHandle.draft?.(),
  applyStepResults:(results,expectedJson)=>currentHandle.applyStepResults?.(results,expectedJson),
  setStepState:(...args)=>currentHandle.setStepState?.(...args),
  setFrozen:next=>currentHandle.setFrozen?.(next),
  complete:label=>currentHandle.complete?.(label),
  freeze:()=>currentHandle.freeze?.(),
  feedback:(...args)=>activeHandle()?.feedback?.(...args),
  setOriginal:(on)=>{showingOriginal=!!on;activeHandle()?.setOriginal?.(on);tools.querySelector('#tb-orig')?.setAttribute('aria-pressed',String(showingOriginal));},
  restoreDraft:(draft)=>!solutionShown&&currentHandle.restoreDraft?.(draft),
  canCheck:()=>!solutionShown&&currentSolution.answer!=null&&!currentSolution.performance&&!/^recording-/.test(currentQuestion.data.mode||''),
  check:actual=>checkTeacherAnswer(currentQuestion,currentSolution.answer,actual),
  teacherFeedback:actual=>feedbackCode(currentQuestion.data,currentSolution.answer,actual),
  teacherFeedbackDetail:actual=>currentQuestion.data?.mode?.startsWith('u402-')?gradeU402Teacher(currentQuestion,currentSolution.answer,actual):{correct:checkTeacherAnswer(currentQuestion,currentSolution.answer,actual),feedback:feedbackCode(currentQuestion.data,currentSolution.answer,actual)},
  selectPair,
  currentEntry:()=>({question:currentQuestion,solution:currentSolution}),
  dispose(){if(disposed)return;disposed=true;preview?.dispose?.();previewStage?.remove();currentHandle?.dispose?.();stage.remove();tools.remove();solution.remove();if(!questionHandle)host.replaceChildren();value=null;}
 };
}
