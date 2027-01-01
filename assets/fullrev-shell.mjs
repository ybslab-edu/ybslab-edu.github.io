import {identityMessage,identityStep,identityReady,assertIdentity} from './fullrev-identity.mjs?v=1ac53ad1bb2562097f7b6f4cecae03a755a33f1c1d1398cc03cbcf7885791f47';
import {renderTeacherXP} from './fullrev-teacher-xp.mjs?v=1ac53ad1bb2562097f7b6f4cecae03a755a33f1c1d1398cc03cbcf7885791f47';
import {u401Feedback,U401_MARKS,showU401Journey,showU401Reflection} from './fullrev-u401.mjs?v=1ac53ad1bb2562097f7b6f4cecae03a755a33f1c1d1398cc03cbcf7885791f47';
import {U402_FEEDBACK_TABLE,U402_MARKS,u402Feedback,u402ResultSummary,renderU402ResultCard,showU402Reflection} from './fullrev-u402.mjs?v=1ac53ad1bb2562097f7b6f4cecae03a755a33f1c1d1398cc03cbcf7885791f47';
import {U403_MARKS,showU403Reflection} from './fullrev-u403.mjs?v=1ac53ad1bb2562097f7b6f4cecae03a755a33f1c1d1398cc03cbcf7885791f47';
import {answerValidation,activitySkeleton} from './fullrev-answer-ui.mjs?v=1ac53ad1bb2562097f7b6f4cecae03a755a33f1c1d1398cc03cbcf7885791f47';
import {mountGuestLogin,resetLoginForms,showGuestPending,guestCompletion,GUEST_PENDING} from './fullrev-guest.mjs?v=1ac53ad1bb2562097f7b6f4cecae03a755a33f1c1d1398cc03cbcf7885791f47';
import {displayGuide,displayHint,displayLearning,mountHintExample,readConfirmedPerson,personLabel} from './fullrev-student-support.mjs?v=1ac53ad1bb2562097f7b6f4cecae03a755a33f1c1d1398cc03cbcf7885791f47';
// 共用活動外框：正式題庫與判分由 Worker 管理；公開暖身只供不上傳的複習。
import {growth,ignoredNotice,int,versions,sameVersions} from './fullrev-progress.mjs?v=1ac53ad1bb2562097f7b6f4cecae03a755a33f1c1d1398cc03cbcf7885791f47';
import {WORK_TTL} from './fullrev-work-store.mjs?v=1ac53ad1bb2562097f7b6f4cecae03a755a33f1c1d1398cc03cbcf7885791f47';
import {enterTrial} from './fullrev-trial.mjs?v=1ac53ad1bb2562097f7b6f4cecae03a755a33f1c1d1398cc03cbcf7885791f47';
import {mountTeacherRemember} from './fullrev-account-session.mjs?v=1ac53ad1bb2562097f7b6f4cecae03a755a33f1c1d1398cc03cbcf7885791f47';

// 老師已核可的訪客紀錄（worker-guest-approved）算正式過關、可解鎖；其他匿名紀錄仍待審，不能過關。
export const creditedRecord=r=>r.provider!=='anonymous'||r.source==='worker-guest-approved';
export function bindActivityLogout(button,notMe,retry,logout){
 const request=(anchor,upload)=>{
  if(typeof ybsLogoutPending==='function'&&ybsLogoutPending(anchor,logout,upload))return;
  return logout();
 };
 button.onclick=()=>request(button,retry);
 notMe.onclick=()=>request(notMe.parentElement);
}
export function roundAccess(index,{owner=false,completed=[]}={}){
 const locked=!owner&&index>0&&!completed.includes(index-1);
 return {locked,reason:locked?`你要先完成第 ${index} 關，才能進入這一關。`:''};
}
export function startWaitMessage(retry,now=Date.now(),sending=false){
 const seconds=Math.max(0,Math.ceil((retry.retryAt-now)/1000));
 return seconds?`切換太快，請等 ${seconds} 秒`:retry.automatic||sending?'等待結束，正在重新載入題目…':'你可以按「重試上傳」繼續，答案已保留。';
}
export function recoveryMessage(state){
 if(!['ready','pending','sending'].includes(state.status))return '';
 return {recovering:'正在恢復連線，確認你的送出結果…',recovered:'已恢復連線，你剛才的送出結果已確認。',offline:'目前仍無法連線，你的答案仍留在這一頁。請稍後再試。'}[state.recovery]||'';
}

// 切窗事件共用一次請求；已確認進度（含過關回條）後 60 秒內不自動重讀。
export function createFocusRefresh(refresh,{now=Date.now,intervalMs=60000}={}){
 let last=-Infinity,inflight=null;
 const run=()=>{
  if(inflight)return inflight;
  if(now()-last<intervalMs)return Promise.resolve();last=now();
  const work=Promise.resolve().then(refresh);inflight=work;
  return work.finally(()=>{if(inflight===work)inflight=null;});
 };
 run.touch=()=>{last=now();};
 run.reset=()=>{last=-Infinity;inflight=null;};return run;
}
import {openTeacherQuestion,mountTeacherQuestion} from './fullrev-teacher-view.mjs?v=1ac53ad1bb2562097f7b6f4cecae03a755a33f1c1d1398cc03cbcf7885791f47';
// 短版題與原活動關卡分離；不引用過關、成績或上傳介面。
function warmupRandom(rnd) {
  if (typeof rnd !== 'function') throw new TypeError('暖身 rnd 必須是函式');
  const value = rnd();
  if (!Number.isFinite(value) || value < 0 || value >= 1)
    throw new RangeError('暖身亂數必須是 0（含）到 1（不含）的有限數字');
  return value;
}
const pick = (rnd, values) => values[Math.floor(warmupRandom(rnd) * values.length)];
// 公開暖身以第一個選項為解答；抽題後再重排，與正式判分題庫分離。
const firstOption = 0;
const choice = (prompt, options, review) => ({prompt, options, answer: firstOption, review});
const entry = (activity, id, gen) => ({course: '115-g9', activity, id: `${activity}:${id}`, gen});
const WARMUP_BANK = [
  entry('u2-01', 'pixels', rnd => choice(
    `${pick(rnd, ['背號', '照片中的字'])}模糊時，增加哪個設定通常更清楚？`,
    ['像素格子數', '檔案名稱長度', '螢幕音量'], '像素格子越多，通常能保留越多影像細節。')),
  entry('u2-01', 'colors', rnd => {const bits = pick(rnd, [1, 2, 3]); return choice(
    `每格用 ${bits} 位元，最多能表示幾種顏色？`,
    [String(2 ** bits), String(2 ** bits + 1), String(2 ** bits - 1)], '每多一個位元，可以表示的顏色數就加倍。');}),
  entry('u2-01', 'size', rnd => {const side = pick(rnd, [2, 4, 8]); return choice(
    `${side} × ${side} 的影像共有幾格像素？`,
    [String(side * side), String(side * side + 1), String(side * side - 1)], '影像的像素總數＝寬的格子數 × 高的格子數。');}),
  entry('u2-02', 'sample', rnd => choice(
    `每秒量 ${pick(rnd, [8, 16, 32])} 次聲音，描述的是哪個設定？`,
    ['取樣頻率', '影像解析度', '影片長度'], '取樣頻率就是每秒測量聲音的次數。')),
  entry('u2-02', 'frames', rnd => {const fps = pick(rnd, [2, 3, 4]), seconds = pick(rnd, [2, 3]); return choice(
    `${fps} fps 的影片，${seconds} 秒共有幾張畫面？`,
    [String(fps * seconds), String(fps * seconds + 1), String(fps * seconds - 1)], '畫面總張數＝每秒張數（fps）× 秒數。');}),
  entry('u2-02', 'storage', rnd => {const minutes = pick(rnd, [2, 3, 4]); return choice(
    `每分鐘用 10 MB，錄 ${minutes} 分鐘需要幾 MB？`,
    [String(minutes * 10), String(minutes * 10 + 10), String(minutes * 10 - 10)], '所需容量＝每分鐘的資料量 × 錄影分鐘數。');}),
  entry('u2-03', 'binary', rnd => {const high = pick(rnd, [2, 4, 8]); return choice(
    `只有代表 ${high} 和 1 的燈亮著，數字是多少？`,
    [String(high + 1), String(high), String(high + 2)], '二進位燈牌只要把亮著的燈所代表的數字加起來。');}),
  entry('u2-03', 'byte', rnd => {const bytes = pick(rnd, [1, 2, 3]); return choice(
    `${bytes * 8} 位元等於幾位元組？`,
    [String(bytes), String(bytes + 1), String(bytes * 8)], '8 位元＝1 位元組。');}),
  entry('u2-03', 'range', rnd => {const bits = pick(rnd, [1, 2, 3]); return choice(
    `${bits} 顆亮暗燈，最大能表示多少？`,
    [String(2 ** bits - 1), String(2 ** bits), String(2 ** bits + 1)], '從 0 開始計算，n 顆燈的最大數字是 2 的 n 次方減 1。');}),
  entry('u2-04', 'decode', rnd => {const code = pick(rnd, [65, 66, 67]); return choice(
    `編碼表：65→A、66→B、67→C；${code} 是哪個字？`,
    [String.fromCharCode(code), 'D', 'E'], '解碼時，要用相同編碼表把數字對回文字。');}),
  entry('u2-04', 'encode', rnd => {const code = pick(rnd, [65, 66, 67]); return choice(
    `編碼表：A→65、B→66、C→67；${String.fromCharCode(code)} 的編碼是？`,
    [String(code), '68', '69'], '文字可以依編碼表轉成數字儲存。');}),
  entry('u2-04', 'display', rnd => pick(rnd, [
    choice('存檔用 Big5，打開卻用 UTF-8，容易出現什麼？', ['亂碼', '音量變大', '容量自動加倍'], '存檔和讀取使用不同編碼，可能把文字解成亂碼。'),
    choice('編碼正確，卻顯示缺字方塊，應先檢查什麼？', ['字型是否有這個字', '滑鼠速度', '音量'], '字型提供文字的外觀，缺少字形時可能顯示方塊。')
  ])),
  entry('u2-05', 'information', rnd => choice(
    `整理${pick(rnd, ['飲料票數', '點餐紀錄'])}後，得出「最多人選紅茶，先訂紅茶」，屬於什麼？`,
    ['資訊', '尚未整理的原始資料', '電腦硬體'], '資料經整理並能幫助決定，就成為有用的資訊。')),
  entry('u2-05', 'type', rnd => pick(rnd, [
    choice('想讓同學勾選多種喜歡的飲料，用哪種題型？', ['核取方塊', '單選', '線性刻度'], '允許選多個答案時，適合用核取方塊。'),
    choice('想請同學自由寫下選擇的理由，用哪種題型？', ['簡答', '單選', '線性刻度'], '要蒐集自由表達的理由，適合用簡答。')
  ])),
  entry('u2-05', 'survey', rnd => choice(
    `問「你喜歡${pick(rnd, ['紅茶和綠茶', '唱歌和跳舞'])}嗎？」有什麼問題？`,
    ['一次問兩件事', '字數一定太少', '不能用問號'], '一題只問一件事，才能清楚知道回答的意思。'))
];


// 依日期辨認先前活動；week 是雲端活動 ID，不能拿來排序。
export function drawWarmup({current, activities, isOpen, bank = WARMUP_BANK, rnd = Math.random}) {
  if (!current?.date || typeof isOpen !== 'function') return [];
  const random = () => warmupRandom(rnd);
  const previous = activities.filter(a => a.course === current.course && a.date < current.date && isOpen(a))
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
  const sources = new Map(previous.map(a => [a.href.split('/')[1], a]));
  const seen = new Set();
  const pool = bank.filter(q => {
    if (q.course !== current.course || !sources.has(q.activity) || seen.has(q.id)) return false;
    seen.add(q.id); return true;
  });
  // 有界洗牌，不以重抽迴圈處理重複或題庫不足。
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 3).map(q => {
    const question = q.gen(random), order = question.options.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return {...question, id: q.id, source: sources.get(q.activity).title,
      options: order.map(i => question.options[i]), answer: order.indexOf(question.answer)};
  });
}

