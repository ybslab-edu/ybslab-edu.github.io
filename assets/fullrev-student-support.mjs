// 僅接收 Worker 的另一題投影；不產生或推算目前題目的答案。
const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
const previous=new WeakMap();
export function highlightChangedNumbers(host,q){
 const key=q.type+':'+(q.data.mode||'')+':'+(q.data.heading||''),old=previous.get(host);
 const elements=[...host.querySelectorAll('p'),...host.querySelectorAll('td'),...host.querySelectorAll('th')];
 const texts=elements.map(e=>e.textContent);previous.set(host,{key,texts});
 if(!old||old.key!==key)return;
 elements.forEach((e,i)=>{
  // 只處理純文字題面，保留互動欄位與圖形。
  if(e.childNodes.length!==1||e.firstChild.nodeType!==3||old.texts[i]===texts[i])return;
  const before=(old.texts[i]||'').match(/\d+(?:\.\d+)?/g)||[];let n=0;
  const parts=texts[i].split(/(\d+(?:\.\d+)?)/g);e.replaceChildren();
  parts.forEach((part,j)=>{const el=node(j%2&&part!==before[n++]?'mark':'span',part);
   if(el.tagName==='MARK'){el.className='changed-number';el.setAttribute('title','這組的新數值');el.style.cssText='background:var(--highlight,#fff0ad);color:var(--ink,#211b17);border-bottom:2px solid currentColor;padding:0 2px';}e.append(el);});
 });
}
// 草稿以原題比對。只在顯示提示時，依這一題的第一筆觀看紀錄換掉舊例句。
export const displayHint=d=>d?.hint?.replace('離海纜登陸站 50 公里內','離海纜登陸站 50 公里以內（剛好 50 也算）');
// 下學期排的是 AI，不是程式設計。
export const displayLearning=text=>text?.replace('下學期還會加上「怎麼命令電腦」——程式設計。','下學期來看 AI 怎麼從資料學會。');
export function displayGuide(d){
 const {guide}=d;
 if(d.mode!=='select'||d.heading!=='猜下一支推薦'||typeof guide!=='string')return guide;
 const first=d.references?.[0];
 const match=typeof first==='string'&&/^(看完|滑掉)：([^｜]+)｜([^、｜]+、[^、｜]+)$/.exec(first);
 if(!match)return guide;
 const [,action,title,tags]=match;
 return guide.replace(/例如第 1 支「[^」]+」的標籤是「[^」]+」，你(?:看完|滑掉)了，這兩個標籤各 [+-]1。/,
  ()=>`例如第 1 支「${title}」的標籤是「${tags}」，你${action}了，這兩個標籤各 ${action==='看完'?'+1':'-1'}。`);
}

export function mountHintExample({host,example,renderQuestion,onClose=()=>{}}){
 host.replaceChildren();
 if(!example?.question?.data||!Object.hasOwn(example,'answer')){const back=node('button','回原題繼續做');back.type='button';back.className='btn';back.onclick=onClose;host.append(node('p','本關不提供示範'),back);return {dispose(){host.replaceChildren();}};}
 host.append(node('h3','第 3 層：另一題示範'),node('p','用另一組資料練習，再回原題自己做。'));
 const stage=node('section'),answer=node('p'),back=node('button','回原題繼續做');back.type='button';back.className='btn';back.onclick=onClose;
 host.append(stage,answer,back);
 const d=example.question.data,a=example.answer;
 const carry=d.mode==='photo'&&Array.isArray(a)?{n:a[0],d:a[1],answers:[a.slice(2)]}:undefined;
 const handle=renderQuestion(example.question,stage,{changed(){},demonstration:true,shell:false,carry});
 // 用另一題的授權解答填示範欄位，再停用操作；不觸發原題的 changed／送出。
 for(const input of stage.querySelectorAll('[data-answer-field]')){
  const k=input.dataset.answerField,v=d.mode==='ascii-encode'&&Array.isArray(a)?a.join(' '):a&&typeof a==='object'?a[k]:a;
  if(v!==undefined){input.value=String(v);input.oninput?.();}
 }
 for(const b of stage.querySelectorAll('[data-bit]'))if(a?.[Number(b.dataset.bit)]===1)b.click();
 if(d.cards&&Array.isArray(a))for(const k of a)stage.querySelector(`[data-pool-index="${k}"]`)?.click();
 for(const b of stage.querySelectorAll('[data-choice]')){
  if(b.dataset.row===undefined)continue;
  const v=Array.isArray(a)?a[Number(b.dataset.row)]:a;if(Number(b.dataset.choice)===v)b.click();
 }
 for(const b of stage.querySelectorAll('[data-multi-index]'))if(Array.isArray(a)&&a.includes(Number(b.dataset.multiIndex)))b.click();
 for(const b of [...stage.querySelectorAll('button'),...stage.querySelectorAll('input'),...stage.querySelectorAll('select')])b.disabled=true;
 // 解答獨立顯示；不改原題的 handle、已填內容、送出與進度。
 const describe=v=>Array.isArray(v)?v.map(describe).join('、'):v&&typeof v==='object'?Object.entries(v).map(([k,x])=>k+'：'+describe(x)).join('；'):d.cards&&Number.isInteger(v)?d.cards[v]??String(v):d.options&&Number.isInteger(v)?d.options[v]??String(v):String(v);
 answer.textContent='示範解答：'+describe(example.answer);
 if(example.performance&&handle.feedback){const play=node('button','播放這題示範');play.type='button';play.className='btn';play.onclick=()=>handle.feedback(example.performance);host.append(play);}
 for(const text of example.notes||[])host.append(node('p',text));
 return {dispose(){handle?.dispose?.();host.replaceChildren();}};
}

