// 本機續作：session／版本、加密作答票及學生輸入；不保存明文私有題組或題解。
export const WORK_TTL=20*60*1000;
export const workExpiresAt=d=>Date.parse(d?.expiresAt);
export function questionStamp(value){
 const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
 const text=JSON.stringify(stable(value.question));let a=2166136261,b=5381;
 for(let i=0;i<text.length;i++){a=Math.imul(a^text.charCodeAt(i),16777619);b=Math.imul(b,33)^text.charCodeAt(i);}
 return [value.sid,value.question.slot,(a>>>0).toString(16)+(b>>>0).toString(16)].join(':');
}
export function createWorkStore({shared,project,course,now}){
 const prefix=`ybs:fullrev:work:${project}:`,coursePrefix=prefix+course+':';
 const keys=()=>{try{return Array.from({length:shared?.length||0},(_,i)=>shared.key(i)).filter(k=>k?.startsWith(prefix));}catch{return [];}};
 const remove=k=>{try{shared?.removeItem(k);return true;}catch{return false;}};
 const same=(a,b)=>JSON.stringify(a&&{...a,needsVersionCheck:undefined})===JSON.stringify(b&&{...b,needsVersionCheck:undefined});
 const localExpired=new Map();
 function entries(expired){return keys().flatMap(key=>{try{const v=JSON.parse(shared.getItem(key));if(v?.v!==1||!Number.isFinite(v.savedAt)||v.savedAt>now()||workExpiresAt(v.d)<=now()){remove(key);return [];}if(now()-v.savedAt>=WORK_TTL){if(expired)expired.set(key,v);else if(remove(key))localExpired.set(key,v.d);return [];}return [[key,v]];}catch{remove(key);return [];}});}
 const canRecoverExpired=(d,old,fresh,checkStamp)=>!d.pending&&!d.blocked&&workExpiresAt(d)>now()&&(
  (!checkStamp||d.stamp===old.stamp)&&d.input?.stamp===d.stamp&&Number.isFinite(d.input?.savedAt)
   &&d.input.savedAt<=now()&&now()-d.input.savedAt<WORK_TTL&&d.input.savedAt>(old.input?.savedAt??-Infinity)
  ||fresh&&(!d.input||d.input.stamp===d.stamp&&Number.isFinite(d.input.savedAt)&&d.input.savedAt<=now()&&now()-d.input.savedAt<WORK_TTL));
 return {
  read(uid){return Object.fromEntries(entries().filter(([key,v])=>key.startsWith(coursePrefix)&&v.d?.uid===uid).map(([,v])=>[v.d.activity+':'+v.d.round,v.d]));},
  write(uid,drafts,previous={},onSaved=()=>{},{expiredBefore={},onExpired=()=>{},fresh=false}={}){if(!uid||!shared?.setItem)return false;
   const expired=new Map(),current=new Map(entries(expired)),keyFor=d=>`${coursePrefix}${d.activity}:${d.round}:${uid}`;let accepted=true;
   const scopes=new Set([...Object.keys(previous),...Object.keys(drafts)]),touched=new Set([...scopes].map(scope=>keyFor(drafts[scope]||previous[scope])));
   for(const key of expired.keys())if(!touched.has(key)){remove(key);localExpired.delete(key);}
   // 只修改此分頁看過且仍未被其他分頁更新的草稿；空清單不是全域清除。
   try{for(const scope of scopes){
     const before=previous[scope],d=drafts[scope],key=keyFor(d||before),stored=current.get(key)?.d,ttl=expiredBefore[scope]??localExpired.get(key);
     // 僅本次觀察到且仍與成功快照相符的 TTL 草稿可承接新輸入；缺席不是續作授權。
     // 新輸入寫入失敗時保留原紀錄，供下次重試比較；讀取仍會淘汰過期紀錄。
     if(expired.has(key)){
       const old=expired.get(key).d;
       if(d&&!same(old,before)){remove(key);localExpired.delete(key);onExpired(scope,null);accepted=false;continue;}
       if(d&&!canRecoverExpired(d,old,fresh,true)){if(remove(key)){localExpired.set(key,old);onExpired(scope,old);}accepted=false;continue;}
     }else{
       if(same(stored,d)){localExpired.delete(key);onExpired(scope,null);onSaved(scope,d);continue;}
       if(stored===undefined&&d&&ttl&&same(ttl,before)){
         if(!canRecoverExpired(d,ttl,fresh,false)){onExpired(scope,ttl);accepted=false;continue;}
       }else if(!same(stored,before)){localExpired.delete(key);onExpired(scope,null);accepted=false;continue;}
     }
     if(d)shared.setItem(key,JSON.stringify({v:1,savedAt:now(),d}));else if(!remove(key)){accepted=false;continue;}
     localExpired.delete(key);onExpired(scope,null);onSaved(scope,d);
    }return accepted;}catch{return false;}},
  purge(uid){for(const [k,v] of localExpired)if(v?.uid===uid)localExpired.delete(k);for(const [key,v] of entries())if(v.d?.uid===uid)remove(key);},
  retain(uid){for(const [k,v] of localExpired)if(v?.uid!==uid)localExpired.delete(k);for(const [key,v] of entries())if(v.d?.uid!==uid)remove(key);}
 };
}