const checkWarmup = (question, answer) => Number.isInteger(answer) && answer === question.answer;

// 僅接收活動設定與容器，不取得 shell 狀態、身分、儲存或上傳介面。
function mountWarmup({cfg, main}) {
  if (typeof ACTIVITIES === 'undefined' || typeof isActivityOpen !== 'function') return;
  const current = ACTIVITIES.find(a => a.course === cfg.course && a.week === cfg.week);
  const draw = () => drawWarmup({current, activities: ACTIVITIES, isOpen: isActivityOpen});
  let questions = draw();
  if (!questions.length) return;
  const section = document.createElement('section');
  section.className = 'warmup'; section.id = 'warmup';
  section.setAttribute('aria-labelledby', 'warmup-title');
  main.querySelector('header').insertAdjacentHTML('afterend','<div id="warmup-slot"></div>');
  main.querySelector('#warmup-slot').append(section);
  const node = (tag, text, parent = section) => {
    const el = document.createElement(tag); el.textContent = text; parent.append(el); return el;
  };
  const button = (text, action, parent = section) => {
    const el = node('button', text, parent); el.type = 'button'; el.className = 'btn'; el.onclick = action; return el;
  };
  function render() {
    section.replaceChildren();
    node('h2', `開場暖身 ${questions.length} 題`).id = 'warmup-title';
    node('p', '快速複習前幾週，可隨時跳過；不影響過關、成績或 XP，答案不上傳。');
    button('跳過暖身', () => {section.hidden = true; main.querySelector('#b-send').focus();});
    button('開始暖身', () => showQuestion(0, []));
  }
  function showQuestion(index, results) {
    section.replaceChildren();
    const q = questions[index];
    node('h2', `暖身 ${index + 1}／${questions.length}`).id = 'warmup-title';
    node('p', `複習：${q.source}`).className = 'small';
    node('p', q.prompt);
    const options = node('div', ''); options.className = 'warmup-options';
    q.options.forEach((text, answer) => button(text, () => {
      const next = [...results, {q, answer}];
      if (index + 1 < questions.length) showQuestion(index + 1, next);
      else showResults(next);
    }, options));
    button('跳過暖身', () => {section.hidden = true; main.querySelector('#b-send').focus();});
    section.querySelector('h2').tabIndex = -1; section.querySelector('h2').focus();
  }
  function showResults(results) {
    section.replaceChildren();
    const title = node('h2', '暖身完成，回顧一下'); title.id = 'warmup-title'; title.tabIndex = -1;
    const list = node('ol', '');
    results.forEach(({q, answer}) => {
      const item = node('li', '', list);
      node('p', `${checkWarmup(q, answer) ? '✓ 答對' : '✗ 答錯'}｜${q.prompt}`, item);
      node('p', `你的答案：${q.options[answer]}；正確答案：${q.options[q.answer]}。`, item);
      node('p', q.review, item);
    });
    button('進入活動', () => {section.hidden = true; main.querySelector('#b-send').focus();});
    title.focus();
  }
  render();
  return () => {questions = draw(); section.hidden = !questions.length; render();};
}

