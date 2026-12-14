// 身分確認只使用原有登入流程；逾時不重讀，也不把未知授權當成學生。
export const IDENTITY_TIMEOUT_MS=15000;
export const identityReady=state=>!!state.profile?.provider&&typeof state.profile.owner==='boolean';
export function identityStep(work,timeout=IDENTITY_TIMEOUT_MS){
 let timer;
 return Promise.race([Promise.resolve().then(()=>typeof work==='function'?work():work),new Promise((_,reject)=>{
  timer=setTimeout(()=>reject(Object.assign(Error('登入確認逾時，請重新整理或重新登入。'),{code:'request-timeout'})),timeout);
 })]).finally(()=>clearTimeout(timer));
}
export function assertIdentity(state){
 if(state.profile&&!identityReady(state))throw Object.assign(Error('身分尚未確認，請重新登入。'),{code:'identity-unconfirmed'});
}

export const identityMessage=error=>error?.code==='request-timeout'?'登入確認逾時，請重新整理或重新登入。':'登入服務尚未確認，請重新整理或重新登入。';
