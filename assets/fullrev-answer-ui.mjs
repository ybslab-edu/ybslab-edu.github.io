// 只擷取輸入值；不擷取題面、觀察結果、正解或判分回應。
export function inputState(inputs,reason=e=>e.value.trim()?'':e.tagName==='SELECT'?'請選一項':'請填答案'){
 return {fields:()=>inputs.map((target,k)=>({target,reason:reason(target,k)})),draft:()=>inputs.map(e=>e.value),
  restoreDraft(values){if(!Array.isArray(values)||values.length!==inputs.length||values.some(v=>typeof v!=='string'||v.length>1024))return false;
   if(inputs.some((e,k)=>e.tagName==='SELECT'&&![...e.querySelectorAll('option')].some(o=>o.value===values[k])))return false;
   inputs.forEach((e,k)=>{e.value=values[k];});
   for(const e of inputs){if(e.dispatchEvent){e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}else e.oninput?.();}return true;}};
}
export const indices=(value,length,max,{unique=false}={})=>Array.isArray(value)&&value.length===length&&value.every(v=>v===null||Number.isInteger(v)&&v>=0&&v<max)&&(!unique||new Set(value.filter(v=>v!==null)).size===value.filter(v=>v!==null).length);

// 判分提示只留在這次作答畫面。用送出當下的原始輸入比對，避免慢回應標到已修改的格子。
function corrections(handle,detail,sent,verdict){
 const selection=handle.selectionTarget,kind=handle.itemKind;
 let items=[],hint='';
 if(selection){
  const {missing,extra}=detail?.selectionHint??{};
  if(![missing,extra].every(n=>Number.isSafeInteger(n)&&n>=0))return;
  hint=[missing&&`少選 ${missing} 個`,extra&&`多選 ${extra} 個`].filter(Boolean).join('，');
  if(!hint)return;
 }else{
  if(!Array.isArray(detail?.wrongItems))return;
  items=[...new Set(detail.wrongItems.filter(k=>Number.isSafeInteger(k)&&k>=0))].sort((a,b)=>a-b);
  if(!items.length)return;
 }
 const summary=document.createElement('p');summary.className='answer-summary';
 const values=draft=>handle.itemValues?handle.itemValues(draft):draft;
 const before=values(JSON.parse(sent));
 function remaining(fields){
  const draft=handle.draft?.()??handle.get();
  if(selection){
   if(JSON.stringify(draft)!==sent)return [];
   return [{target:selection,reason:'還不對，'+hint,after:true}];
  }
  // 多個編碼共用一欄，格式有誤時以原本的輸入提醒為準。
  if(kind==='codes'&&fields[0].reason)return [];
  // 排程、決策樹有多種正解，改了任何一格，其他格就不一定還是錯的。
  if(handle.manyAnswers&&JSON.stringify(draft)!==sent)return [];
  const current=values(draft),targets=handle.itemTargets?.()||fields.map(f=>f.target);
  items=items.filter(k=>(kind==='codes'||targets[k])&&k<before.length&&before[k]===current[k]);
  if(!items.length)return [];
  const ordered=kind==='order'||kind==='route',unit=kind==='bit'?'顆燈':kind==='codes'?'個數字':'題';
  if(ordered)items=items.slice(0,1);
  hint=ordered?`從第 ${items[0]+1} 格開始再想想`:`第 ${items.map(i=>i+1).join('、')} ${unit}再想想`;
  if(kind==='codes')return [{target:targets[0],reason:'還不對，'+hint,select:()=>handle.selectItem(items[0])}];
  // 捲到第一個錯處時，下方的「還不對」可能在畫面外，所以結果和全部題號也寫在這裡。
  return items.map((k,i)=>({target:targets[k],outside:kind==='route',
   reason:i===0?'還不對，'+hint:kind==='bit'?'再想想':`第 ${k+1} 題再想想`}));
 }
 return {
  update(fields){
   const missed=remaining(fields);
   if(!missed.length){summary.remove();return [];}
   if(summary.textContent!==hint)summary.textContent=hint;
   if(!summary.parentElement)verdict.querySelector('h3').after(summary);
   return missed;
  },
  clear(){summary.remove();}
 };
}
let serial=0;
export function answerValidation(handle,host){
 let shown=false,marked=[],wrong;const prefix='answer-error-'+(++serial)+'-';
 function update(focus){
  if(!shown)return false;
  for(const {target,error,described} of marked){
   target.classList.remove('answer-invalid');target.classList.remove('answer-wrong');target.setAttribute('aria-invalid','false');target.setAttribute('aria-describedby',described);error.remove();
  }
  marked=[];
  let fields=handle.fields?.()||[];
  if(!fields.some(f=>f.reason)&&handle.ready&&!handle.ready())fields=[...fields,{target:host,reason:handle.readyReason?.()||'請完成作答'}];
  const required=fields.filter(f=>f.reason),missed=wrong?.update(fields)||[];
  if(!missed.length)wrong=null;
  // 必填與格式才會擋送出。判分提示可分次訂正，不必一次改完。
  [...required,...missed].forEach(({target,reason,outside,after},k)=>{
   if(!target)return;const error=document.createElement('span');error.id=prefix+k;error.className='answer-error';error.textContent=reason;
   const described=target.getAttribute('aria-describedby')||'';
   target.setAttribute('aria-invalid','true');target.setAttribute('aria-describedby',[described,error.id].filter(Boolean).join(' '));target.classList.add('answer-invalid');
   const control=['INPUT','SELECT','TEXTAREA','BUTTON'].includes(target.tagName);
   const graded=k>=required.length;
   if(graded)target.classList.add('answer-wrong');
   const insideButton=graded&&target.tagName==='BUTTON';
   if(after)target.after(error);
   else if(outside||(control&&!insideButton))target.parentElement.append(error);
   else target.append(error);
   // label 內的錯題文字透過描述讀一次，不併入欄位名稱。
   if(graded&&error.parentElement.tagName==='LABEL')error.setAttribute('aria-hidden','true');
   if(!control){
    if(!target.getAttribute('role'))target.setAttribute('role','group');target.tabIndex=-1;
    if(graded&&!target.getAttribute('aria-label')){
     const label=target.closest('.row')?.querySelector('.q')||target.querySelector('[data-slot-index]');
     if(label)target.setAttribute('aria-label',label.textContent);
    }
   }
   marked.push({target,error,described});
  });
  const focusFields=focus==='wrong'?missed:required;
  if(focus&&focusFields.length){
   const targets=[host,...host.querySelectorAll('[aria-invalid="true"]')];
   const first=targets.find(t=>focusFields.some(f=>f.target===t));
   first?.scrollIntoView?.({block:'center',behavior:'auto'});first?.focus?.({preventScroll:true});
   focusFields.find(f=>f.target===first)?.select?.();
  }
  return required.length>0;
 }
 return {update,show(){shown=true;return update('required');},
  showWrong(detail,sent,verdict){
   if(!sent)return false;
   wrong=corrections(handle,detail,sent,verdict);
   if(!wrong)return false;
   shown=true;update('wrong');return !!wrong;
  },
  clearWrong(){if(wrong){wrong.clear();wrong=null;update();}}
 };
}