// 只讀登入者本人的伺服器名冊；班座不從帳號字串或本機輸入推算。
export async function readConfirmedPerson(client,course,value,{missing=()=>{}}={}){
 const profile=client.state().profile;
 if(!profile||profile.owner||!['google.com','password'].includes(profile.provider))return null;
 // 新 Worker 在同一進度回應確認名冊；欄位存在卻未確認時不得退回 SDK。
 if(Object.hasOwn(value,'person')){
  const {auth}=await client.session();
  const row=value.person;
  if(auth.currentUser?.uid!==profile.uid||client.state().profile?.uid!==profile.uid||value.course!==course||value.authorization?.uid!==profile.uid
    ||value.authorization?.provider!==profile.provider||value.authorization?.owner!==false)return null;
  const valid=row?.subject===value.subject&&Number.isInteger(row.cls)&&row.cls>=100&&row.cls<=999
    &&Number.isInteger(row.seat)&&row.seat>=1&&row.seat<=60;
  if(!valid)return null;
  missing(row.missing===true);
  return row.confirmed===true&&row.missing===false?{subject:row.subject,studentId:row.studentId,cls:row.cls,seat:row.seat,
   displayName:typeof row.displayName==='string'?row.displayName.trim():''}:null;
 }
 const session=await client.session(),{auth}=session,user=auth.currentUser;
 if(user?.uid!==profile.uid)return null;
 const {claims}=await user.getIdTokenResult(),provider=claims.firebase?.sign_in_provider;
 if(provider!==profile.provider||typeof claims.email!=='string'||provider==='google.com'&&claims.email_verified!==true)return null;
 const email=claims.email.toLowerCase();
 if(!(provider==='password'?/^cgjh\d{3,12}@ybslab-edu\.github\.io$/:/^[a-z0-9._%+-]+@cgjh\.hcc\.edu\.tw$/).test(email))return null;
 const db=session.db||await session.ensureDb?.();
 if(!db||client.state().profile?.uid!==profile.uid)return null;
 const ref=await db.doc(`ybsCourses/${course}/roster/${email.replace('@ybslab-edu.github.io','@cgjh.hcc.edu.tw')}`).get({source:'server'});
 if(client.state().profile?.uid!==profile.uid)return null;
 missing(!ref.metadata?.fromCache&&!ref.exists);
 const row=ref.exists&&!ref.metadata?.fromCache&&ref.data();
 return row?.schemaVersion===1&&row.active===true&&row.subject===value.subject
  &&Number.isInteger(row.cls)&&row.cls>=100&&row.cls<=999&&Number.isInteger(row.seat)&&row.seat>=1&&row.seat<=60
  ?{subject:row.subject,cls:row.cls,seat:row.seat,displayName:typeof row.displayName==='string'?row.displayName.trim():''}:null;
}
export const personLabel=(person,{guest=false}={})=>{
 const name=!guest&&typeof person.displayName==='string'?person.displayName.trim():'';
 return person.cls+' 班 '+person.seat+' 號'+(name?' '+name:'');
};
