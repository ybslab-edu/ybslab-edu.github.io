// 只擷取輸入值；不擷取題面、觀察結果、正解或判分回應。
export function inputState(inputs,reason=e=>e.value.trim()?'':e.tagName==='SELECT'?'請選一項':'請填答案'){
 return {fields:()=>inputs.map((target,k)=>({target,reason:reason(target,k)})),draft:()=>inputs.map(e=>e.value),
  restoreDraft(values){if(!Array.isArray(values)||values.length!==inputs.length||values.some(v=>typeof v!=='string'||v.length>1024))return false;
   if(inputs.some((e,k)=>e.tagName==='SELECT'&&![...e.querySelectorAll('option')].some(o=>o.value===values[k])))return false;
   inputs.forEach((e,k)=>{e.value=values[k];});
   for(const e of inputs){if(e.dispatchEvent){e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}));}else e.oninput?.();}return true;}};
}
export const indices=(value,length,max,{unique=false}={})=>Array.isArray(value)&&value.length===length&&value.every(v=>v===null||Number.isInteger(v)&&v>=0&&v<max)&&(!unique||new Set(value.filter(v=>v!==null)).size===value.filter(v=>v!==null).length);
let serial=0;
export function answerValidation(handle,host){
 let shown=false,marked=[];const prefix='answer-error-'+(++serial)+'-';
 const remove=e=>e.remove();
 function update(focus=false){
  if(!shown)return false;
  for(const {target,error,described} of marked){target.classList.remove('answer-invalid');target.setAttribute('aria-invalid','false');target.setAttribute('aria-describedby',described);remove(error);}marked=[];
  let fields=handle.fields?.()||[];
  if(!fields.some(f=>f.reason)&&handle.ready&&!handle.ready())fields=[...fields,{target:host,reason:handle.readyReason?.()||'請完成作答'}];
  fields.filter(f=>f.reason).forEach(({target,reason},k)=>{
   if(!target)return;const error=document.createElement('span');error.id=prefix+k;error.className='answer-error';error.textContent=reason;
   const described=target.getAttribute('aria-describedby')||'';
   target.setAttribute('aria-invalid','true');target.setAttribute('aria-describedby',[described,error.id].filter(Boolean).join(' '));target.classList.add('answer-invalid');
   if(['INPUT','SELECT','TEXTAREA','BUTTON'].includes(target.tagName))target.parentElement.append(error);
   else{target.append(error);if(!target.getAttribute('role'))target.setAttribute('role','group');target.tabIndex=-1;}
   marked.push({target,error,described});
  });
  if(focus&&marked.length){const targets=host.querySelectorAll('[aria-invalid="true"]'),first=host.getAttribute('aria-invalid')==='true'?host:targets[0];
   first?.scrollIntoView?.({block:'center',behavior:'auto'});first?.focus?.({preventScroll:true});}
  return marked.length>0;
 }
 return {update,show(){shown=true;return update(true);}};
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