// 入口與身分還原使用同一版面，內容僅在確認後填入。
export const activitySkeleton=`<div class="activity-skeleton" aria-hidden="true"><div class="skeleton-bar skeleton-account"></div><div class="skeleton-tabs"><i></i><i></i><i></i><i></i></div><div class="skeleton-title"></div><div class="skeleton-line"></div><div class="skeleton-task"><div class="skeleton-line"></div><div class="skeleton-board"><div></div><div></div></div><div class="skeleton-button"></div></div></div>`;

// 短按仍交給原本 click；拖放只呼叫元件原有的放入／取回操作。
// 全程只滑動一小段仍算點擊，否則卡片看起來像抽不回來；拖遠再放回原格是反悔，不算點擊。
export const CARD_SLIP=16;
export function mountCardDrag(host,{source,target,drop}){
 let drag=null,suppress=false;
 function clear(){if(!drag)return;const old=drag;drag=null;old.ghost?.remove();old.target?.classList.remove('is-drop-target');old.source.classList.remove('is-dragging');if(old.source.hasPointerCapture?.(old.id))old.source.releasePointerCapture(old.id);}
 const down=e=>{if(e.isPrimary===false||e.button!==0)return;clear();suppress=false;const card=source(e.target);if(!card||card.disabled)return;drag={source:card,id:e.pointerId,x:e.clientX,y:e.clientY};if(e.pointerType!=='touch')card.setPointerCapture?.(e.pointerId);};
 const move=e=>{if(!drag||drag.id!==e.pointerId)return;const moved=Math.hypot(e.clientX-drag.x,e.clientY-drag.y);if(moved>=CARD_SLIP)drag.far=true;if(!drag.ghost){if(moved<7)return;const ghost=drag.source.cloneNode(true);ghost.removeAttribute('id');ghost.setAttribute('aria-hidden','true');ghost.tabIndex=-1;ghost.classList.add('card-drag-ghost');ghost.style.width=drag.source.getBoundingClientRect().width+'px';host.append(ghost);drag.ghost=ghost;drag.source.setPointerCapture?.(e.pointerId);drag.source.classList.add('is-dragging');}e.preventDefault();drag.ghost.style.left=e.clientX+12+'px';drag.ghost.style.top=e.clientY+12+'px';drag.target?.classList.remove('is-drop-target');drag.target=target(document.elementFromPoint(e.clientX,e.clientY),drag.source);drag.target?.classList.add('is-drop-target');};
 const up=e=>{if(!drag||drag.id!==e.pointerId)return;const old=drag,landing=old.ghost?target(document.elementFromPoint(e.clientX,e.clientY),old.source):null,slip=!old.far&&(!landing||landing.contains(old.source));clear();if(old.ghost){suppress=true;if(slip)old.source.click();else if(landing)drop(old.source,landing);}};
 const cancel=e=>{if(drag&&e.pointerId===drag.id&&(e.type==='pointercancel'||e.target===drag.source&&!drag.source.hasPointerCapture?.(drag.id)))clear();};
 const click=e=>{if(suppress&&e.detail>0){suppress=false;e.preventDefault();e.stopImmediatePropagation();}};
 for(const [event,fn] of [['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',cancel],['lostpointercapture',cancel]])host.addEventListener(event,fn);
 host.addEventListener('click',click,true);
 return ()=>{clear();for(const [event,fn] of [['pointerdown',down],['pointermove',move],['pointerup',up],['pointercancel',cancel],['lostpointercapture',cancel]])host.removeEventListener(event,fn);host.removeEventListener('click',click,true);};
}
