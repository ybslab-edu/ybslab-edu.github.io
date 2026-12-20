import {fail,int,versions} from './fullrev-progress.mjs?v=7f5e5b1df6fc7ac525aa53ab7a1b9059fc291b97220143628521662f771ec930';

export const GUEST_PENDING = '已存待審，尚未採計';
// 只清登入容器內的身分欄位與訊息，讓共用電腦的下一位從遮蔽密碼開始。
export function resetLoginForms(host) {
  for(const input of host.querySelectorAll('input')) {
    if(['account','password','cls','seat'].includes(input.name))input.value='';
    if(input.name==='password')input.type='password';
  }
  for(const toggle of host.querySelectorAll('.ybs-password-toggle')) {
    toggle.value='顯示';toggle.setAttribute('aria-label','顯示密碼');toggle.setAttribute('aria-pressed','false');
  }
  for(const error of host.querySelectorAll('[role="alert"]'))error.textContent='';
}
export function guestScope(value) {
  const cls=String(value?.cls||'').trim(), text=String(value?.seat||'').trim(), seat=Number(text);
  if(!/^[1-9][0-9]{2}$/.test(cls)||!/^\d{1,2}$/.test(text)||!int(seat,1)||seat>60)throw fail('guest-seat-required');
  // Same public seat partition as cutover/model.mjs; the Worker checks actual membership.
  return {cls,seat,classKey:`c${cls}_${Math.ceil(seat/30)}`};
}
export const isGuestContext = c => c?.lane==='guest' && /^[1-9][0-9]{2}$/.test(c.cls)
  && int(c.seat,1)&&c.seat<=60&&c.classKey===guestScope(c).classKey&&versions(c.controlVersions)
  && ['configVersion','unitEpoch','roundEpoch','classUnitEpoch'].every((k,i)=>int(c[k],i===0?1:0));
export const guestFields = c => c?.lane==='guest'?{cls:c.cls,seat:c.seat}:{};
export const guestCompletion = value => value?.completed===true&&value.status==='pending'
  &&value.verified===false&&value.counted===false
  &&typeof value.attemptId==='string'&&/^[\w-]{1,128}_[1-9][0-9]?_[0-4]_[\w-]{43}$/.test(value.attemptId)
  &&value.resultId===undefined;

export async function readGuestContext({profile,course,project,activity,round,request,active}) {
  if(course!=='115-g9'||profile?.provider!=='anonymous'||!profile.guest)throw fail('guest-seat-required');
  const scope=guestScope(profile.guest), body={course,...scope,activity,round};
  const response=await request(body);active();
  const value=await response.json().catch(()=>null);active();
  if(!response.ok&&['summary_unconfirmed','summary_capacity'].includes(value?.error))throw fail(value.error.replaceAll('_','-'));
  if(!response.ok)throw fail(value?.error==='not_open'?'not-open':response.status===401?'login-required':response.status===429?'retry-later':value?.error==='not_rostered'?'guest-seat-unavailable':'read-model-pending');
  const c={...value,lane:'guest'};
  if(response.headers.get('cache-control')!=='no-store'||!isGuestContext(c)||c.schemaVersion!==1
    ||c.sourceProject!==project||c.course!==course||c.classKey!==scope.classKey||c.cls!==scope.cls
    ||c.seat!==scope.seat||c.activity!==activity||c.round!==round)throw fail('context-unconfirmed');
  return c;
}

export function mountGuestLogin({host,login,trial,loginCard=false,document:doc=globalThis.document,disabled=()=>false}) {
  const details=doc.createElement('details'),summary=doc.createElement('summary');
  details.className='tlogin';summary.textContent=loginCard||trial?'訪客登入':'登入不了？用班級＋座號';details.append(summary);
  let fields=details;
  if(loginCard){summary.className='linkbtn';details.style.borderTop='0';}
  if(trial){
    const direct=doc.createElement('button');direct.type='button';direct.className='btn primary';direct.textContent='直接體驗';direct.dataset.trialEntry='';
    direct.onclick=async()=>{if(direct.disabled||disabled())return;direct.disabled=true;try{await trial();}catch{direct.disabled=false;error.textContent='體驗模式暫時無法開啟，請重新整理後再試。';}};
    details.append(direct);
  }
  if(loginCard||trial){
    fields=doc.createElement('details');
    const backup=doc.createElement('summary');backup.textContent='學生備用登入';backup.className='linkbtn';
    fields.append(backup);details.append(fields);

  }
  const form=doc.createElement('form');form.className='ybs-login';form.autocomplete='off';
  for(const [name,title,placeholder] of [['cls','班級','例如 901'],['seat','座號','1–60']]) {
    const label=doc.createElement('label'),input=doc.createElement('input');label.textContent=title;
    input.name=name;input.type='text';input.inputMode='numeric';input.required=true;input.maxLength=name==='cls'?3:2;
    input.pattern=name==='cls'?'[1-9][0-9]{2}':'[0-9]{1,2}';input.placeholder=placeholder;
    label.append(input);form.append(label);
  }
  const note=doc.createElement('p');note.textContent='備用登入需經老師核可方能使用，未經核可者作業紀錄可能遺失。';note.style.fontSize='17px';
  const button=doc.createElement('button');button.type='submit';button.className='btn primary';button.textContent='用班級＋座號開始';
  const error=doc.createElement('p');error.setAttribute('role','alert');
  form.append(button);form.onsubmit=async event=>{
    event.preventDefault();if(button.disabled||disabled())return;
    button.disabled=true;error.textContent='';
    try{const value=guestScope({cls:form.querySelector('[name="cls"]').value,seat:form.querySelector('[name="seat"]').value});await login(value);}
    catch(e){error.textContent=e.code==='guest-seat-required'?'請填三位數班級及 1–60 號座號。':'班座登入尚未完成，請確認班座或稍後重試。';}
    finally{button.disabled=false;}
  };
  fields.append(note,form,error);host.append(details);return {details,button};
}

export function showGuestPending({value,host,next,document:doc=globalThis.document}) {
  if(!guestCompletion(value))return false;
  host.className='verdict';host.replaceChildren();
  const title=doc.createElement('h3');title.textContent=GUEST_PENDING;host.append(title);
  const note=doc.createElement('p');note.textContent='老師核可後會存到你的帳號；請用老師連結或新建的正式帳號查看。';note.style.fontSize='17px';host.append(note);
  if(next){const b=doc.createElement('button');b.type='button';b.className='btn primary';b.textContent='下一關';b.onclick=next;host.append(b);}
  host.hidden=false;return true;
}
