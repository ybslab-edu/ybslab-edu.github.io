// Fullrev only. Missing configuration stops; there is no legacy client.
const YBS=ybsFullrevFacade(typeof YBS_FULLREV_CONFIG==='undefined'?null:YBS_FULLREV_CONFIG);
function ybsFullrevFacade(config) {
  const ready = Promise.resolve().then(() => {
    if (!config || config.enabled !== true) throw Object.assign(new Error('configuration-pending'), {code:'configuration-pending'});
    return import('./fullrev-client.mjs?v=d205ca93de006a96dcad29f6ce12c388b1a6559becc217c2daeb4fa5d714118d');
  }).then(m => m.createBrowserClient(config));
  // 先掛失敗處理；設定未就緒不啟動舊專案。
  ready.catch(() => {});
  let current = null, hasPendingAnswer = () => false, notify = () => {};
  ready.then(client => {
    hasPendingAnswer = client.hasPendingAnswer;
    client.subscribe(state => {
      const previousUid=current?.uid;current = state.profile; notify(state.status);
      if(previousUid!==current?.uid)window.dispatchEvent(new CustomEvent('ybs-report-auth',{detail:{uid:current?.uid||null}}));
    });
  }).catch(() => {});
  const call = name => (...args) => ready.then(client => client[name](...args));
  const mount = (name, args) => import('./fullrev-ui.mjs?v=d205ca93de006a96dcad29f6ce12c388b1a6559becc217c2daeb4fa5d714118d')
    .then(m => m[name]({client:ready, ...args}));
  return Object.freeze({fullrev:true, enabled:()=>true, profile:()=>current,
    firebaseSession:call('session'), logout:call('logout'), retry:call('retry'),
    hasPending:()=>hasPendingAnswer(), status:f=>{notify=f;},
    mountActivity:cfg=>import('./fullrev-activities.mjs?v=d205ca93de006a96dcad29f6ce12c388b1a6559becc217c2daeb4fa5d714118d').then(m=>mount('mountActivity', {cfg:m.activityConfig(cfg)})),
    mountGrowth:()=>mount('mountGrowth', {}), mountTeacher:()=>mount('mountTeacher', {}),
    // 舊頁尚未轉換時拒絕自報／匿名補寫，正式答案只能經 Worker。
    submit:()=>false, submitGuest:()=>false, flush:()=>false, flushGuest:()=>false,
    guest:()=>false, leaveGuest:()=>{}, endBrowserSession:call('logout'),
    button:async(el,ok,bad)=>{
      try { await (await import('./fullrev-ui.mjs?v=d205ca93de006a96dcad29f6ce12c388b1a6559becc217c2daeb4fa5d714118d')).mountLogin({client:await ready,host:el,onLogin:ok}); }
      catch { bad?.('登入服務尚未就緒，請找老師。'); }
    },
  });
}

// 提示放在原按鈕下方，連點或按 Enter 都不會按到放棄。只在提示期間查詢待送狀態。
const ybsLogoutPending = (() => {
  let notice;
  function clear() {
    if (!notice) return;
    clearInterval(notice.timer);
    notice.box.remove();
    notice = null;
  }
  return (anchor, logout, retry) => {
    if (!YBS.hasPending()) { clear(); return false; }
    const uid = YBS.profile()?.uid;
    if (notice && notice.anchor === anchor && notice.uid === uid) return true;
    clear();
    if (!document.getElementById('ybs-logout-pending-style')) {
      const style = document.createElement('style');
      style.id = 'ybs-logout-pending-style';
      style.textContent = `
        body .ybs-logout-pending {
          display:flex;flex-wrap:wrap;align-items:center;gap:10px;
          margin:8px 0;padding:12px;border-left:4px solid var(--warn,var(--orange));
          background:var(--surface);color:var(--ink);font-size:var(--text-min,17px);text-align:left
        }
        body .ybs-logout-pending .btn {min-height:44px;margin:0;padding:8px 12px;font:inherit;cursor:pointer}
        body .ybs-logout-pending .discard {
          clip-path:none;background:transparent;color:var(--warn,var(--orange));border:1px solid currentColor
        }
        body .ybs-logout-pending .discard:hover {background:var(--warn-soft,var(--orange-soft))}
        body .account-menu .ybs-logout-pending > * {width:100%}
        .notice:has(+ .ybs-logout-pending) {display:none}
      `;
      document.head.appendChild(style);
    }
    const box = document.createElement('div'), message = document.createElement('strong');
    box.className = 'ybs-logout-pending';
    box.setAttribute('role','status');
    message.textContent = anchor.matches('.notice') ? '答案還沒送到，請回活動重試上傳。' : '答案還沒送到。';
    box.append(message);
    function action(label, kind, run) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'btn ' + kind;
      button.textContent = label;
      button.onclick = run;
      box.append(button);
    }
    if (retry && !retry.hidden) action('重試上傳', 'primary', () => retry.click());
    const current = () => YBS.profile()?.uid === uid && YBS.hasPending();
    action('放棄未送的答案並登出', 'discard', () => {
      if (notice?.box !== box) return;
      clear();
      if (current()) return logout();
    });
    anchor.after(box);
    const timer = setInterval(() => {
      if (!anchor.isConnected || !current()) clear();
    }, 200);
    notice = {anchor, uid, box, timer};
    return true;
  };
})();
