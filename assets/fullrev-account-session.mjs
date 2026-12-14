// 與舊站相同：LOCAL 帳密登入另受不含身分／憑證的瀏覽器 session cookie 約束。
export function createAccountSession({document,location,project}){
 const cookie='ybs_fullrev_browser_'+project.replaceAll('-','_');
 const has=()=>{try{return String(document.cookie||'').split(';').some(c=>c.trim()===cookie+'=1');}catch{return false;}};
 return {
  isAccount:user=>!!user&&!user.isAnonymous&&/^cgjh\d{3,12}@ybslab-edu\.github\.io$/i.test(user.email||'')
    &&!!user.providerData?.length&&user.providerData.every(p=>p.providerId==='password'),
  has,
  mark(){try{document.cookie=cookie+'=1; Path=/; SameSite=Lax'+(location.protocol==='https:'?'; Secure':'');}catch{return false;}return has();},
  clear(){try{document.cookie=cookie+'=; Max-Age=0; Path=/; SameSite=Lax';}catch{}}
 };
}

// 選擇與有效的教師登入分開保存；此標記只控制還原，授權仍須查核 owner／enabled。
export function createTeacherSession({storage,project}){
 const key='ybs:fullrev:'+project+':teacher-remember';
 const read=suffix=>{try{return storage?.getItem(key+suffix);}catch{return null;}};
 return {
  preferred(value){if(typeof value==='boolean')try{storage?.setItem(key,value?'1':'0');}catch{}return read('')==='1';},
  has:user=>!!user?.uid&&user.providerData?.some(p=>p.providerId==='google.com')&&read(':uid')===user.uid,
  mark(uid){try{storage?.setItem(key+':uid',uid);}catch{}return read(':uid')===uid;},
  clear(){try{storage?.removeItem(key+':uid');}catch{}}
 };
}

export function mountTeacherRemember({client,host}){
 const doc=host.ownerDocument||document,label=doc.createElement('label'),input=doc.createElement('input');
 label.className='teacher-remember';label.style.cssText='display:flex;align-items:center;gap:8px;max-width:360px;text-align:left;font-size:17px';
 input.type='checkbox';input.name='teacherRemember';input.checked=client.teacherRemember?.()===true;
 input.style.cssText='width:20px;height:20px;min-height:20px;flex:0 0 auto';
 input.onchange=()=>client.teacherRemember?.(input.checked);
 const text=doc.createElement('span');text.textContent='這是我的電腦，保持登入';label.append(input,text);
 const note=doc.createElement('small');note.textContent='學校公用電腦請勿勾選。';
 note.style.cssText='display:block;max-width:360px;margin:4px 0';
 host.append(label,note);return input;
}
