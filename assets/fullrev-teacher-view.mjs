import {selectU401SecondCut,isU401RouteValid} from './fullrev-u401.mjs?v=c826b91f65236812a35444078de56050af41acf39351c08c96e6b34a8feba8d2';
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

function answerLines(d,answer){
 if(d.mode==='u401-route'){
  const label=id=>{const n=d.nodes.find(n=>n[0]===id),region=d.regions.find(r=>r[0]===n?.[1])?.[1]||'站點';return id===d.from?`起點（${region}）`:id===d.to?`終點（${region}）`:`${region}（${n[3]<120?'上方':'下方'}站）`;};
  return ['①找到通路：'+answer.path.map(label).join(' → '),'②斷線後改道：'+answer.reroute.map(label).join(' → '),'淡色虛線是第一路線，橘色線是改道路線。其他能繞過斷線、站點不重複的路線也算對'];
 }
 if(answer?.placements&&d.cards&&d.slots)return answer.placements.map(([card,slot])=>{
  const c=d.cards.find(c=>c[0]===card),index=d.slots.findIndex(s=>s[0]===slot),s=d.slots[index];
  return `${c?.[1]||'卡片'} → ${d.mode==='u401-medium'?`工單 ${index+1} 配卡`:s?.[1]||'欄位'}`;
 });
 const values=Array.isArray(answer)?answer:answer&&typeof answer==='object'?Object.values(answer):[answer];
 const keys=answer&&typeof answer==='object'&&!Array.isArray(answer)?Object.keys(answer):[];
 const readable=v=>Array.isArray(v)?v.map(readable).join('、'):v&&typeof v==='object'?Object.values(v).map(readable).join('、'):String(v);
 return values.map((v,k)=>{
  if(d.questions?.[k])return `${d.questions[k][0]}：${readable(v)}`;
  if(d.cards&&Number.isInteger(v))return `第 ${k+1} 步：${d.cards[v]}`;
  if(d.options&&Number.isInteger(v))return `${k+1}．${d.options[v]??v}`;
  return `${keys[k]||'第 '+(k+1)+' 項'}：${readable(v)}`;
 });
}
export function mountTeacherQuestion({host,value,renderQuestion,onNew,questionHandle,toolsHost,solutionHost,changed=()=>{},showSolution=false,solutionTitle='本組解答與說明'}){
 const tools=node('div'),stage=node('section'),solution=node('section');tools.id='tbar';tools.className='teacher-tools';tools.setAttribute('role','group');tools.setAttribute('aria-label','教師工具');solution.id='teacher-solution';solution.hidden=true;
 let disposed=false;
 const button=(id,text,run)=>{const b=node('button',text);b.id=id;b.type='button';b.className='btn';b.onclick=run;tools.append(b);return b;};
 const reveal=button('tb-ans','顯示解答',()=>{solution.hidden=!solution.hidden;reveal.textContent=solution.hidden?'顯示解答':'隱藏解答';if(!solution.hidden)drawReference();});
 button('tb-new','換一組',onNew);
 if(questionHandle){(toolsHost||host).append(tools);(solutionHost||host).append(solution);}
 else host.replaceChildren(stage,tools,solution);
 const handle=questionHandle||renderQuestion(value.question,stage,{changed,demonstration:true,shell:true,originals:value.originals});
 const questionStage=questionHandle?host:stage;
 if(value.originals?.length===value.question.data.photos?.length&&handle.setOriginal){
  let showing=false;const original=button('tb-orig','對照原圖',()=>{showing=!showing;handle.setOriginal(showing);original.setAttribute('aria-pressed',String(showing));});original.setAttribute('aria-pressed','false');
 }
 const {answer,notes,performance}=value.solution,d=value.question.data;
 solution.append(node('h3',solutionTitle));
 const sheet=typeof handle.applyTeacherSolution==='function';
 if(!sheet)answerLines(d,answer).forEach(text=>solution.append(node('p',text)));
 function drawReference(){
  if(d.mode!=='u401-route'||solution.querySelector('.u401-reference'))return;
  const figure=node('div');figure.className='u401-reference';figure.setAttribute('aria-label','參考路線');solution.append(figure);
  const ref=renderQuestion(value.question,figure,{changed(){},demonstration:true,shell:true});
  ref.restoreDraft(answer);ref.freeze?.();reference=ref;
 }
 let reference;
 notes.forEach(text=>solution.append(node('p',text)));
 if(sheet){
  button('tb-fill','套入解答操作',()=>{if(handle.applyTeacherSolution(answer)){solution.hidden=false;reveal.textContent='隱藏解答';}});
 }
 // 成果題與數值題沿用既有欄位，解答由 Worker 提供，不在前端推算。
 const fields=[...questionStage.querySelectorAll('[data-answer-field]')];
 if(!sheet&&fields.length)button('tb-fill','填入解答',()=>{
  // ASCII 編碼共用單一文字欄，Worker 的陣列須轉為可讀回的編碼序列。
  for(const input of fields){const k=input.dataset.answerField;const v=d.mode==='ascii-encode'&&k==='text'&&Array.isArray(answer)?answer.join(' '):answer&&typeof answer==='object'?answer[k]:answer;
   if(v!==undefined){input.value=String(v);input.oninput?.();}}
  changed();
  solution.hidden=false;reveal.textContent='隱藏解答';
 });
 if(performance)button('tb-play','播放解答演出',()=>handle.feedback?.(performance));
 if(showSolution&&sheet&&handle.applyTeacherSolution(answer)){
  solution.hidden=false;reveal.textContent='隱藏解答';
 }
 return {...handle,
  canCheck:()=>answer!==undefined&&!performance&&!/^recording-/.test(d.mode||''),
  check:actual=>checkTeacherAnswer(value.question,answer,actual),
  teacherFeedback:actual=>feedbackCode(d,answer,actual),
  dispose(){if(disposed)return;disposed=true;reference?.dispose?.();handle?.dispose?.();tools.remove();solution.remove();if(!questionHandle)host.replaceChildren();value=null;}
 };

}
