import {GROUP_MATERIALS} from './materials.mjs?v=362be91826100234e31d63980c6f57cc35df571aceb2f2353a23719f9ba2f3db';
import {PHASES, PHASE_LABELS, LESSONS, clone, checkedRoster, createSettings, settingsFromLesson,
  validateSettings, projectBoard, missingWork, explainTeacherError} from './teacher-model.mjs?v=362be91826100234e31d63980c6f57cc35df571aceb2f2353a23719f9ba2f3db';
import {sourceName, resultText, claimText, alternativeText, reviewKind, teacherExample} from './teacher-display.mjs?v=362be91826100234e31d63980c6f57cc35df571aceb2f2353a23719f9ba2f3db';

const el = (tag,text,cls) => { const e = document.createElement(tag); if(text !== undefined)e.textContent = text; if(cls)e.className = cls; return e; };
const button = (text,run) => { const b = el('button',text); b.type = 'button'; b.onclick = run; return b; };
const label = (title,input) => { const l = el('label',title); input.setAttribute('aria-label',title); l.append(input); return l; };
const select = (items,value,change) => {
  const s = el('select'); for(const [v,text] of items){const o = el('option',text); o.value = v; s.append(o);}
  s.value = value; s.onchange = () => change(s.value); return s;
};
const time = v => v ? new Date(v).toLocaleTimeString('zh-TW',{timeZone:'Asia/Taipei',hour12:false}) : '尚未更新';
const localTime = v => v ? new Date(Date.parse(v)+8*3600000).toISOString().slice(0,16) : '';
const toISO = v => v ? `${v}:00+08:00` : '';
const number = g => Number(g.slice(1));
const groupName = g => `第 ${number(g)} 組`;
const authErrors = new Set(['owner_required','owner-required','reauth_required','login_required']);

export function renderProjection(host,cards,{phase,readAt,local=false,onExit,onRefresh} = {}) {
  host.replaceChildren();
  const header = el('header',undefined,'exhibit-header'), kicker = el('p','次元交會 / 志工成果展','eyebrow');
  const heading = el('div',undefined,'exhibit-title'); heading.append(el('h1','把資訊，交付好。'),el('p','每一組的發現，拼成全班的理解。'));
  const tools = el('div',undefined,'exhibit-tools');
  if(local) tools.append(el('strong','本機模擬・合成資料','local-badge'));
  tools.append(el('span',PHASE_LABELS[phase] || '課堂展示','phase-badge'),el('span',`手動更新 ${time(readAt)}`));
  if(onRefresh)tools.append(button('更新成果',onRefresh)); if(onExit)tools.append(button('返回教師私頁',onExit));
  header.append(kicker,heading,tools); host.append(header);
  const grid = el('div',undefined,'exhibit-grid');
  for(const card of cards) {
    const box = el('article',undefined,`exhibit-card topic-${card.topicId} ${card.origin === 'missing' ? 'is-missing' : ''}`);
    const top = el('div',undefined,'card-top'); top.append(el('span',String(number(card.groupId)).padStart(2,'0'),'group-number'),
      el('span',card.origin === 'student' ? '學生作品' : card.origin === 'teacher' ? '教師示例・補充' : '尚未發布','origin-badge'));
    box.append(top,el('h2',card.title),el('p',resultText(card),'artifact-result'));
    if(card.artifact) {
      box.append(el('p',claimText(card.artifact),'artifact-claim'),el('p',card.artifact.reasonText,'artifact-reason'));
      const refs = el('div',undefined,'evidence-list'); refs.append(el('span','根據'));
      for(const ref of card.artifact.evidenceRefs)refs.append(el('span',sourceName(ref),'evidence-chip')); box.append(refs);
      const alternative = el('details',undefined,'alternative');
      alternative.append(el('summary','比較另一種做法'),el('p',`${alternativeText(card.artifact)}，為什麼不適合？`));box.append(alternative);
    } else box.append(el('p','先聽夥伴指出一處來源，再一起核對。','artifact-reason'));
    if(card.review)box.append(el('p',`給${groupName(card.review.targetGroupId)}的${reviewKind(card.review.kind)}：${card.review.text}（${sourceName(card.review.evidenceRef)}）`,'review-text'));
    grid.append(box);
  }
  host.append(grid);
  const footer = el('footer',undefined,'exhibit-footer');
  for(const text of ['01 來源 → 輸出方向','02 完整還原 ≠ 一定更小','03 用途、細節與版本核對'])footer.append(el('span',text)); host.append(footer);
}