const node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
const text=value=>Array.isArray(value)?value.join(''):value||'';
const para=(host,value)=>{if(value){const p=node('p',text(value));host.append(p);return p;}};
// 原生燈牌／容量題面沒有 hint、guide；保留舊站公開教學提示，不含特定題目的解答。
export function questionHints(question) {
 const d=question?.data||{},type=question?.type||'';
 if(d.mode==='form-volunteer-sheet-v2')return {
  direction:['你先確認收件截止後的處理順序，再核對完整副本與指定案例。','你把標記與排除分開看；選填空白與有效重複不等於無效回覆。','你從初始副本比較所選欄位，核對欄名、保留順序與衝突回覆。','你先核對目前篩選，再逐職務數回覆；圖表與補招建議要使用同一份統計。'][d.round],
  steps:['先看資料規格與原始表，再核對備份的三個查核項目，最後分類指定儲存格或列對。','先套用格式，逐列核對同意、必填與期待程度，再勾選排除；指定列可以同時有多個原因。','改設定後重新執行，再查看保留與移除區；同代號但內容不同的回覆需要另外核對。','套用篩選後填寫並記錄統計，選來源與標題重新製圖，再讀百分比並比較需求缺口。'][d.round]};
 let direction='',steps='';
 if(type.startsWith('binary-encode')){direction='最右邊代表 1，往左每顆都是右邊的 2 倍。';steps='從最大的燈開始想：放得下就點亮，再看剩多少；最後把亮燈代表的數字加起來核對。';}
 else if(type.startsWith('binary-decode')){direction='只加亮著的燈下面的數字。';steps='先找出亮燈，再由左到右逐一相加；暗燈不加。';}
 else if(type==='minimum-bits-v1'){direction='每多一顆燈，能表示的數量就加倍。';steps='從 1 顆最大 1 開始，每多一顆就把最大值乘 2 再加 1，直到能包含題目的最大數字。';}
 else if(type==='capacity-conversion-v1'){direction='8 位元＝1 位元組；1 KiB＝1024 位元組，KB、MB、GB 每級用 1000。';steps='先確認原單位和目標單位；大單位換小單位要乘，小換大要除，最後逐欄檢查單位。';}
 else if(type==='recording-capacity-v1'){direction='1 GB＝1000 MB；所需容量＝分鐘 × 每分鐘 MB。';steps='先把卡片容量換成 MB，再比較每種畫質能否錄完整場；最多分鐘用容量除以每分鐘 MB，取整數部分。';}
 return {direction:displayHint(d)||direction,steps:displayGuide(d)||steps};
}
export async function mountStudentLogin({client,host,onLogin,onTrial,explain,explainTeacher=explain,active=()=>true}){
 const loginCard=host.dataset.loginCard==='true';
 const form=node('form');form.className='ybs-login';form.autocomplete='off';
 form.innerHTML=`<label>帳號<input name="account" inputmode="text" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="cgjh＋學號"></label><div><label for="activity-password">密碼</label><div class="ybs-password"><input id="activity-password" name="password" type="password" autocomplete="current-password" autocapitalize="off" spellcheck="false" placeholder="cgjh＋身分證字號"><input type="button" class="ybs-password-toggle" value="顯示" aria-label="顯示密碼" aria-pressed="false" aria-controls="activity-password"><svg class="ybs-password-icon" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg></div></div><button type="submit" class="btn primary">登入</button>`;
 const account=form.querySelector('[name="account"]'),password=form.querySelector('[name="password"]'),submit=form.querySelector('button'),toggle=form.querySelector('.ybs-password-toggle');
 toggle.onclick=()=>{const show=password.type==='password';password.type=show?'text':'password';toggle.value=show?'隱藏':'顯示';toggle.setAttribute('aria-label',show?'隱藏密碼':'顯示密碼');toggle.setAttribute('aria-pressed',String(show));};
 const error=node('div');error.className='gerr';error.setAttribute('role','alert');
 const secondary=node('div');secondary.className='tlogin';secondary.setAttribute('role','group');secondary.setAttribute('aria-label','其他登入方式');const actions=[submit];
 let remember;
 async function run(kind,guest){
  if(!active()||submit.disabled)return;actions.forEach(b=>b.disabled=true);submit.textContent='登入中…';error.textContent='';
  try{const p=await client.login(kind,guest||account.value,password.value,...(kind==='owner'?[{rememberTeacher:remember.checked}]:[]));if(!active())return;resetLoginForms(host);await onLogin(p);}
  catch(e){if(!active())return;password.value='';error.textContent=kind==='owner'?explainTeacher(e):/invalid-account|auth\/(?:invalid|wrong|user-not)/.test(e.code||'')?'帳號或密碼不對，請再確認；還是不行請告訴老師。':explain(e);}
  finally{if(active()){actions.forEach(b=>b.disabled=false);submit.textContent='登入';}}
 }
 form.onsubmit=e=>{e.preventDefault();return run('password');};
 for(const [label,kind] of [...(client.studentGoogleLogin===true?[['學生 Google 登入','google']]:[]),[loginCard?'教師登入':'教師 Google 登入','owner']]){if(kind==='owner')remember=mountTeacherRemember({client,host:secondary});const b=node('button',label);b.type='button';b.className='linkbtn';if(kind==='owner')b.dataset.teacherLogin='';b.onclick=()=>run(kind);actions.push(b);secondary.append(b);}
 host.append(form,error);
 if(!loginCard)host.append(secondary);
 if(client.course==='115-g9'){
  mountGuestLogin({host,loginCard,login:value=>run('guest',value),trial:onTrial,disabled:()=>submit.disabled});
 }
 if(loginCard)host.append(secondary);
}
// u2-06 相容教學殼僅在新版入口合併；不修改固定的 shared 來源。
export function mergeTaskSections(host){
 const task=host.querySelector('#task-instructions'),work=host.querySelector('#original-work');
 const section=work.parentElement,heading=work.querySelector('.work-heading');
 task.querySelector('.sec-h')?.remove();heading.querySelector('.sec-h')?.remove();
 heading.prepend(task.querySelector('#says'));work.prepend(heading);
 task.append(...section.childNodes);section.remove();
 task.classList.add('task-work');task.setAttribute('aria-label','任務與作答');
}
export async function mountActivityShell({client:promise,cfg,mountLogin,xpCore,explain,explainTeacher=explain,now=Date.now,collectionDeadline=()=>Infinity}){
 if(!cfg.sharedU206&&!document.head.querySelector('link[href*="fullrev-shell.css"]')){const css=node('link');css.rel='stylesheet';css.href='/assets/fullrev-shell.css?v=1ac53ad1bb2562097f7b6f4cecae03a755a33f1c1d1398cc03cbcf7885791f47';document.head.append(css);}
 const activity=typeof ACTIVITIES==='undefined'?null:ACTIVITIES.find(a=>a.course===cfg.course&&a.week===cfg.week);
 const courseClosed=()=>typeof COURSES!=='undefined'&&COURSES.some(c=>c.id===cfg.course&&!c.open);
 // OPEN 由舊站共用清單提供；日期與台灣週日邊界沿用 activities.js。
 const scheduleLocked=()=>courseClosed()||!activity||typeof isActivityOpen!=='function'||!isActivityOpen(activity);
 const week=cfg.termWeek??(activity&&typeof termWeekOf==='function'?termWeekOf(activity):null);
 const info=()=>cfg.rounds[round];
 const u401=cfg.course==='115-g9'&&cfg.week===10;
 const u402=cfg.course==='115-g9'&&cfg.week===11;
 const u403=cfg.course==='115-g9'&&cfg.week===12;
 // u4-02、u4-03 共用：送出檢查、送出期間鎖住作答、答錯後草稿與狀態保留。
 const refined=u402||u403;
 const u401Solved=new Map();let u401Route=null;
 const u402Solved=new Map();let u402PendingSummary=null;
 const u403Solved=new Map();let u403Note='';
 function u403Finish(){if(!u403||!handle)return;u403Note=handle.passNote?.()||u403Note;handle.complete?.(U403_MARKS[round]);u403Solved.set(round,stage.querySelector('.u403')?.cloneNode(true));}
 function u401Trail(){if(u401)showU401Journey(stage,completedRounds().filter(i=>i<round),u401Route);}
 function u401Finish(){if(!u401||!handle)return;handle.complete?.(U401_MARKS[round]);u401Solved.set(round,stage.querySelector('.u401')?.cloneNode(true));if(round===0)u401Route=handle.routeSummary?.()||u401Route;}
 function u402Finish(q){if(!u402||!handle)return;u402PendingSummary=u402ResultSummary(q||last?.question,handle);handle.complete?.(U402_MARKS[round]);u402Solved.set(round,stage.querySelector('.u402')?.cloneNode(true));}
 function u402DraftPayload(){if(!handle?.draft)return undefined;const base=handle.draft();return base&&typeof base==='object'&&submitted&&sentValue?{...base,sentValue}:base;}
 function saveU402Draft(){if(!refined||client.state().profile?.owner||!handle?.draft)return;try{if(client.saveInput?.(cfg.week,round,u402DraftPayload())===false)$('draft-notice').textContent='本機暫存目前無法使用，請保持此頁開啟。';}catch{}}

 const gate=node('section');gate.className='gate fullrev-activity';gate.id='gate';
 // 共用 u2-06、u2-07 使用卡片入口；其他活動沿用原介面。
 const u207Entry=cfg.sharedU207===true&&cfg.course==='115-g9'&&cfg.week===9;
 const loginCard=cfg.sharedU206===true&&cfg.course==='115-g9'&&cfg.week===8||u207Entry;
 if(loginCard){
  const back=node('a','← YBS Lab');back.href='../../';back.className='linkbtn';back.style.alignSelf='flex-start';
  const title=node('h1',week?`第 ${week} 週｜${cfg.title}`:cfg.title);gate.append(back,title);
 }
 if(u401){gate.append(node('h1','馬祖斷線了'));para(gate,'虛構搶修任務：海纜故障，你要把馬祖工作室接回世界。');}
 if(u403){
  gate.append(node('h1','Wi-Fi 死角在哪裡'));
  para(gate,'六連星後援會借了社區活動中心練應援，晚上要從現場直播。可是有人一走到角落，畫面就卡住。收不到訊號的地方叫做「死角」。你是現場的網路幫手，要找出死角，再幫路由器（發出 Wi-Fi 訊號的機器）換一個好位置。');
 }
 if(u402){
  gate.append(node('h1','貓島咖啡的訊息快遞'));
  para(gate,'你在海邊小島上的貓咪咖啡店「貓島咖啡」當網路值班員。今天你要把店長的貼圖送到大阪（日本）的熟客手上，讓店裡的裝置接上外面的網路，再帶客人從網址找到網站。');
 }
 const login=node('div');login.id='g-gbtn';if(loginCard)login.dataset.loginCard='true';gate.append(login);
 const identityBox=node('div');identityBox.id='g-who';identityBox.hidden=true;identityBox.innerHTML='<p id="g-whotext" aria-live="polite"></p><div class="btns" style="justify-content:center"><button type="button" class="btn" id="g-notme">不是我</button><button type="button" class="btn primary" id="g-isme" hidden>對，開始</button></div>';gate.append(identityBox);
 const main=node('div');main.className='wrap fullrev-activity'+(cfg.course==='115-g9'&&cfg.week===8?' fullrev-sheet-activity':'');main.id='main';main.hidden=true;
 main.innerHTML=`<header class="top" id="activity-header"><div class="header-bar"><a href="../../" class="header-back">← YBS Lab</a><span class="upload-status" aria-live="polite"><span class="sync" id="sync" hidden></span><button class="sync warn" id="b-retry" type="button" hidden>重試上傳</button></span><div class="header-account"><aside class="xp-header" id="xp-header" hidden aria-live="polite"><a href="../me/" title="查看我的成長紀錄"><b id="xp-level">成長紀錄</b><span class="xp-wide xp-separator" aria-hidden="true"> · </span><span class="xp-wide xp-mono" id="xp-total"></span></a></aside><details class="account" id="account"><summary id="account-toggle" aria-label="帳號選單"><span class="account-avatar" id="account-avatar" aria-hidden="true">生</span><span class="account-name" id="account-name">尚未登入</span></summary><div class="account-menu"><div class="account-info"><b id="who">尚未登入</b><p id="account-info">請先登入或填班級座號。</p></div><div id="xp-detail"><progress id="xp-progress" max="1" value="0" aria-label="升級進度" hidden></progress><span class="small" id="xp-next"></span></div><div id="account-activity-actions"></div><a class="account-action" id="account-growth" href="../me/">成長紀錄</a><button class="account-action" id="b-logout" type="button">登出</button></div></details></div></div><p id="progress-notice" class="small" role="status" hidden></p><nav class="rounds" id="rounds" aria-label="關卡"></nav><div class="activity-week" id="activity-week"></div><h1 id="activity-title"></h1><p class="activity-subtitle" id="activity-subtitle" aria-live="polite"></p><p id="round-unlock-hint" class="small" hidden>完成目前關卡後解鎖下一關</p><div id="restart-notice" class="restart-notice" hidden><span id="restart-message"></span></div></header><section class="sec task-work" id="task-instructions" aria-label="任務與作答"><div id="original-work"><div class="work-heading"><div class="order" id="says" aria-live="polite"></div><button class="btn" id="b-hint" type="button" title="先試著送出一次，就能看提示。" disabled>我需要提示</button></div><p class="round-status" id="round-status" aria-live="polite" aria-atomic="true"></p><p id="draft-notice" class="small" role="status" aria-live="polite"></p><div id="stage"></div><p id="unsent-notice" class="small" role="status" aria-live="polite" style="font-size:17px" hidden>這題還沒送出，換電腦前先按送出</p><div class="btns"><span id="send-control" class="send-control" role="group" aria-label="送出"><button class="btn primary" id="b-send" type="button" aria-describedby="send-hint" disabled>送出</button></span><span class="small" id="answer-status" aria-live="polite" aria-atomic="true">作答中</span><span class="streak" id="streak"></span><span class="small" id="send-hint" role="status" aria-live="polite" aria-atomic="true"></span><a id="quota-old" class="linkbtn" href="/ybs-old/" hidden>改用舊站</a></div><section class="verdict" id="verdict" hidden aria-live="polite"></section></div><aside class="hint-ladder" id="hint-ladder" aria-label="提示階梯"><div id="hint-content" aria-live="polite" aria-atomic="true"></div></aside></section>`;
 // 與 origin/main 的公開暖身題庫、抽題及選擇題回顧相同；不上傳、不參與過關。
 const clientWarmupReset=cfg.sharedU206||cfg.sharedU207||u401||refined?()=>{}:mountWarmup({cfg,main})||(()=>{});
 const lock=node('div');lock.id='activity-lock';lock.hidden=true;
 lock.innerHTML=`<div><h1></h1><p></p><p><a></a></p><p class="activity-unlock"><button type="button" class="linkbtn">教師解鎖</button></p></div>`;
 const deadline=collectionDeadline(activity);
 function lockMessage(ended=false){
  lock.querySelector('h1').textContent=ended?'已截止收件':courseClosed()?'本學年未開設這門課':'這個活動還沒開放';
  lock.querySelector('p').textContent=ended?'你已完成的紀錄都還在。':'請回到 YBS Lab 首頁，做老師這週指定的活動。';
  const link=lock.querySelector('a');
  link.textContent=ended?'查看成長紀錄':'← 回 YBS Lab 首頁';
  link.href=ended?'../me/':'/';
 }
 function showDeadline(state,code){
  if(!state.profile||state.profile.owner||now()<deadline)return false;
  const expired=state.ticketTiming?.activity===cfg.week&&state.ticketTiming.state==='expired';
  if(code!=='not-open'&&code!=='ticket-expired'&&!expired)return false;
  lockMessage(true);
  lock.hidden=false;main.hidden=true;gate.hidden=true;
  return true;
 }
 lockMessage();
 // 登入還原完成前，日期鎖不能推論目前是學生。
 gate.hidden=true;
 const loading=node('section');loading.className='wrap fullrev-activity';loading.id='activity-loading';loading.setAttribute('role','status');loading.setAttribute('aria-label','正在準備活動');loading.innerHTML=activitySkeleton;
 let restoringIdentity=true,identityFailed=false;
 const identityLoading={
  get active(){return restoringIdentity;},
  get failedState(){return identityFailed;},
  finish(){const was=restoringIdentity;restoringIdentity=false;loading.hidden=true;if(was)headerWrap.hidden=loginCard&&!u207Entry;return was;},
  pending(state){
   if(state.status==='signed-in'&&identityReady(state)){if(identityFailed)restoringIdentity=true;identityFailed=false;resetLoginForms(login);this.finish();}
   if(identityFailed)return true;
   if(state.profile&&!identityReady(state)){lock.hidden=true;gate.hidden=true;main.hidden=true;headerWrap.hidden=true;loading.hidden=false;return true;}
   if(!restoringIdentity)return false;
   lock.hidden=true;gate.hidden=true;main.hidden=true;headerWrap.hidden=true;loading.hidden=false;return true;
  },
  failed(){this.finish();identityFailed=true;lock.hidden=true;main.hidden=true;headerWrap.hidden=true;gate.hidden=false;login.hidden=false;identityBox.hidden=true;}
 };
 const header=main.querySelector('header'),headerWrap=node('div');headerWrap.className='wrap shell-header-wrap fullrev-activity'+(u207Entry?' fullrev-u207-entry':'');headerWrap.append(header);headerWrap.hidden=true;
 document.body.replaceChildren(headerWrap,gate,main,lock,loading);
 globalThis.window?.ybsTheme?.mount();
 const $=id=>header.querySelector('#'+id)||main.querySelector('#'+id),status=$('sync'),send=$('b-send'),verdict=$('verdict'),stage=$('stage'),nav=$('rounds');
 $('activity-title').textContent=cfg.title;
 $('activity-week').textContent=week?`第 ${week} 週`:'';
 $('activity-subtitle').textContent=cfg.rounds[0].name;
 const account=$('account'),toggle=$('account-toggle');
 const closeAccount=(focus=false)=>{account.open=false;if(focus)toggle.focus();};
 document.body.addEventListener('keydown',e=>{if(e.key==='Escape'&&account.open){e.preventDefault();closeAccount(true);}});
 document.body.addEventListener('click',e=>{if(!account.contains(e.target))closeAccount();});
 if(cfg.sharedU206===true&&cfg.course==='115-g9'&&cfg.week===8)return (await import('./fullrev-u206.mjs?v=1ac53ad1bb2562097f7b6f4cecae03a755a33f1c1d1398cc03cbcf7885791f47')).mountReleaseActivity({client:promise,cfg,mountLogin,xpCore,explain,explainTeacher,header,main,gate,login,identityBox,lock,scheduleLocked,showDeadline,closeAccount,identityLoading});
 let client;try{client=await identityStep(promise);}catch(e){identityLoading.failed();para(login,identityMessage(e)).setAttribute('role','alert');return;}
 let u207=null;
 if(cfg.sharedU207===true&&cfg.course==='115-g9'&&cfg.week===9){
  try{if(typeof cfg.prepareU207!=='function')throw Error('u207_entry_required');u207=await identityStep(()=>cfg.prepareU207({client,cfg,workerOrigin:YBS_FULLREV_CONFIG.workerOrigin,getCompleted:()=>completedRounds(),onComplete:finishLesson,managementHost:header}));}
  catch{identityLoading.failed();para(login,'教材尚未載入，請重新整理或告訴老師。');return;}
 }
 const lessonHost=u207?node('section'):null;
 if(lessonHost){main.classList.add('fullrev-u207');lessonHost.id='u207-lesson';main.prepend(lessonHost);}
 const lessonLoading=u207?node('div'):null;
 if(lessonLoading){lessonLoading.id='u207-lesson-loading';lessonLoading.setAttribute('role','status');lessonLoading.setAttribute('aria-label','正在準備活動');lessonLoading.innerHTML=activitySkeleton;lessonLoading.hidden=true;main.prepend(lessonLoading);}
 const lessonPending=value=>{main.classList.toggle('u207-mode-pending',value);header.classList.toggle('u207-mode-pending',value);if(lessonLoading)lessonLoading.hidden=!value;};
 const lesson=async()=>{
  const g=revision;
  if(u207&&!u207.ready()){lessonLoading.innerHTML=activitySkeleton;lessonPending(true);}
  try{await u207?.mountLesson(lessonHost,person);if(g!==revision)return false;main.classList.toggle('u207-v4-mode',!!u207?.v4());header.classList.toggle('u207-v4-mode',!!u207?.v4());rounds();controls();lessonPending(!!u207&&!u207.ready()&&!client.state().profile?.owner);return u207?.ready();}
  catch(error){if(g!==revision)return false;u207.clear();rounds();problem(error);lessonLoading.textContent='教材尚未確認，請重新讀取或告訴老師。';return false;}
 };
 function finishLesson(){
  revision++;read++;starting=reading=false;client.cancelStart?.();clearTimeout(pairTimer);pairTimer=null;
  handle?.dispose?.();handle=null;last=null;validation=null;mode='lesson-complete';
  stage.replaceChildren();verdict.replaceChildren();verdict.hidden=true;hintDemo?.dispose();hintDemo=null;
  $('hint-content').replaceChildren();main.classList.add('u207-complete');controls();
 }
 async function enter(){
  const p=client.state().profile;
  if(u207&&!p?.owner&&p?.provider!=='anonymous'&&(!result||!person)){confirmIdentity();return;}
  gate.hidden=true;main.hidden=false;
  if(!u207)return start(round);
  const g=revision;if(!await lesson()||g!==revision)return;
  return start(round);
 }
 let round=0,handle=null,last=null,key='',mode='loading',sentValue='',submitted=false,submitting=false,hint=0,identity='',revision=0,read=0,starting=false,reading=false,snapshot=null,result=null,before=null,lastLearning='',pairTimer=null,refreshWork=null,roundWork=Promise.resolve();
 let versionNotice='',teacherLogin=false,manualLogin=false,scheduleBlocked=false,loadProblem='',validation=null,restoringInput=false,confirmedInput='',sentInput='';
 const inputValue=()=>JSON.stringify(handle?.draft?.()??handle?.get?.());
 let waitTimer=null,waitMessage='',guestStorageKey='',guestRestore=null;const guestCompleted=new Map();
 const guestEpochs=['configVersion','unitEpoch','roundEpoch','classUnitEpoch'];
 const validGuestSummary=c=>versions(c?.controlVersions)&&guestEpochs.every((k,i)=>int(c[k],i===0?1:0));
 function saveGuestCompleted(savedAt=now()){try{
  if(!guestStorageKey)return;
  if(!guestCompleted.size){sessionStorage.removeItem(guestStorageKey);return;}
  sessionStorage.setItem(guestStorageKey,JSON.stringify({savedAt,rounds:[...guestCompleted].map(([i,v])=>[i,Object.fromEntries(['completed','status','verified','counted','attemptId','completionContext'].map(k=>[k,v[k]]))])}));
 }catch{}}
 async function restoreGuestCompleted(){
  guestCompleted.clear();guestStorageKey=client.state().profile?.provider==='anonymous'?roundKey()+':guest-completed':'';
  if(!guestStorageKey)return;
  const storageKey=guestStorageKey,g=revision,uid=client.state().profile.uid;
  const current=()=>g===revision&&storageKey===guestStorageKey&&uid===client.state().profile?.uid;
  try{const saved=JSON.parse(sessionStorage.getItem(storageKey));if(!Number.isFinite(saved?.savedAt)||saved.savedAt>now()||now()-saved.savedAt>=WORK_TTL||!Array.isArray(saved.rounds)){sessionStorage.removeItem(storageKey);return;}
   const receipts=saved.rounds.filter(entry=>Array.isArray(entry)&&entry.length===2&&Number.isInteger(entry[0])&&cfg.rounds[entry[0]]
    &&guestCompletion(entry[1])&&validGuestSummary(entry[1].completionContext));
   if(!receipts.length){sessionStorage.removeItem(storageKey);return;}
   // 控制版號涵蓋政策、重設與訪客退回；同版的本機回執只作待審展示，不逐關查庫。
   // 任一版號不符即淘汰該回執；不以其他關的 roundEpoch 猜測本關版本。
   const [probe]=receipts[0],c=await client.context(cfg.week,probe);if(!current())return;
   for(const [i,v] of receipts)if(sameVersions(c.controlVersions,v.completionContext.controlVersions)
    &&['configVersion','unitEpoch','classUnitEpoch'].every(k=>c[k]===v.completionContext[k])
    &&(i!==probe||c.roundEpoch===v.completionContext.roundEpoch))guestCompleted.set(i,v);
   saveGuestCompleted(saved.savedAt);
  }catch{if(current()){guestCompleted.clear();try{sessionStorage.removeItem(storageKey);}catch{}}}
 }
 const completedRounds=()=>u207&&!u207.ready()?[]:[...new Set([...(result?.records||[]).filter(r=>r.activity===cfg.week&&creditedRecord(r)).map(r=>r.round),...guestCompleted.keys()])];
 const access=i=>u207?.v4()?{locked:true}:roundAccess(i,{owner:!!client.state().profile?.owner,completed:completedRounds()});
 function startWait(){
  clearTimeout(waitTimer);waitTimer=null;
  const state=client.state(),retry=state.startRetry;
  if(!retry||retry.activity!==cfg.week||retry.round!==round||mode==='review'){waitMessage='';$('start-wait')?.remove();return;}
  waitMessage=startWaitMessage(retry,now(),state.status==='sending');
  let box=$('start-wait');if(!box){box=node('p');box.id='start-wait';box.setAttribute('role','status');stage.append(box);}
  box.textContent=waitMessage;
  if(retry.retryAt>now())waitTimer=setTimeout(()=>{startWait();controls();},Math.min(1000,retry.retryAt-now()));
 }
 function changed(){
  validation?.update();controls();
  const state=client.state();
  if(state.profile?.owner||restoringInput||mode!=='working'||state.pending||state.status==='sending'||!handle?.draft)return;
  // 截止時題目已過期，失焦不再插入暫存警告而推走送出按鈕。送出仍由 Worker 判定。
  if(now()>=deadline&&Date.parse(last?.expiresAt)<=deadline)return;
  if(refined)saveU402Draft();
  else{try{if(client.saveInput?.(cfg.week,round,handle.draft())===false)$('draft-notice').textContent='本機暫存目前無法使用，請保持此頁開啟。';}catch{}}
 }
 function checkSchedule(){
  if(client.state().profile?.owner||!scheduleLocked())return false;
  lockMessage();
  scheduleBlocked=true;u207?.clear();lessonHost?.replaceChildren();
  lock.hidden=teacherLogin;gate.hidden=!teacherLogin;main.hidden=true;send.disabled=true;mode='closed';
  return true;
 }
 // 從預設關卡開始；重整沿用本人最後一關，不先建立其他關卡的 Worker session。
 const firstRound=Math.max(0,cfg.rounds.findIndex(r=>r.managed!==false));
 const roundKey=()=>`ybs:fullrev:round:${client.project}:${cfg.course}:${cfg.week}:${client.state().profile?.uid}`;
 function restoreRound(){
  guestRestore=restoreGuestCompleted();
  const work=guestRestore;work.finally(()=>{if(guestRestore===work)guestRestore=null;});
  round=firstRound;
  const local=client.savedRound?.(cfg.week);if(Number.isInteger(local)&&cfg.rounds[local]?.managed!==false&&cfg.rounds[local]){round=local;return;}
  try{const saved=sessionStorage.getItem(roundKey());const n=Number(saved);if(saved!==null&&Number.isInteger(n)&&cfg.rounds[n]&&cfg.rounds[n].managed!==false)round=n;}catch{}
 }
 const catalog=()=>typeof ACTIVITIES==='undefined'?[]:ACTIVITIES.filter(a=>a.course===cfg.course)
  .map(a=>({...a,openedAt:typeof activityOpenAt==='function'?activityOpenAt(a):a.openedAt}));
 const explainProblem=e=>{const state=client.state();return state.profile?.owner?explainTeacher(e):explain(e,{...state,answerState:state.pending?undefined:handle?'page':undefined});};
 const pendingMessage=()=>{const state=client.state();return state.status==='sending'?'上傳中，請稍候，你的答案已保留。':state.uploadIssue?.startsWith('summary-')||state.uploadIssue==='storage-quota'?explainProblem({code:state.uploadIssue}):state.uploadIssue==='rate-limited'?'送出太密集，答案已保留；你可以稍候按「重試上傳」。':state.uploadIssue?'連線失敗，答案已保留；你可以稍候按「重試上傳」。':'上傳中，請稍候，你的答案已保留。';};
 // 頁首沿用待送摘要；按鈕旁另列連線、流量或額度的具體原因。
 const say=(value,{confirmedRosterMissing=false}={})=>{const label=recoveryMessage(client.state())||(!identityBox.hidden&&(confirmedRosterMissing||!result&&!client.state().pending)?'':client.state().pending?'上傳中，請稍候，答案已保留。':value||(guestCompletion(last)?GUEST_PENDING:'')||(last?.completed&&mode!=='passed'?'上傳中，正在確認雲端紀錄…':mode==='passed'&&last?.completed&&result&&!result.local?'✓ 紀錄已上傳給老師':''));status.textContent=label;status.title=label;status.hidden=!label;status.className='sync'+(label.startsWith('✓')?' ok':'');};
 const tool=(label,run)=>{const b=node('button',label);b.type='button';b.className='account-action';b.onclick=()=>{closeAccount();return run();};$('account-activity-actions').append(b);return b;};
 const restart=node('button','重新開始');restart.type='button';restart.className='btn';restart.hidden=true;restart.onclick=()=>start(round,true);$('restart-notice').append(restart);
 const claims=tool('老師已核發，重新確認',async()=>{try{await client.refreshClaims();await start(round,true);}catch(e){problem(e);}}),practice=tool('本機練習／示範',()=>{
  revision++;handle?.dispose?.();handle=null;last=null;stage.replaceChildren();mode='practice';verdict.hidden=true;send.disabled=true;say('');
  controls();stage.append(node('h3','這一關的說明'));if(typeof cfg.demonstrate==='function')cfg.demonstrate(stage);else para(stage,'請依這一關的任務說明練習。');
 });
 const reread=tool('重新讀取',()=>!handle&&mode==='loading'?start(round):client.state().profile?.provider==='anonymous'?start(round,true):refresh());reread.hidden=true;
 const gateReread=node('button','重新讀取');gateReread.type='button';gateReread.className='btn primary';gateReread.id='g-reread';gateReread.hidden=true;gateReread.onclick=async()=>{gateReread.disabled=true;rosterMissing=false;try{try{await client.refreshClaims();}catch(e){if(e.code!=='binding-pending')throw e;}await refresh();}catch(e){result=null;confirmIdentity(e);problem(e);}finally{gateReread.disabled=false;}};
 const notMe=identityBox.querySelector('#g-notme');notMe.hidden=true;
 identityBox.querySelector('.btns').append(identityBox.querySelector('#g-isme'),gateReread,notMe);
 // 每個本人／控制版本只查一次單筆名冊；不列名單、不持久保存，也不作為作答授權。
 let person=null,personKey='',rosterMissing=false,guestSeatUnavailable=false;
 async function readPerson(value){
  const profile=client.state().profile,requestRead=read;
  if(!profile||profile.owner||!['google.com','password'].includes(profile.provider))return null;
  const cacheKey=JSON.stringify([profile.uid,value.subject,value.controlVersions]);
  if(cacheKey===personKey)return person;
  return readConfirmedPerson(client,cfg.course,value,{missing:value=>{if(requestRead===read)rosterMissing=value;}});
 }
 function confirmIdentity(error){
  const confirm=identityBox.querySelector('#g-isme'),message=identityBox.querySelector('#g-whotext');
  if(!identityBox.hidden)reread.hidden=true;
  // 尚未顯示班座時仍保留換人入口，避免把未確認的帳號稱作「不是我」。
  notMe.hidden=false;notMe.textContent='切換帳號';
  const needsRoster=u207&&!client.state().profile?.owner&&client.state().profile?.provider!=='anonymous';
  if(rosterMissing){confirm.hidden=true;gateReread.hidden=false;message.textContent='你還沒加入班級名單，請告訴老師。';return;}
  const valid=!!result&&(!needsRoster||!!person);confirm.hidden=!valid;gateReread.hidden=valid;
  if(error?.code==='binding-pending'){message.textContent='身分尚待核發，請找老師確認後按「重新讀取」。';return;}
  if(error&&['auth/network-request-failed','request-timeout','read-model-pending'].includes(error.code)){message.textContent='連線或登入確認未完成，請按「重新讀取」重試；仍無法確認時請告訴老師。';return;}
  if(needsRoster&&!person){message.textContent='班級資料尚未確認，請按「重新讀取」重試或告訴老師。';return;}
  if(!valid){message.textContent='身分尚未確認，請重新讀取或告訴老師。';return;}
  notMe.textContent=person?'不是我':'切換帳號';
  if(person){$('who').textContent=personLabel(person);message.textContent=personLabel(person)+'，準備好開始了嗎？';}
  else{$('who').textContent='已登入';message.textContent='你的身分已登入，班級座號尚未確認。';}
 }
 function controls(){
  const state=client.state(),changed=handle?.get&&JSON.stringify(handle.get())!==sentValue;
  const teacher=!!state.profile?.owner;send.hidden=false;send.textContent=refined?'送出檢查':'送出';$('send-control').hidden=false;$('send-hint').hidden=false;$('answer-status').hidden=false;$('streak').hidden=teacher;$('b-hint').hidden=u401||refined;
  if(refined&&handle&&!teacher){
   handle.setFrozen?.(submitting||state.status==='sending'||Boolean(state.pending)||mode!=='working');
  }
  // 只提醒尚未獲確認的輸入；草稿仍留在原瀏覽器，不承諾跨裝置恢復。
  $('unsent-notice').hidden=teacher||mode!=='working'||!handle||!state.pending&&state.status!=='sending'&&inputValue()===confirmedInput;
  const modeReason={loading:loadProblem||'題目載入中，請稍候。',review:'你正在回看這一關；想重做時，請按「再做一次」。',closed:'這個活動還沒開放。',practice:'請選擇關卡開始作答。',unmanaged:'這一關尚待老師確認，請選其他關卡。','binding-pending':'身分尚待老師確認，請告訴老師。','teacher-pending':'已送出，等待老師確認。','guest-pending':GUEST_PENDING,'invalid-answer':loadProblem,confirming:loadProblem||'正在確認雲端紀錄，請稍候。',correct:'這組已答對，請按「下一組」。',passed:round+1<cfg.rounds.length?'這關已過關，可選下一關。':'這關已過關。'};
  const reason=u207&&!teacher&&!u207.ready()?'新版教材尚未確認，請重新讀取或告訴老師。':state.status==='restart-required'?loadProblem||explainProblem({code:'restart-required'})
   :state.status==='stale'?'請重新登入，再繼續作答。'
   :waitMessage?waitMessage
   :submitting||state.pending||state.status==='sending'?pendingMessage()
   :starting?'題目載入中，請稍候。'
   :mode!=='working'?modeReason[mode]||'請重新讀取題目。'
   :!handle?'題目尚未準備好，請重新讀取。'
   :teacher&&handle.isTeacherSolution?.()?handle.readyReason?.()
   :teacher&&handle.canCheck?.()!==true?'這個題型暫時無法在本機檢查。'
   :handle.ready&&!handle.ready()?handle.readyReason?.()||'請先完成所有小題。'
   :!changed&&submitted?'先修改答案再送出':'';
  send.disabled=!!reason;send.setAttribute('aria-disabled',String(!!reason));send.title=reason;
  const hint=$('send-hint'),hintText=mode==='correct'?'':reason;if(hint.textContent!==hintText)hint.textContent=hintText;
  const sendLabel=refined?'送出檢查':'送出';
  const control=$('send-control');control.tabIndex=reason?0:-1;control.setAttribute('aria-label',reason?sendLabel+'：'+reason:sendLabel);control.title=reason;
  $('quota-old').hidden=teacher||!(state.uploadIssue==='storage-quota'||loadProblem.includes('額度'));
  $('answer-status').textContent=mode==='review'?'回看紀錄':mode==='guest-pending'?GUEST_PENDING:mode==='passed'?'過關':mode==='correct'?'已送出：答對':mode==='confirming'?'正在確認':mode==='working'&&submitted&&!changed?(submitting||state.pending||state.status==='sending'?'還沒收到結果':'已送出：還不對'):'作答中';
  restart.hidden=state.status!=='restart-required';$('restart-notice').hidden=restart.hidden;$('restart-message').textContent=restart.hidden?'':loadProblem||explainProblem({code:state.restartRequired?'version-changed':state.ticketTiming?.state==='expired'?'ticket-expired':'restart-required'});claims.hidden=state.profile?.provider==='anonymous'||mode!=='binding-pending';
  practice.hidden=teacher||state.profile?.provider!=='anonymous'&&mode!=='binding-pending';
  $('b-retry').hidden=!gate.hidden||!state.pending;
  $('b-retry').disabled=!!state.startRetry&&state.startRetry.retryAt>now();
  const profile=state.profile;
  if(profile?.provider==='anonymous')$('who').textContent=state.guestIdentity?personLabel(state.guestIdentity,{guest:true})+'（待審）':'班座尚未確認';
  $('account-name').textContent=$('who').textContent||'尚未登入';
  $('account-avatar').textContent=teacher?'師':profile?.provider==='anonymous'?'訪':'生';
  $('account-info').textContent=teacher?'':profile?.provider==='anonymous'?'你的本次紀錄待老師審核，XP 僅供本次參考。':profile?(person?'你的班級座號已確認。':'你的班級座號尚未確認。'):'請先登入或填班級座號。';
  $('account-info').hidden=teacher;
  $('b-logout').hidden=!profile;$('account-growth').hidden=!profile||teacher;
  if(teacher)renderTeacherXP($);
  $('account-activity-actions').hidden=[claims,practice,reread].every(b=>b.hidden);
 }
 // 原生 disabled 不會收到 click；外層承接滑鼠／觸控及鍵盤提示。
 const sendControl=$('send-control');
 // 停用時保留輸入焦點，避免按下到放開之間因失焦驗證移除錯誤文字，讓按鈕位移而漏接 click。
 // click／鍵盤處理仍讀取現值並完整驗證；可送出時沿用原生按鈕的焦點行為。
 sendControl.onpointerdown=event=>{if(send.disabled)event.preventDefault();};
 const explainDisabled=()=>{controls();if(!send.disabled){send.click();return;}
  if(!handle?.isTeacherSolution?.()&&mode==='working'&&!starting&&!client.state().pending&&client.state().status!=='restart-required')validation?.show();
  const message=$('send-hint').textContent;$('send-hint').replaceChildren(node('span','還不能送出：'+message));};
 sendControl.onclick=event=>{if(event.target!==send)explainDisabled();};
 sendControl.onkeydown=event=>{if(event.target===sendControl&&['Enter',' '].includes(event.key)){event.preventDefault();explainDisabled();}};
 // 補接選單 change、輸入法組字結束與失焦；重算時讀取現值，不靠事件累計。
 for(const event of ['input','change','compositionend','focusout'])stage.addEventListener(event,changed);
 function rounds(){
  u207?.update();
  nav.style.cssText=`--round-count:${cfg.rounds.length}`;nav.dataset.count=cfg.rounds.length;
  $('activity-subtitle').textContent=info().name;
  $('round-unlock-hint').hidden=!cfg.rounds.some((_,i)=>access(i).locked);
  nav.replaceChildren();cfg.rounds.forEach((r,i)=>{
   const pending=guestCompleted.has(i)||result?.pendingRecords?.some(r=>r.activity===cfg.week&&r.round===i),passed=completedRounds().includes(i),{locked,reason}=access(i);
   const label=`第 ${i+1} 關：${r.name}`+(locked?'（尚未解鎖）':pending?'（待老師確認）':passed?'（已過關）':'');
   const b=node('button',`第 ${i+1} 關`);b.type='button';b.className=passed?'passed':'';b.dataset.i=i;b.disabled=locked;b.title=label+(reason?'；'+reason:'');b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(i===round));b.onclick=()=>start(i);
   {const depth=node('span');depth.className='round-depth';depth.setAttribute('aria-hidden','true');b.append(depth);}
   b.onpointerdown=e=>{if(b.disabled||e.button!==0)return;b.classList.add('is-pressing');b.setPointerCapture?.(e.pointerId);};
   const release=()=>b.classList.remove('is-pressing');b.onpointerup=b.onpointercancel=b.onpointerleave=b.onlostpointercapture=release;
   nav.append(b);
  });
 }
 function redo(host){const b=node('button','再做一次');b.id='b-redo';b.type='button';b.className='btn';b.onclick=()=>start(round,true);host.append(b);}
 function review(){
  mode='review';starting=false;client.cancelStart?.();count(2);stage.append(node('h3',guestCompleted.has(round)?'你已完成這一關的兩組挑戰': '你已過關，可以回看這一關'));
  if(u401){u401Trail();const solved=u401Solved.get(round);if(solved)stage.append(solved.cloneNode(true));if(round===3&&completedRounds().length===4)showU401Reflection(stage);}
  if(u402){const solved=u402Solved.get(round);if(solved)stage.append(solved.cloneNode(true));if(round===3&&completedRounds().length===4)showU402Reflection(stage);}
  if(u403){const solved=u403Solved.get(round);if(solved)stage.append(solved.cloneNode(true));if(round===3&&completedRounds().length===4)showU403Reflection(stage);}
  para(stage,displayLearning(info().learn)||'你已完成兩組不同資料的挑戰。');
  para(stage,guestCompleted.has(round)?GUEST_PENDING:'你正在回看過關摘要，這次不計作答次數。');
  const btns=node('div');btns.className='btns';redo(btns);
  if(round+1<cfg.rounds.length&&!access(round+1).locked){const b=node('button','下一關');b.type='button';b.className='btn primary';b.onclick=()=>start(round+1);btns.append(b);}
  stage.append(btns);hints();say(guestCompleted.has(round)?GUEST_PENDING:'你已完成這一關。');controls();
 }
 function count(n){
  const teacher=!!client.state().profile?.owner;$('round-status').hidden=teacher;
  if(teacher){$('round-status').textContent='';$('streak').replaceChildren();return;}
  $('round-status').textContent=`第 ${round+1} 關／共 ${cfg.rounds.length} 關．本關答對 ${n}/2`;
  const streak=$('streak');streak.replaceChildren();streak.textContent=`累積答對 ${n}/2 `;for(let i=0;i<2;i++){const mark=node('i');mark.className=i<n?'on':'';streak.append(mark);}
 }
 let hintDemo=null;
 function hints(){
  hintDemo?.dispose();hintDemo=null;$('original-work').hidden=false;
  if(u401||refined){$('b-hint').hidden=true;$('hint-ladder').hidden=true;$('hint-content').replaceChildren();return;}
  const b=$('b-hint'),box=$('hint-content'),d=u207&&round<2?{direction:[info().hints[0]],steps:[info().hints[1]]}:questionHints(last?.question);b.disabled=!submitted||hint>=3||mode!=='working';b.title=!submitted?'先試著送出一次，就能看提示。':'看提示不影響分數與經驗值。';box.replaceChildren();
  if(hint>=1){box.append(node('h3','第 1 層：方向'));para(box,d.direction);}if(hint>=2){box.append(node('h3','第 2 層：拆步驟'));para(box,d.steps);}
  if(hint>=3){
   box.append(node('h3','第 3 層：另一題示範'));
   if(u207&&round<2){cfg.renderHintExample(box,round);return;}
   if(!last?.hintExample){para(box,['本關不提供示範']);return;}
   const b=node('button','看另一題示範');b.id='b-hint-example';b.type='button';b.className='btn';
   b.onclick=()=>{const demo=node('section');box.append(demo);b.hidden=true;$('original-work').hidden=true;
    hintDemo=mountHintExample({host:demo,example:last?.hintExample,renderQuestion:cfg.renderQuestion,onClose:()=>{hints();$('b-hint-example')?.focus();}});};box.append(b);
  }
 }
 $('b-hint').onclick=()=>{if(submitted){hint=Math.min(3,hint+1);hints();}};
 function instructions(){
  const d=last?.question?.data;
  const text=info().now||info().goal||(typeof d?.task==='string'?d.task:'')||last?.question?.instruction||info().name;
  $('says').textContent=text;
 }
 function layoutOutcome(d){
  if(d?.mode==='form-volunteer-sheet-v2')return;
  if(!d?.questions||!d.kinds)return;
  stage.classList.add('quest-outcome');
  const intro=stage.querySelector('.panel'),work=node('div');work.className='quest-work panel';
  if(intro){
   const heading=intro.querySelector('h3');if(heading)heading.hidden=true;
   intro.className='quest-note';
  }
  const tables=stage.querySelectorAll('.fullrev-outcome-table');
  tables.forEach(wrap=>{const t=wrap.querySelector('table');t.className='quest-table';});
  let chartLabel=null;
  if(d.chartRows){
   const originalChart=stage.querySelector('[aria-label="職務第一志願比較（人）"]'),chart=node('ul');chart.className='quest-chart';
   const caption=node('p','職務第一志願比較（人）；實心為國中組，斜線為高中組。各長條共用 0～6 人刻度。');
   for(const [job,group,count] of d.chartRows){
    const row=node('li'),label=node('span',job),track=node('span'),bar=node('span');
    label.append(node('br'),node('span',group));track.className='track';bar.className='bar'+(group==='高中組'?' bar-high':'');bar.style.width=count/6*100+'%';
    track.append(bar);row.append(label,track,node('span',count+' 人'));chart.append(row);
   }
   // 保留具名 section 的 region 語意，僅替換區域內的圖表排列。
   originalChart.replaceChildren(caption,chart);
  }
  if(d.chartNames){
   const originalChart=stage.querySelector('[aria-label="人數長條圖"]'),chart=node('ul');chart.className='quest-chart';chart.setAttribute('aria-label','人數長條圖');
   stage.replaceChildren(...[...stage.childNodes].map(el=>el===originalChart?chart:el));
   const total=d.chartCounts.reduce((sum,n)=>sum+n,0);chartLabel=para(stage,'統計圖（由同一份回覆計算；單位：人）');
   d.chartNames.forEach((name,k)=>{const row=node('li'),track=node('span'),bar=node('span');row.className='quest-chart-row';track.className='track';bar.className='bar';bar.style.width=d.chartCounts[k]/total*100+'%';track.append(bar);row.append(node('span',name),track,node('span',d.chartCounts[k]+' 人'));chart.append(row);});
  }
  const children=[...stage.childNodes].filter(e=>e.nodeType===1&&e!==intro&&e.tagName!=='STYLE');
  const chart=stage.querySelector('.quest-chart');
  const summary=['form-summary','form-volunteer-summary'].includes(d.mode),volunteer=d.mode.startsWith('form-volunteer-');
  const task=text(d.guide).match(/(?:任務|讀取委託)\s+(\d+-\d+)/)?.[1];
  work.append(node('h3',task?(volunteer?'委託任務 ':'示意任務 ')+task:d.heading||info().name));
  const answers=node('div');answers.className='quest-answers';
  if(tables.length&&d.indexRows){const caption=node('caption','原始回覆（示意）');tables[0].querySelector('table').append(caption);}
  for(const el of children){
   if(el===chartLabel&&chart)continue;
   // 舊第 1 關表格後直接接統計圖，不再重述任務說明中的目標。
   if(summary&&el.tagName==='P'&&el.textContent===text(d.passages)){
    stage.replaceChildren(...[...stage.childNodes].filter(child=>child!==el));
    continue;
   }
   if(el.tagName==='LABEL'){answers.append(el);continue;}
   if(el===chart&&chartLabel)work.append(chartLabel);
   work.append(el);
  }
  work.append(answers);stage.append(work);
 }
 function showQuestion(value,{teacher=false}={}){
  if(u401&&value.question.type!=='u401-v1')throw Object.assign(Error('u401-question-version'),{code:'renderer-pending'});
  if(u402&&value.question.type!=='u402-v1')throw Object.assign(Error('u402-question-version'),{code:'renderer-pending'});
  stage.classList.remove('quest-outcome','u401-delivered','u402-delivered');stage.classList.toggle('quest-sheet',value.question.data?.mode==='form-volunteer-sheet-v2');stage.dataset.round=round;stage.dataset.slot=value.question.slot;
  const carry=handle?.carry?.();handle?.dispose?.();stage.replaceChildren();handle=null;u402PendingSummary=null;u403Note='';
  if(typeof cfg.renderQuestion!=='function')throw Error('renderer-pending');
  validation=null;sentInput='';$('draft-notice').textContent='';u401Trail();
  handle=cfg.renderQuestion(value.question,stage,{changed,activity:cfg.week,round,carry:value.photoAnswer||value.performanceOrder||carry,demonstration:teacher,shell:true,originals:teacher?value.originals:undefined});layoutOutcome(value.question.data);validation=answerValidation(handle,stage);confirmedInput=inputValue();mode='working';loadProblem='';sentValue='';submitted=false;verdict.hidden=true;count(value.question.slot);instructions();hints();controls();
  const draft=teacher?undefined:client.loadInput?.(cfg.week,round);
  if(draft!==undefined&&handle.restoreDraft){restoringInput=true;try{if(handle.restoreDraft(draft)){const sameSent=refined&&typeof draft?.sentValue==='string'&&draft.sentValue&&handle.get&&JSON.stringify(handle.get())===draft.sentValue;if(refined&&typeof draft?.sentValue==='string'&&draft.sentValue){sentValue=draft.sentValue;submitted=true;if(sameSent)confirmedInput=inputValue();}$('draft-notice').textContent=sameSent?'已恢復上次作答與步驟狀態':'已恢復上次未送出的作答';}}finally{restoringInput=false;}controls();}
 }
 function problem(e,{confirmedRosterMissing=false}={}){
  if(e.code==='guest-seat-unavailable'){guestSeatUnavailable=true;revision++;starting=false;handle?.dispose?.();handle=null;stage.replaceChildren();main.hidden=true;gate.hidden=false;login.hidden=true;identityBox.hidden=false;identityBox.querySelector('#g-whotext').textContent=explainProblem(e);identityBox.querySelector('#g-isme').hidden=true;gateReread.hidden=true;notMe.hidden=false;identityBox.querySelector('#g-notme').textContent='重新填班座';$('who').textContent='班座尚未確認';$('xp-header').hidden=true;say('');controls();return;}
  if(e.code==='identity-changed'||!client.state().profile)return;
  loadProblem=(u401||u402)&&e.code==='invalid-answer'?'答案資料無法辨識，請重新讀取這一關。':explainProblem(e);
  if((u401||u402)&&e.code==='invalid-answer'){mode='invalid-answer';if(!stage.querySelector('#u401-reload, #u402-reload')){const b=node('button','重新讀取這一關');b.id=u402?'u402-reload':'u401-reload';b.type='button';b.className='btn';b.onclick=()=>start(round,true);stage.append(b);}}
  if(!handle&&mode==='loading')reread.hidden=main.hidden;
  if(showDeadline(client.state(),e.code))mode='closed';
  else if(e.code==='not-open'){lockMessage();lock.hidden=false;main.hidden=true;gate.hidden=true;mode='closed';}
  else{if(e.code==='binding-pending')mode='binding-pending';say(e.code==='pending'?pendingMessage():loadProblem,{confirmedRosterMissing});if(['retry-later','read-model-pending'].includes(e.code))reread.hidden=main.hidden;}
  controls();
 }
 async function receive(value){
  if(u207?.completed())return;
  if(u207&&!client.state().profile?.owner&&!u207.ready())return;
  if(checkSchedule())return;
  if(mode==='review')return;
  if(value.activity!==undefined&&(value.activity!==cfg.week||value.round!==round))return;
  const k=JSON.stringify([value.sid,value.nextSeq,value.completed,value.correct]);if(k===key)return;key=k;
  submitting=false;
  const old=last;last=value;starting=false;loadProblem='';lastLearning=old?.question?.data?.learning||lastLearning;
  if(value.photo&&!handle)showQuestion({...value.photo,photoAnswer:value.photoAnswer});
  if(value.performance){if(!handle&&value.performance.question)showQuestion({question:value.performance.question});handle?.feedback?.(value.performance);}
  if(value.awaitingTeacher){mode='teacher-pending';say('等待老師確認');controls();return;}
  if(showGuestPending({value,host:verdict,next:round+1<cfg.rounds.length?()=>start(round+1):null})){guestCompleted.set(round,value);saveGuestCompleted();if(u401){u401Finish();if(round===3&&completedRounds().length===4)showU401Reflection(verdict);}if(u402){const gq=old?.question||last?.question||value.question;const gsum=u402ResultSummary(gq,handle);u402Finish(gq);const heading=verdict.querySelector('h3');if(gsum&&heading){const box=node('div');box.className='u402-guest-summary';renderU402ResultCard(box,gsum);heading.after(box);}if(round===3&&completedRounds().length===4)showU402Reflection(verdict);}if(u403){u403Finish();const heading=verdict.querySelector('h3');if(heading){const box=node('div');box.className='u402-guest-summary';u403Lines(box);heading.after(box);}if(round===3&&completedRounds().length===4)showU403Reflection(verdict);}mode='guest-pending';rounds();count(2);redo(verdict);say(GUEST_PENDING);controls();await refresh();return;}
  if(value.completed){if(u403)u403Note=handle?.passNote?.()||'';if(u402)u402PendingSummary=u402ResultSummary(old?.question||last?.question||value.question,handle);mode='confirming';controls();send.disabled=true;say('上傳中，正在確認雲端紀錄…');await refresh(client.state().snapshot,{force:true});return;}
  if(value.question.slot===1&&(value.photoAnswer||value.performanceOrder)){
   showQuestion(value);mode='confirming';controls();const g=revision;
   if(!pairTimer)pairTimer=setTimeout(async()=>{pairTimer=null;if(g!==revision)return;try{await receive(await client.answer(cfg.week,round,value.photoAnswer||value.performanceOrder));}catch(e){problem(e);}},0);
  }else if(value.correct===true&&value.question.slot===1){
   correctFeedback(old?.question||last?.question);
  }else if(value.correct===false&&handle&&old?.sid===value.sid&&old.question?.slot===value.question.slot){
   wrongFeedback(value.feedback,value.question,value);
  }else{showQuestion(value);if(refined&&value.correct===false)wrongFeedback(value.feedback,value.question,value);say('');}controls();
 }
 function u403Lines(host){if(u403Note)para(host,u403Note);para(host,info().learn||'');}
 function correctFeedback(passedQuestion){
   const u403Text=u403?handle?.passNote?.()||'':'';
   const u402Summary=u402?u402ResultSummary(passedQuestion||last?.question,handle):null;
   if(u401||refined)handle?.complete?.('');
   mode='correct';count(1);verdict.className='verdict mid';verdict.replaceChildren(node('h3','答對了！累積答對 1/2'));
   if(u402&&u402Summary)renderU402ResultCard(verdict,u402Summary);else{if(u403Text)para(verdict,u403Text);para(verdict,'再答對一組就過關。');}
   const btns=node('div'),b=node('button','下一組');btns.className='btns';b.type='button';b.className='btn primary';b.id='b-next-group';b.onclick=()=>{if(mode==='correct'){if(client.state().profile?.owner){if(u402&&handle?.selectPair?.(1)){stage.querySelector('input:not(:disabled),select:not(:disabled),textarea:not(:disabled),button:not(:disabled),[data-u401-node][tabindex="0"],[data-u402-card]')?.focus();say('');controls();return;}start(round,true);return;}showQuestion(last);stage.querySelector('input:not(:disabled),select:not(:disabled),textarea:not(:disabled),button:not(:disabled),[data-u401-node][tabindex="0"],[data-u402-card]')?.focus();}};btns.append(b);verdict.append(btns);verdict.hidden=false;say('');
 }
 function wrongFeedback(feedback,question,detail=null){
   confirmedInput=sentInput;let fallback;
   mode='working';submitted=true;hint=Math.min(3,hint+1);verdict.className='verdict no';verdict.replaceChildren(node('h3','還不對'));
   if(u402&&question?.type==='u402-v1'){
     const targetIp=question?.data?.targetIp;
     const stepResults=Array.isArray(detail?.stepResults)&&detail.stepResults.length===2?detail.stepResults:null;
     const rawSteps=Array.isArray(detail?.stepFeedback)?detail.stepFeedback:[];
     const boardMatches=Boolean(sentValue)&&Boolean(handle?.get)&&JSON.stringify(handle.get())===sentValue;
     if(stepResults&&boardMatches){
       handle?.applyStepResults?.(stepResults.map((ok,idx)=>({
         id:idx,
         locked:Boolean(ok),
         status:ok?'correct':'error',
         message:ok?`第 ${idx+1} 步正確。`:u402Feedback(rawSteps[idx]||feedback,round,question.slot,U402_FEEDBACK_TABLE,{targetIp})
       })),sentValue);
       const badNums=stepResults.map((ok,idx)=>ok?null:idx+1).filter(Boolean);
       const okNums=stepResults.map((ok,idx)=>ok?idx+1:null).filter(Boolean);
       const msg=badNums.length===2?'第 1 步和第 2 步還有問題，請依各步驟下方的提示修正後再送一次。'
         :`第 ${okNums[0]} 步已鎖定；請依第 ${badNums[0]} 步下方的提示修正後再送一次。`;
       para(verdict,msg);
     }else{
       para(verdict,u402Feedback(feedback,round,question.slot,U402_FEEDBACK_TABLE,{targetIp}));
     }
     saveU402Draft();
   }else if(u403){
     const note=para(verdict,handle?.wrongNote?.()||'請再核對這一組的題目與資料。');
     // 死角題既有的說明也會列出少選／多選數量，避免訂正後留下舊數字。
     if(handle?.selectionTarget)fallback=note;
     saveU402Draft();
   }else{
     if(u401&&question.type==='u401-v1')para(verdict,u401Feedback(feedback,round,question.slot));
     else if(feedback)para(verdict,feedback);
     else fallback=para(verdict,'請再核對這一組的題目與資料。');
   }
   para(verdict,'修改答案後再送一次').className='small';verdict.hidden=false;hints();say('');
   // 解凍會重畫已放入的卡片，必須先完成再找要訂正的位置。
   if(detail?.correct===false&&(detail.wrongItems||detail.selectionHint)){
    if(refined)controls();
    if(validation?.showWrong(detail,sentInput,verdict)){fallback?.remove();return;}
   }
   // 送出鈕隨狀態停用；把焦點交給可讀的錯誤提示，讓鍵盤與讀屏接續訂正。
   verdict.tabIndex=-1;verdict.focus();
 }
 function passed(){
  if(client.state().pending||!last?.completed||!result?.records.some(r=>r.activity===cfg.week&&r.round===round&&creditedRecord(r)))return;
  const u402Summary=u402?(u402PendingSummary||u402ResultSummary(last?.question,handle)):null;
  u401Finish();u402Finish(last?.question);u403Finish();
  mode='passed';count(2);verdict.className='verdict ok';verdict.replaceChildren(node('h3','過關！'));
  if(u402&&u402Summary)renderU402ResultCard(verdict,u402Summary);else if(u403)u403Lines(verdict);else para(verdict,displayLearning(info().learn)||displayLearning(lastLearning)||'你已完成這一關的兩組挑戰。');
  const item=result.activities.find(a=>a.activity===cfg.week),detail=item.rounds[round],old=before?.activities.find(a=>a.activity===cfg.week);
  // 已在新站過關的關卡，Worker 不再出題；舊站或舊版過關的才會有新題。重整後補送才過關的也沒有題面，但那是第一次過關，照常顯示 XP。
  const noQuestion=!handle&&!last.question&&!!old?.rounds[round]?.passed;
  if(noQuestion)para(verdict,'這一關你已經完成，沒有新的題目。紀錄和 XP 都還在。');
  else if(old?.rounds[round]?.passed)para(verdict,'這關已領過 XP。');else{
   const bits=['+'+detail.passXP+' 過關'];if(detail.onTimeXP)bits.push('+'+detail.onTimeXP+' 準時');if(item.completeXP>(old?.completeXP||0))bits.push('+'+item.completeXP+' 全過');para(verdict,'本關 XP：'+bits.join('、')).className='xp-detail';
   if(before&&result.level>before.level){const card=node('div');card.className='xp-title-card';card.append(node('strong','升級！Lv '+result.level));para(card,result.title);verdict.append(card);}
  }
  const allDone=item.passed===cfg.rounds.length;
  const btns=node('div');btns.className='btns';if(round+1<cfg.rounds.length){const b=node('button','下一關');b.type='button';b.className='btn primary';b.onclick=()=>start(round+1);btns.append(b);}else if(!(refined&&round===3&&allDone))para(btns,allDone?'全部過關！':`這一關完成了！這個活動目前完成 ${item.passed}／${cfg.rounds.length} 關。`);if(!noQuestion)redo(btns);verdict.append(btns);if(u401&&round===3&&allDone){stage.classList.add('u401-delivered');showU401Reflection(verdict);}if(u402&&round===3&&allDone){stage.classList.add('u402-delivered');showU402Reflection(verdict);}if(u403&&round===3&&allDone)showU403Reflection(verdict);verdict.hidden=false;hint=0;submitted=false;hints();say('✓ 紀錄已上傳給老師');controls();
 }
 async function refresh(fresh=null,{force=false}={}){
  if(checkSchedule())return;
  if(!client.state().profile||client.state().profile.owner)return;
  if(client.state().profile.provider==='anonymous'){
   const uid=client.state().profile.uid,shownIdentity=identity;
   try{const xp=await xpCore();if(guestSeatUnavailable||shownIdentity!==identity||client.state().profile?.uid!==uid||client.state().profile.provider!=='anonymous')return;
    result=client.guestGrowth({activities:catalog(),xp});renderXP();rounds();
   }catch(e){problem(e);}return;
  }
  if(reading&&!fresh&&!force)return refreshWork;
  const work=renderProgress(fresh);refreshWork=work;try{return await work;}finally{if(refreshWork===work)refreshWork=null;}
 }
 function renderXP(){
  const guest=client.state().profile?.provider==='anonymous';$('xp-detail').hidden=false;
  $('xp-progress').setAttribute('aria-label','升級進度');
  $('xp-header').hidden=result.totalXP===null;$('xp-level').textContent='Lv '+result.level+' ';const xpTitle=node('span',result.title);xpTitle.className='xp-wide';$('xp-level').append(xpTitle);$('xp-total').textContent=result.totalXP+' XP';$('xp-progress').hidden=false;$('xp-progress').value=result.progress;$('xp-next').textContent=result.next===null?'已達最高等級':'下一級還差 '+result.remaining+' XP';
 }
 async function renderProgress(fresh){
  reading=true;rosterMissing=false;const n=++read,g=revision;
  try{
   fresh||=await client.progress({activities:catalog()});const xp=await xpCore();if(n!==read||g!==revision)return;
   const cacheKey=JSON.stringify([client.state().profile.uid,fresh.subject,fresh.controlVersions]);
   const currentPerson=await readPerson(fresh).catch(()=>null);if(n!==read||g!==revision)return;
   snapshot=fresh;$('progress-notice').textContent=ignoredNotice(snapshot);$('progress-notice').hidden=!ignoredNotice(snapshot);person=currentPerson;personKey=(currentPerson||!u207&&!rosterMissing)?cacheKey:'';
   if(u207&&!client.state().profile.owner&&client.state().profile.provider!=='anonymous'&&!person){
    revision++;starting=false;clearTimeout(pairTimer);pairTimer=null;
    u207.clear();lessonHost.replaceChildren();client.cancelStart?.();handle?.dispose?.();handle=null;last=null;
    stage.replaceChildren();verdict.hidden=true;mode='loading';main.hidden=true;gate.hidden=false;identityBox.hidden=false;
   }
   if(u207&&!main.hidden)lesson();
   const value=growth(snapshot,{project:client.project,course:cfg.course,subject:snapshot.subject,provider:snapshot.provider,activities:catalog()},xp);
   result=value.state==='confirmed'?value:value.reason==='guest-xp-policy-pending'?value:null;reread.hidden=!!result;
   confirmIdentity();if(!result){$('xp-header').hidden=true;rounds();say(explain(value));return;}loadProblem='';
   focusRefresh?.touch();
   renderXP();
   rounds();if(last?.completed)passed();else if(result.reason==='guest-xp-policy-pending')say('訪客紀錄待老師確認；其餘進度已顯示。');else say('',{confirmedRosterMissing:rosterMissing});
  }catch(e){
   if(n!==read||g!==revision)return;
   // 缺少 claims 綁定也可能只是待核發；只讀本人名冊確認缺漏，不據此授權。
   if(['binding-pending','read-model-pending'].includes(e.code))await readPerson({}).catch(()=>null);
   if(n===read&&g===revision){
    if(e.code==='class-not-found')rosterMissing=true;
    result=null;snapshot=null;$('progress-notice').textContent='';$('progress-notice').hidden=true;$('xp-header').hidden=true;rounds();reread.hidden=main.hidden;confirmIdentity(e);problem(e,{confirmedRosterMissing:rosterMissing});
   }
  }
  finally{if(n===read){controls();reading=false;}}
 }
 async function start(i=round,reopen=false){
  if(u207?.completed())return;
  if(guestRestore){const restoredAt=revision;await guestRestore;if(restoredAt!==revision)return;}
  if(!client.state().profile)return;
  if(checkSchedule())return;
  if(u207&&!client.state().profile.owner&&!u207.ready()){const g=revision;if(!await lesson()||g!==revision)return;}
  if(u207?.v4()){mode='v4';starting=false;stage.replaceChildren();controls();return;}
  if(!cfg.rounds[i])return;
  if(access(i).locked){
   // 重整可能留下尚未解鎖的舊選擇；先回到可做的第一關。
   if(i===round&&!handle&&!last)i=firstRound;else return;
   if(access(i).locked)return;
  }
  lock.hidden=true;teacherLogin=false;scheduleBlocked=false;
  const st=client.state();
  // 待送答案時不可切他關或重開目前關卡；重整後尚無題面，僅允許 client.start 續傳同關待送。
  if(i!==round&&st.pendingOp==='answer')return;
  if(i===round&&(starting||st.pending&&(handle||reopen)))return;
  // 已完成關卡只回看；明確重做才要求新作答，未完成的本人草稿仍由 client 續作。
  round=i;
  if(!client.state().profile?.owner)try{sessionStorage.setItem(roundKey(),String(i));}catch{}
  const g=++revision;read++;reading=false;clearTimeout(waitTimer);waitTimer=null;waitMessage='';handle?.dispose?.();handle=null;validation=null;$('draft-notice').textContent='';last=null;key='';mode='loading';loadProblem='';lastLearning='';clearTimeout(pairTimer);pairTimer=null;hint=0;submitted=false;submitting=false;starting=true;before=result;delete stage.dataset.questionType;delete stage.dataset.slot;delete stage.dataset.round;stage.replaceChildren();verdict.replaceChildren();verdict.hidden=true;instructions();rounds();count(0);hints();controls();
  if(client.state().profile?.owner){
   $('round-status').textContent='';$('round-status').hidden=true;
   say('載入中…');
   try{
    const value=await openTeacherQuestion({client,activity:cfg.week,round:i,current:()=>g===revision});
    if(!value)return;
    last=value;showQuestion(value,{teacher:true});
    handle=mountTeacherQuestion({host:stage,value,questionHandle:handle,renderQuestion:cfg.renderQuestion,
     toolsHost:send.closest('.btns'),solutionHost:$('original-work'),changed,onNew:()=>start(round,true),
     onPairChange:u402?(entry=>{
      last={...last,question:entry.question,solution:entry.solution};
      stage.dataset.slot=entry.question.slot;
      mode='working';submitted=false;submitting=false;sentValue='';sentInput='';hint=0;verdict.replaceChildren();verdict.hidden=true;loadProblem='';
      count(entry.question.slot);instructions();
      validation=answerValidation(handle,stage);confirmedInput=inputValue();
      say('');controls();
     }):undefined});
    say('');
   }catch(e){if(g!==revision||!client.state().profile?.owner)return;
    say(e.code==='reauth-required'?'教師驗證已逾 10 分鐘，請重新登入。':e.code==='owner-required'?'教師授權已失效，請重新登入。':'教師題面與解答尚未取得，請重試或告知老師。');
    const retry=node('button',e.code==='reauth-required'?'重新登入教師帳號':'重試教師題面');retry.type='button';retry.className='btn';
    retry.onclick=e.code==='reauth-required'?()=>client.login('owner').catch(problem):()=>start(round,true);stage.append(retry);
   }finally{if(g===revision){starting=false;controls();}}
   return;
  }
  if(!reopen&&completedRounds().includes(i)&&!(client.state().pending&&client.savedRound?.(cfg.week)===i)){review();return;}
  if(info().managed===false){starting=false;mode='unmanaged';say('這一關尚待老師確認，請選其他關卡。');controls();return;}
  say('載入中…');
  // 快速連點以最後選擇為準；前一個 start 回應後才送下一關，略過已被取代的選擇。
  const work=roundWork.then(()=>g===revision?client.start(cfg.week,i,{restart:reopen}):null);
  roundWork=work.catch(()=>{});
  try{const value=await work;if(value&&g===revision)await receive(value);}
  catch(e){if(g===revision){startWait();problem(e);missingQuestion(g);}}finally{if(g===revision){starting=false;controls();}}
 }
 // 題目沒載入時在動手做區給重新讀取鈕，與「上傳中」狀態分開；待送中按下等同「重試上傳」，不另發 start。
 function missingQuestion(g){
  if(g!==revision||handle||mode!=='loading'||!client.state().profile||client.state().profile.owner||stage.querySelector('#question-missing'))return;
  const note=node('p','題目沒有載入成功，請按「重新讀取題目」。');note.id='question-missing';
  const again=node('button','重新讀取題目');again.id='b-reload-question';again.type='button';again.className='btn';
  again.onclick=()=>client.state().pending?$('b-retry').onclick():start(round);
  stage.append(note,again);
 }
 send.onclick=async()=>{
  controls();if(send.disabled||!handle){explainDisabled();return;}if(validation?.show())return;
  validation?.clearWrong();sentValue=JSON.stringify(handle.get());sentInput=inputValue();submitted=true;const g=revision;send.disabled=true;
  if(client.state().profile?.owner){
   controls();
   if(handle.check(handle.get()))correctFeedback(last.question);
   else{
    const detail=handle.teacherFeedbackDetail?handle.teacherFeedbackDetail(handle.get()):null;
    wrongFeedback(detail?detail.feedback:handle.teacherFeedback(handle.get()),last.question,detail);
   }
   controls();return;
  }
  if(refined)saveU402Draft();
  submitting=true;controls();
  try{const value=await client.answer(cfg.week,round,handle.get());if(g===revision){submitting=false;await receive(value);}}
  catch(e){if(g===revision){submitting=false;if(!client.state().pending&&!['invalid-answer','answer-too-large'].includes(e.code))submitted=false;problem(e);}}finally{if(g===revision){submitting=false;controls();}}
 };
 $('b-retry').onclick=async()=>{const g=revision;submitting=true;controls();try{const values=await client.retry();if(g===revision&&values.length){submitting=false;await receive(values.at(-1));}else if(g===revision&&client.state().pending){submitting=false;say(pendingMessage());controls();}}catch(e){if(g===revision){submitting=false;problem(e);}}finally{if(g===revision){submitting=false;controls();}}};
 bindActivityLogout($('b-logout'),notMe,$('b-retry'),()=>{
  teacherLogin=false;closeAccount();return client.logout().catch(problem);
 });
 identityBox.querySelector('#g-isme').onclick=enter;
 lock.querySelector('button').onclick=()=>{teacherLogin=true;scheduleBlocked=false;lock.hidden=true;main.hidden=true;gate.hidden=false;login.hidden=false;identityBox.hidden=true;login.querySelector('[data-teacher-login]')?.focus();};
 let focusRefresh;
 function clear(){notMe.hidden=true;teacherLogin=false;u401Solved.clear();u401Route=null;u402Solved.clear();u402PendingSummary=null;u403Solved.clear();u403Note='';send.textContent='送出';lessonPending(false);main.classList.remove('u207-complete','u207-v4-mode');header.classList.remove('u207-v4-mode');u207?.clear();lessonHost?.replaceChildren();resetLoginForms(login);clearTimeout(waitTimer);waitTimer=null;waitMessage='';guestCompleted.clear();focusRefresh?.reset();refreshWork=null;hintDemo?.dispose();hintDemo=null;hint=0;submitted=false;submitting=false;$('hint-content').replaceChildren();$('original-work').hidden=false;clientWarmupReset();clearTimeout(pairTimer);pairTimer=null;handle?.dispose?.();validation=null;$('draft-notice').textContent='';revision++;read++;reading=false;starting=false;roundWork=Promise.resolve();handle=null;last=null;key='';mode='loading';result=null;snapshot=null;$('progress-notice').textContent='';$('progress-notice').hidden=true;person=null;personKey='';rosterMissing=false;guestSeatUnavailable=false;loadProblem='';$('who').textContent='';identityBox.querySelector('#g-notme').textContent='不是我';identityBox.querySelector('#g-whotext').textContent='';identityBox.querySelector('#g-isme').hidden=true;before=null;stage.replaceChildren();verdict.hidden=true;$('xp-header').hidden=true;$('xp-detail').hidden=true;lock.hidden=true;main.hidden=true;gate.hidden=false;login.hidden=false;identityBox.hidden=true;say('');closeAccount();controls();}
 // popup 回焦點時登入可能仍在讀 claims／教師授權，完整身分建立前不可刷新。
 focusRefresh=createFocusRefresh(()=>{if(teacherLogin)return;if(identityLoading.active||identityLoading.failedState)return;const p=client.state().profile;if(p&&(!p.provider||typeof p.owner!=='boolean'))return;if(checkSchedule())return;if(scheduleBlocked&&!teacherLogin){scheduleBlocked=false;identity='';lock.hidden=true;gate.hidden=false;return client.restore().catch(problem);}if(client.state().profile){if(client.state().profile.owner){if(!starting)return start(round,true);return;}if(mode==='closed')return;else if(!starting)return refresh();}else{lock.hidden=true;gate.hidden=false;}},{now});
 const stateChanged=state=>{
  if(identityLoading.pending(state))return;
  if(state.status==='signed-in')teacherLogin=false;
  if(!state.profile){try{if(guestStorageKey)sessionStorage.removeItem(guestStorageKey);}catch{}guestStorageKey='';identity='';const wantsTeacher=teacherLogin&&manualLogin;clear();teacherLogin=wantsTeacher;checkSchedule();return;}
  // 離頁通知先清畫面，不能讓舊外框先還原身分而啟動 context／start。
  if(state.status==='stale'){clear();identity='';return;}
  if(checkSchedule())return;
  if(mode==='closed'&&!lock.hidden&&!state.profile.owner&&now()>=deadline)return;
  lock.hidden=true;
  if(state.restartRequired?.activity===cfg.week&&versionNotice!==JSON.stringify(state.restartRequired)){
   versionNotice=JSON.stringify(state.restartRequired);revision++;read++;starting=reading=false;
   clearTimeout(pairTimer);pairTimer=null;handle?.dispose?.();handle=null;validation=null;last=null;key='';
   hintDemo?.dispose();hintDemo=null;hint=0;submitted=false;submitting=false;mode='loading';result=null;snapshot=null;$('progress-notice').textContent='';$('progress-notice').hidden=true;before=null;
   guestCompleted.clear();saveGuestCompleted();person=null;personKey='';$('who').textContent='已登入';
   identityBox.querySelector('#g-whotext').textContent='正在重新確認你的身分…';identityBox.querySelector('#g-isme').hidden=true;
   u207?.clear();lessonHost?.replaceChildren();
   stage.replaceChildren();verdict.replaceChildren();verdict.hidden=true;$('draft-notice').textContent='';
   $('xp-header').hidden=true;$('xp-detail').hidden=true;count(0);rounds();hints();
   loadProblem=explainProblem({code:'version-changed'});say(loadProblem);
   if(state.profile.provider!=='anonymous')refresh(state.snapshot);
  }
  if(!state.restartRequired)versionNotice='';
  if(state.status==='restart-required'&&state.ticketTiming?.state==='expired'&&!state.view){
   // 期限已由 client 清空題面；同步卸載輸入及回呼，避免舊操作留在活動畫面。
   revision++;starting=false;clearTimeout(pairTimer);pairTimer=null;handle?.dispose?.();handle=null;validation=null;
   hintDemo?.dispose();hintDemo=null;hint=0;submitted=false;submitting=false;sentValue='';last=null;key='';lastLearning='';mode='loading';
   stage.replaceChildren();verdict.replaceChildren();verdict.hidden=true;$('draft-notice').textContent='';
   if(showDeadline(state)){mode='closed';return;}
   loadProblem=explainProblem({code:'ticket-expired'});instructions();hints();count(0);say(loadProblem);
  }
  if(['binding-changed','context-changed'].includes(state.status)){try{if(guestStorageKey)sessionStorage.removeItem(guestStorageKey);}catch{}clear();identity='';}
  const id=state.profile.uid+':'+state.profile.owner;
  if(id!==identity){notMe.hidden=true;u207?.clear();lessonHost?.replaceChildren();identity=id;restoreRound();
   $('who').textContent=state.profile.owner?'教師模式':state.profile.provider==='anonymous'?'班座尚未確認':'已登入';
   if(state.profile.owner||state.profile.provider==='anonymous'){if(u207&&!state.profile.owner)enter();else{gate.hidden=true;main.hidden=false;start(round);}if(state.profile.provider==='anonymous')refresh();}
   else{
    gate.hidden=false;main.hidden=true;login.hidden=true;identityBox.hidden=false;
    const message=identityBox.querySelector('#g-whotext'),confirm=identityBox.querySelector('#g-isme');confirm.hidden=true;message.textContent='正在確認你的身分…';
    refresh();
   }
  }
  if(state.readingRetry){identityBox.querySelector('#g-whotext').textContent='載入中，請稍候…';say('載入中，請稍候…（'+Math.max(1,Math.ceil((state.readingRetry.retryAt-Date.now())/1000))+' 秒後自動重試）');}
  else{if(result&&!result.local)confirmIdentity();if(state.pending)say('上傳中，請稍候，答案已保留。');else if(state.status==='ready'&&status.textContent==='上傳中，請稍候，答案已保留。')say('');}
  if(!state.pending&&!recoveryMessage(state)&&['recovering','recovered','offline'].some(recovery=>status.textContent===recoveryMessage({status:'ready',recovery})))say('');
  if(['ready','confirmation-pending','teacher-pending','guest-pending'].includes(state.status)&&state.view?.activity===cfg.week&&state.view.round===round)receive(state.view).catch(problem);
  if(recoveryMessage(state))say('');
  startWait();
  controls();
 };
 client.subscribe(stateChanged);
 rounds();controls();
 const loginClient={...client,login:async(...args)=>{manualLogin=true;try{return await client.login(...args);}finally{manualLogin=false;}}};
 try{await identityStep(()=>mountLogin({client:loginClient,host:login,oldlook:true,onTrial:()=>enterTrial({client,cfg})}));
  await identityStep(()=>client.restore({recoverPending:true}));assertIdentity(client.state());if(identityLoading.finish())stateChanged(client.state());}catch(e){identityLoading.failed();para(login,identityMessage(e)).setAttribute('role','alert');}
 const focus=()=>{if(identityLoading.active||identityLoading.failedState||teacherLogin)return;return (client.recover&&(client.state().profile||client.state().status==='stale')?client.recover({refresh:()=>focusRefresh()}):focusRefresh()).catch(problem);};
 window.addEventListener('pageshow',event=>{if(event.persisted)(client.recover?client.recover({restore:true}):client.restore()).catch(problem);});
 window.addEventListener('focus',focus);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')focus();});window.addEventListener('pagehide',()=>{identity='';clear();});
}