export function mountTeacherView(host,{api,loadRoster,cls:initialClass=922,local=false,now=Date.now,
  visible=()=>document.visibilityState !== 'hidden'} = {}) {
  let cls = initialClass, snapshot = null, draft = null, roster = [], examples = {}, reviewed = new Set(),
    phasePreview = null, projection = false, busy = false, disposed = false, generation = 0,
    request = null, lastRead = -Infinity, readAt = null, message = '先讀取課堂，再核對各班分片名冊與座位分組。',
    keysText = `c${initialClass}`, keysEdited=false, count = 6, rosterDirty=false;
  host.classList.add('u207-teacher');
  const current = n => !disposed && n === generation;
  const person = s => {const r=roster.find(r=>r.subject===s); return r ? `${r.seat} 號（${r.classKey}）` : `待核對 ${s}`;};
  const published = gid => snapshot?.groups?.find(d=>d.groupId===gid && d.artifact);
  function invalidatePreview(){phasePreview=null;host.querySelector('.save-preview')?.remove();}
  function changed(){ reviewed.clear(); invalidatePreview(); }
  function clear(){ generation++; request?.abort(); request=null; snapshot=null; draft=null; roster=[]; examples={}; reviewed.clear(); phasePreview=null; readAt=null; projection=false; busy=false; rosterDirty=false; keysEdited=false; }
  function error(e){
    if(authErrors.has(e?.code) || [401,403].includes(e?.status)){clear(); message=explainTeacherError(e);render();}
    else message=explainTeacherError(e);
  }
  function checkRead(){
    if(!visible())throw {code:'tab_hidden'};
    if(now()-lastRead < 5000)throw {code:'read_throttled'};
    lastRead=now();
  }
  async function refresh(withRoster=false){
    if(busy || disposed)return;
    try{checkRead();}catch(e){message=explainTeacherError(e);render();return;}
    const n=++generation;request?.abort();request=new AbortController();const signal=request.signal;
    busy=true;phasePreview=null;message='正在確認課堂權限與最新成果…';render();
    try{
      const value=await api.get(LESSONS[cls],{signal});
      if(!current(n))return;
      if(value.lesson && (value.lesson.phase!=='setup' || !keysEdited)){
        keysText=value.lesson.classKeys.join(' ');keysEdited=false;
      }
      let rows=roster;
      if(withRoster){
        const classKeys=keysText.split(/[\s,，]+/).filter(Boolean);
        if(!classKeys.length || classKeys.some(k=>!/^[\w-]{1,40}$/.test(k)) || new Set(classKeys).size!==classKeys.length)throw {code:'invalid_roster'};
        rows=checkedRoster(await loadRoster({classKeys,cls,signal}),cls);
        if(!current(n))return;
        rosterDirty=false;
      }
      snapshot={groups:[],eNotes:{},...value};roster=rows;
      if(value.lesson){draft=settingsFromLesson(value.lesson); count=Object.keys(draft.groups).length;}
      else draft=rows.length ? createSettings({cls,roster:rows,count}) : null;
      reviewed.clear();readAt=now();message=withRoster?'請逐筆確認班座、分片、組別與在場狀態，再確認各組交付員。':'已取得最新課堂；更新前未儲存設定已由最新設定取代。';
    }catch(e){if(current(n)){if(e.name!=='AbortError')error(e);}}
    finally{if(current(n)){busy=false;render();}}
  }
  function preview(phase){
    try{
      if(!draft || rosterDirty)throw {code:'invalid_roster'};
      const next=clone(draft);if(phase)next.phase=phase;
      validateSettings(next,{snapshot,roster});
      const assignmentChanged=!snapshot?.lesson || JSON.stringify([next.members,next.groups,next.classKeys]) !== JSON.stringify([snapshot.lesson.members,snapshot.lesson.groups,snapshot.lesson.classKeys]);
      if(assignmentChanged && Object.keys(next.members).some(s=>!reviewed.has(s))) {
        message='請逐筆勾選「已核對」，包含缺席狀態與分片，再預覽儲存。';render();return;
      }
      phasePreview=next;message='請核對以下異動預覽，再確認儲存。';render();
      host.querySelector('.save-preview')?.focus();
    }catch(e){error(e);render();}
  }
  async function save(){
    if(busy || !phasePreview || disposed)return;
    const body=clone(phasePreview),n=++generation;request?.abort();request=new AbortController();const signal=request.signal;
    busy=true;message='正在儲存並重新確認…';render();
    try{
      const result=await api.save(LESSONS[cls],body,{signal});if(!current(n))return;
      // The POST receipt is authoritative even if the following owner read fails.
      snapshot={...snapshot,lesson:result.lesson};draft=settingsFromLesson(result.lesson);phasePreview=null;reviewed.clear();
      keysText=result.lesson.classKeys.join(' ');keysEdited=false;
      if(!visible()){message='已儲存；回到這個分頁後請手動更新成果。';return;}
      const latest=await api.get(LESSONS[cls],{signal});if(!current(n))return;
      snapshot={groups:[],eNotes:{},...latest};
      draft=settingsFromLesson(snapshot.lesson);keysText=snapshot.lesson.classKeys.join(' ');keysEdited=false;
      readAt=now();lastRead=now();message='已儲存並核對最新課堂。';
    }catch(e){if(current(n)&&e.name!=='AbortError'){phasePreview=null;error(e);}}
    finally{if(current(n)){busy=false;render();}}
  }
  function render(){
    if(disposed)return;
    host.classList.toggle('is-projecting',projection);
    if(projection){
      renderProjection(host,projectBoard(snapshot,examples),{phase:snapshot?.lesson?.phase,readAt,local,
        onExit:()=>{projection=false;render();},onRefresh:()=>refresh()});
      const status=el('p',message,'projection-status');status.setAttribute('role','status');host.append(status);
      host.querySelectorAll('button').forEach(b=>{b.disabled=busy;});return;
    }
    host.replaceChildren();
    const heading=el('header',undefined,'teacher-heading');heading.append(el('p','YBS LAB / 教師課堂控制','eyebrow'),
      el('h1','志工成果展'),el('p','核對分組，讓每一組的發現都被看見。'));
    if(local)heading.append(el('strong','本機模擬・合成資料','local-badge'));host.append(heading);
    const tools=el('div',undefined,'teacher-tools');
    const classSelect=select([[922,'922・12/7 第 5 節'],[920,'920・12/14 第 7 節']],cls,value=>{
      clear();cls=Number(value);keysText=`c${cls}`;count=6;message='已切換獨立課堂，請重新讀取核對。';render();
    });classSelect.disabled=busy;tools.append(label('課堂',classSelect));
    const keys=el('input');keys.value=keysText;keys.placeholder='例如 c922_1 c922_2';keys.disabled=busy || snapshot?.lesson?.phase && snapshot.lesson.phase!=='setup';
    keys.oninput=()=>{keysText=keys.value;keysEdited=true;rosterDirty=true;changed();};tools.append(label('名冊分片代碼（空白分隔）',keys));
    tools.append(button('讀取課堂與核對名冊',()=>refresh(true)),button('手動更新課堂',()=>refresh()));
    const project=button('開啟投影',()=>{projection=true;message='';render();host.querySelector('h1')?.focus();});project.disabled=!snapshot?.lesson || busy;tools.append(project);host.append(tools);
    const status=el('p',message,'teacher-status');status.setAttribute('role','status');host.append(status);
    host.append(el('p',`上次更新 ${time(readAt)}。每次更新至少間隔 5 秒；不自動輪詢。`,'muted'));
    if(snapshot?.expired)host.append(el('p','保存期限已到，僅供教師查閱；清除須另行列單確認。','teacher-status'));
    if(draft){ renderSettings(); renderMissing(); }
    if(phasePreview)renderPreview();
    if(busy)host.querySelectorAll('button,input,select').forEach(e=>{e.disabled=true;});
  }
  function renderSettings(){
    const section=el('section',undefined,'teacher-section');section.append(el('h2','01 核對分組與課堂時間'));
    const frozen=!!snapshot?.lesson && snapshot.lesson.phase!=='setup', closed=snapshot?.lesson?.phase==='closed';
    const groupCount=select([[6,'六組・T1～T6'],[7,'七組・加透明圖示'],[8,'八組・加字典反例']],count,value=>{
      try{
        const next=createSettings({cls,roster,count:Number(value),opensAt:draft.opensAt,closesAt:draft.closesAt});
        count=Number(value);draft=next;draft.expectedAssignmentVersion=snapshot?.lesson?.assignmentVersion??0;changed();examples={};render();
      }catch(e){message=explainTeacherError(e);render();}
    });groupCount.disabled=cls===922||frozen;section.append(label('主題配置',groupCount));
    section.append(el('p',cls===922?'922：四台一區，六組；25 人時前五組各四人，最後一組五人。請逐筆比對現場座位。':'920 使用同套流程，依現場確認六至八組。'));
    for(const [key,title] of [['opensAt','開始時間（台灣）'],['closesAt','結束時間（台灣，最多 60 分鐘）']]){
      const input=el('input');input.type='datetime-local';input.value=localTime(draft[key]);input.disabled=frozen;
      input.oninput=()=>{draft[key]=toISO(input.value);invalidatePreview();};section.append(label(title,input));
    }
    const table=el('table'),head=el('thead'),tr=el('tr');
    for(const t of ['班座／分片','組別','在場','已核對'])tr.append(el('th',t));head.append(tr);table.append(head);
    const body=el('tbody'), ids=Object.keys(draft.groups);
    for(const [s,m] of Object.entries(draft.members)){
      const row=el('tr'),seat=el('th',person(s));seat.scope='row';row.append(seat);
      const group=select(ids.map(id=>[id,groupName(id)]),m.groupId,value=>{m.groupId=value;changed();render();});
      group.setAttribute('aria-label',`${person(s)} 組別`);group.disabled=closed || frozen && (snapshot.lesson.phase!=='group'||!!published(m.groupId)||!!snapshot.eNotes?.[s]);
      if(frozen)for(const o of group.options)if(published(o.value))o.disabled=true;
      const active=el('input');active.type='checkbox';active.checked=m.active;active.setAttribute('aria-label',`${person(s)} 在場`);
      active.disabled=group.disabled;active.onchange=()=>{m.active=active.checked;changed();render();};
      const confirm=el('input');confirm.type='checkbox';confirm.checked=reviewed.has(s);confirm.setAttribute('aria-label',`${person(s)} 已核對`);
      confirm.onchange=()=>{confirm.checked?reviewed.add(s):reviewed.delete(s);invalidatePreview();};
      for(const item of [group,active,confirm]){const td=el('td');td.append(item);row.append(td);}body.append(row);
    }
    table.append(body);const scroll=el('div',undefined,'roster-scroll');scroll.append(table);section.append(scroll);
    const groups=el('div',undefined,'teacher-group-grid'),cards=projectBoard(snapshot || {lesson:null});
    for(const [gid,g] of Object.entries(draft.groups)){
      const box=el('fieldset');box.append(el('legend',`${groupName(gid)}・${GROUP_MATERIALS[g.topicId].title}`));
      const options=Object.entries(draft.members).filter(([,m])=>m.groupId===gid && m.active).map(([s])=>[s,person(s)]);
      const publisher=select([['','請指定本組交付員'],...options],g.publisherSubject,value=>{g.publisherSubject=value;changed();render();});
      publisher.disabled=closed || frozen&&(snapshot.lesson.phase!=='group'||!!published(gid));box.append(label(`${groupName(gid)}交付員`,publisher));
      const target=select(ids.filter(id=>id!==gid).map(id=>[id,`${groupName(id)}${published(id)?'・已發布':'・未發布'}`]),g.reviewTargetGroupId,value=>{g.reviewTargetGroupId=value;changed();render();});
      target.disabled=closed || frozen&&(snapshot.lesson.phase!=='gallery'||!!published(gid)?.review);
      if(snapshot?.lesson?.phase==='gallery')for(const o of target.options)if(!published(o.value)&&o.value!==g.reviewTargetGroupId)o.disabled=true;
      box.append(label(`${groupName(gid)}回饋對象`,target));
      box.append(el('p',published(gid)?'已發布・組員與交付員凍結':'尚未發布'));
      const card=cards.find(c=>c.groupId===gid);
      if(card?.artifact){
        box.append(el('p',resultText(card)),el('p',card.artifact.reasonText),el('p',`根據：${card.artifact.evidenceRefs.map(sourceName).join('、')}`));
        box.append(el('p',card.review?`已回饋${groupName(card.review.targetGroupId)}：${card.review.text}`:'尚未送出回饋'));
      }
      if(!published(gid))box.append(button(examples[g.topicId]?'移除教師示例':'補充教師示例',()=>{examples[g.topicId]?delete examples[g.topicId]:examples[g.topicId]=teacherExample(g.topicId,count);render();}));
      groups.append(box);
    }
    section.append(groups,button('預覽設定異動',()=>preview()));host.append(section);
    const phases=el('section',undefined,'teacher-section');phases.append(el('h2','02 課堂階段'));
    const list=el('ol',undefined,'phase-list');for(const p of PHASES)list.append(el('li',PHASE_LABELS[p],p===(snapshot?.lesson?.phase||'setup')?'current':''));phases.append(list);
    if(snapshot?.lesson && !closed){
      const next=PHASES[PHASES.indexOf(snapshot.lesson.phase)+1];phases.append(button(`前進：${PHASE_LABELS[next]}`,()=>preview(next)));
      if(next!=='closed')phases.append(button('直接結束課堂',()=>preview('closed')));
    }
    phases.append(el('p','互學可發布與記短記；展示可回饋；個人檢核停止合作寫入；結束後停止學生合作讀取。'),el('p','本節最後整理任務並收束；後測另節施測。'));host.append(phases);
  }
  function renderMissing(){
    if(!snapshot?.lesson)return;
    const missing=missingWork(snapshot),section=el('section',undefined,'teacher-section');section.append(el('h2','03 缺漏與 e 度短記（教師私頁）'));
    section.append(el('p',`未交成果：${missing.artifacts.map(groupName).join('、')||'無'}；未回饋：${missing.reviews.map(groupName).join('、')||'無'}`));
    section.append(el('p',`未交 e 度短記 ${missing.notes.length} 人：${missing.notes.map(person).join('、')||'無'}`));
    section.append(el('p','短記是學生自述；實際問答由教師巡視核對。'));
    for(const [s,note] of Object.entries(snapshot.eNotes || {}))if(note){
      const details=el('details');details.append(el('summary',`${person(s)}・已交短記`));
      for(const [key,title] of [['question','我問的問題'],['takeaway','e 度反問／引導重點'],['verdict','自己的查核'],['evidenceRef','依據位置'],['checkReason','自己的結論與查核理由']])
        details.append(el('p',`${title}：${({agree:'同意',revise:'要修正',unsure:'還不確定'})[note[key]] || note[key]}`));
      section.append(details);
    }host.append(section);
  }
  function renderPreview(){
    const section=el('section',undefined,'teacher-section save-preview');section.tabIndex=-1;section.append(el('h2','儲存前核對'));
    section.append(el('p',`課堂 ${cls}｜設定版本 ${phasePreview.expectedAssignmentVersion}｜${PHASE_LABELS[snapshot?.lesson?.phase||'setup']} → ${PHASE_LABELS[phasePreview.phase]}`));
    section.append(el('p',`台灣時間 ${localTime(phasePreview.opensAt).replace('T',' ')} ～ ${localTime(phasePreview.closesAt).replace('T',' ')}`));
    for(const [s,m] of Object.entries(phasePreview.members)) {
      const before=snapshot?.lesson?.members[s];
      section.append(el('p',`${person(s)}：${before?`${groupName(before.groupId)}／${before.active?'在場':'缺席'} → `:'新增 → '}${groupName(m.groupId)}／${m.active?'在場':'缺席'}`));
    }
    for(const [gid,g] of Object.entries(phasePreview.groups)) {
      const before=snapshot?.lesson?.groups[gid];
      section.append(el('p',`${groupName(gid)}：交付員 ${before?person(before.publisherSubject)+' → ':''}${person(g.publisherSubject)}；回饋 ${before?groupName(before.reviewTargetGroupId)+' → ':''}${groupName(g.reviewTargetGroupId)}`));
    }
    section.append(button('確認儲存',save),button('返回修改',()=>{phasePreview=null;render();}));host.append(section);
  }
  render();
  return {refresh,clear(){clear();message='身分已變更，已清除教師資料。';render();},dispose(){clear();disposed=true;host.replaceChildren();},
    project(){if(snapshot?.lesson){projection=true;message='';render();}}};
}
