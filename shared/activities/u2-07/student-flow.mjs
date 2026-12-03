import {node,button,select,renderSource,personalView,displayName,taiwanTime} from './view.mjs?v=362be91826100234e31d63980c6f57cc35df571aceb2f2353a23719f9ba2f3db';
import {CORE_ROUNDS,STUDENT_COPY,LESSON_TIMING} from './presentation.mjs?v=362be91826100234e31d63980c6f57cc35df571aceb2f2353a23719f9ba2f3db';
import {GROUP_MATERIALS,INDIVIDUAL_SOURCE_SECTIONS,HINT_EXAMPLES,materialURL} from './materials.mjs?v=362be91826100234e31d63980c6f57cc35df571aceb2f2353a23719f9ba2f3db';
import {createMemoryDrafts,draftScope,validatePersonalInstance} from './submission.mjs?v=362be91826100234e31d63980c6f57cc35df571aceb2f2353a23719f9ba2f3db';
import {LESSONS,validateArtifact,validateNote,validateReview,envelope,cooperationMessage} from './cooperation-api.mjs?v=362be91826100234e31d63980c6f57cc35df571aceb2f2353a23719f9ba2f3db';

// Labels describe candidates, never mark a candidate correct. Candidate values come only from context.material.
const labels={editedFieldId:'修改的欄位',value:'修改後數值',errorSpanId:'辨識差異位置',correctionCode:'校正結果',textId:'來源文字',audioId:'固定朗讀片段',
 directionCode:'轉換方向',restoredTextId:'還原結果',sizeRelationCode:'含字典大小',imageId:'圖檔',detailRef:'觀察細節',purposeCode:'用途',
 packageId:'來源包',replaceFileId:'應更換的檔案',claimCode:'我們的主張',alternativeCode:'另一種做法的問題',
 capacity:'名額',time:'時間',place:'地點',direction:'方向詞',south:'南邊',north:'北邊',unchanged:'保持原稿',smaller:'較小',equal:'相同',larger:'較大',
 notice:'公告.pdf',icon:'圖示.png',readme:'說明.txt',none:'沒有需替換的檔案',focus:'指定觀察區',edge:'邊緣',
 'small-text':'小字',background:'背景','transparent-icon':'透明圖示','distant-poster':'遠觀海報','smallest-file':'檔案最小',
 'editable-conversion':'轉成可編輯稿','rename-only':'只改副檔名','skip-other-fields':'略過其他欄核對','speech-to-text':'語音成為文字',
 'text-to-speech':'文字成為聲音','skip-source-check':'省略核對來源','read-fluency-only':'只看句子通順','skip-text-check':'省略核對原文',
 'arbitrary-audio':'任意選音檔',lossless:'可完整還原',lossy:'會捨棄內容','ignore-dictionary':'忽略字典大小','size-means-restoration':'只用大小判斷還原',
 'lossless-raster-transparent':'支援無損點陣與透明','lossy-size-tradeoff':'有損細節與大小的取捨','smallest-only':'只選最小檔案',
 'extension-only':'只看副檔名','white-is-transparent':'把白底當透明','lossless-archive':'無損打包還原','auto-correct-archive':'打包會自動修正內容',
 'count-only':'只比檔數','zip-auto-updates':'ZIP 會自動更新版本'};
function option(v){return {value:v,label:labels[v]??displayName(v)};}
const groupNumber=id=>String(id).replace(/^g([1-8])$/,'$1');
function input(label,max){const wrap=node('label',label),field=node('textarea');field.rows=2;field.maxLength=max;field.setAttribute('aria-label',label);wrap.append(field);return {wrap,field};}
function choice(parent,label,values){const c=select(label,values.map(option));parent.append(c.wrap);return c.field;}
function section(parent,title){const s=node('section');s.className='u207-section';s.append(node('h2',title));parent.append(s);return s;}
function controls(parent){const b=node('div');b.className='btns';parent.append(b);return b;}
function references(parent,refs,multiple=false){
 if(!multiple)return choice(parent,'依據位置',refs);
 const group=node('fieldset');group.append(node('legend','依據位置（選 1～2 處）'));
 const boxes=refs.map(ref=>{const label=node('label'),box=node('input');box.type='checkbox';box.value=ref;label.append(box,document.createTextNode(displayName(ref)));group.append(label);return box;});parent.append(group);
 return {get:()=>boxes.filter(b=>b.checked).map(b=>b.value),restore:values=>boxes.forEach(b=>b.checked=values?.includes(b.value)===true)};
}
function sourceCards(parent,topic,refs,manifest,heading=true){
 const m=GROUP_MATERIALS[topic];if(!m)return;
 if(heading)parent.append(node('h3',m.title));parent.append(node('p',m.task));
 const sources=node('div');sources.className='u207-sources';
 for(const source of m.sources.filter(s=>!refs||refs.includes(s.id))){
  const use=Object.values(m.byGroupCount??{}).find(plan=>plan.sourceIds.includes(source.id))?.use;
  if(use)sources.append(node('p','用途條件：'+use));
  renderSource(sources,source,manifest);
 }parent.append(sources);
}
function previewText(value){
 if(value.result)return Object.entries(value.result).map(([k,v])=>`${labels[k]??k}：${labels[v]??displayName(v)}`).join('；')+
  `。主張：${labels[value.claimCode]??value.claimCode}。依據：${value.evidenceRefs.map(displayName).join('、')}。${value.reasonText}。另一種做法：${labels[value.alternativeCode]??value.alternativeCode}`;
 if(value.takeaway)return `我問：${value.question}。e 度反問／引導重點：${value.takeaway}。我的查核：${({agree:'同意',revise:'要修正',unsure:'還不確定'})[value.verdict]}。依據：${displayName(value.evidenceRef)}。自己的結論與查核理由：${value.checkReason}`;
 return `依據：${displayName(value.evidenceRef)}。${value.text}`;
}
function artifactResult(artifact,topic){
 const r=artifact.result,word=v=>labels[v]??displayName(v);
 switch(topic){
  case 'T1':return `${word(r.editedFieldId)} → ${r.value}`;
  case 'T2':return `${word(r.errorSpanId)} → ${word(r.correctionCode)}`;
  case 'T3':return `${word(r.directionCode)}｜${word(r.audioId)}`;
  case 'T4':case 'T8':return `${String(r.restoredTextId).endsWith('-original')?'還原為原文':word(r.restoredTextId)}｜含字典${word(r.sizeRelationCode)}`;
  case 'T5':case 'T7':return `${word(r.imageId)}｜${word(r.purposeCode)}`;
  case 'T6':return `更換：${word(r.replaceFileId)}`;
  default:return Object.entries(r).map(([k,v])=>`${labels[k]??k}：${word(v)}`).join(' · ');
 }
}
function receipt(ok){if(!ok)throw Object.assign(Error('unconfirmed_receipt'),{code:'temporarily_unavailable'});}
const notePayload=n=>Object.fromEntries(['question','takeaway','verdict','evidenceRef','checkReason'].map(k=>[k,n?.[k]]));
/** W7 supplies existing client/identity hooks; no login, Worker origin or policy is constructed here.
 * personal.start(round) uses existing start/resume and returns {question:{slot,data:{instance,datasetToken}},completed?,pending?}.
 * personal.answer(round,payload) returns {correct,question?,completed?,pending?}; only a confirmed receipt advances UI.
 */
export async function mountStudentActivity({host,identity,getIdentity=()=>identity,personal,cooperation=null,mode='individual',
  manifest=null,drafts=createMemoryDrafts(),now=()=>Date.now(),simulation=false,onComplete=()=>{}}={}){
 if(!host||!identity?.uid||!identity.project||!personal||
  ['contentVersion','contentHash','graderVersion','configVersion'].some(k=>identity.versions?.[k]==null))throw Error('u207_student_options_required');
 const initialIdentity=JSON.stringify(identity),lessonId=LESSONS[identity.cls];
 const cooperative=mode==='cooperative'&&!!cooperation&&!!lessonId&&!identity.guest&&identity.project==='ybs-lab';
 let alive=true,revision=0,context=null,scope=null,board=null,boardStale=false,handle=null,question=null,round=0,busy=false,next=null,hintLevel=0;
 let noteReceipt=null,finished=false;
 const results=new Map(),personalDrafts=new Map(),seen=new Set(),receipts={artifact:null,review:null};
 const stable=()=>alive&&!finished&&JSON.stringify(getIdentity())===initialIdentity;
 function guard(){if(finished)throw Error('u207_lesson_complete');if(!stable()){dispose();throw Error('u207_identity_changed');}}
 if(!manifest){const r=await fetch(materialURL('materials/manifest.json'),{cache:'no-store'});if(!r.ok)throw Error('u207_media_unavailable');manifest=await r.json();}
 guard();host.classList.add('wrap','u207-student');host.replaceChildren();
 const hero=node('header');hero.className='u207-hero';
 hero.append(node('p','次元交會 / 志工成果展'),node('h1','把資訊，交付好。'),node('p','從一份來源，到全班都看懂的發現。'));
 const mission=node('span',cooperative?'一起觀察 · 說出依據 · 交付成果':'自己觀察 · 核對來源 · 交付成果');mission.className='u207-mission';hero.append(mission);host.append(hero);
 if(simulation){const badge=node('p','體驗預覽 · 不計正式成績；e 度需自行提問');badge.className='u207-preview-badge';host.append(badge);}
 const roadmap=node('nav');roadmap.className='u207-roadmap';roadmap.setAttribute('aria-label','學習步驟');host.append(roadmap);
 function jump(target){
  for(const link of roadmap.children){if(link.dataset.step===target.dataset.step)link.setAttribute('aria-current','step');else link.removeAttribute('aria-current');}
  target.scrollIntoView({behavior:'instant',block:'start'});target.tabIndex=-1;target.focus({preventScroll:true});}
 function step(target,number,label,description){
  target.dataset.step=String(number).padStart(2,'0');
  const link=button(label,()=>jump(content.hidden?entry:target));link.className='u207-step-link';link.dataset.step=target.dataset.step;if(number===1)link.setAttribute('aria-current','step');link.append(node('small',description));roadmap.append(link);
 }

 const status=node('p');status.className='u207-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');host.append(status);
 const say=text=>status.textContent=text;
 const entry=section(host,'先看影片');entry.classList.add('u207-entry');entry.dataset.step='01';
 entry.append(node('p',STUDENT_COPY.entry));
 const videoGrid=node('div');videoGrid.className='u207-video-grid';
 for(const [i,title] of ['資料轉換','資料壓縮'].entries()){
  const card=node('article');card.append(node('span',`影片 0${i+1}`),node('h3',title),node('p',i===0?'換個形式，內容還正確嗎？':'檔案變小，還原得回來嗎？'));videoGrid.append(card);
 }
 entry.append(videoGrid,node('p',`${LESSON_TIMING.selfStudyMinutes} 分鐘 · ${LESSON_TIMING.videoSpeed} 倍速 · 到因材網完整觀看後再回來`));
 const content=node('div');content.hidden=true;host.append(content);
 const study=section(content,'先看來源，再說明你的判斷');
 study.append(node('p','打開一張來源卡，先觀察，再自己試一次。'));
 for(const item of INDIVIDUAL_SOURCE_SECTIONS){const d=node('details');d.className='u207-study-topic topic-'+item.topics[0];d.append(node('summary',item.title));
  item.topics.forEach(topic=>sourceCards(d,topic,topic==='T5'?['G-T5-six-image','G-T5-poster']:null,manifest));
  sourcePractice(d,item);study.append(d);}
 const group=cooperative?section(content,'我的小組任務'):null;
 const noteSection=cooperative?section(content,'問 e 度，帶回來查核'):null;
 const gallery=cooperative?section(content,'全班成果展'):null;
 const personalSection=section(content,'我的個人檢核');personalSection.classList.add('u207-personal');
 personalSection.append(node('p','兩關都要做，每關各有兩份不同資料。答錯可查來源後修正，不扣分。'),
  node('p','答案草稿只留在本頁；切關或重整後，請確認已答對份數。'));
 const nav=controls(personalSection),progress=node('p'),stage=node('div'),hints=node('div'),actions=controls(personalSection);
 nav.classList.add('u207-round-nav');progress.className='u207-progress';
 personalSection.insertBefore(progress,actions);personalSection.insertBefore(stage,actions);personalSection.insertBefore(hints,actions);
 for(let i=0;i<2;i++)nav.append(button(`查看第 ${i+1} 關：${CORE_ROUNDS[i].name}`,()=>startRound(i)));
 const send=button('送出檢核',submitPersonal),nextButton=button('下一份資料',()=>{guard();if(!next)return;acceptQuestion(next);next=null;renderPersonal();});
 const hint=button('查看提示',()=>{guard();if(!question)return;hintLevel=Math.min(3,hintLevel+1);hints.replaceChildren(node('p',CORE_ROUNDS[round].hints[hintLevel-1]));
  if(hintLevel===3){const e=HINT_EXAMPLES[round===0?'conversion':'compression'];
   if(round===1)renderSource(hints,{type:'dictionary',original:e.original,dictionary:e.dictionary,body:e.body},manifest);
   else hints.append(node('p',`示例原公告：名額 ${e.before.capacity}，時間 ${e.before.time}；要求：${e.request}。`));
   hints.append(node('p',e.explanation));if(e.image)renderSource(hints,e.image,manifest);}});
 actions.append(send,hint,nextButton);
 send.disabled=true;nextButton.hidden=true;
 step(study,1,'自學','看影片與來源');
 if(group){step(group,2,'組內＋e 度','一起說明與查核');noteSection.dataset.step=group.dataset.step;}
 if(gallery)step(gallery,3,'展示','看作品給回饋');
 step(personalSection,cooperative?4:2,'個人檢核','兩關各兩份');
 const summary=section(content,'我的完成狀態'),summaryText=node('p');summary.append(summaryText);
 const completion=section(host,'今天的任務已結束');completion.classList.add('u207-completion');completion.hidden=true;
 summary.append(button('完成今天的任務',()=>{
  guard();updateSummary();finished=true;revision++;handle?.dispose();handle=null;question=next=null;
  personalDrafts.clear();drafts.clear();stage.replaceChildren();send.disabled=true;nextButton.hidden=true;
  content.hidden=true;entry.hidden=true;roadmap.hidden=true;say('');
  completion.append(node('p',STUDENT_COPY.finished),summaryText);completion.hidden=false;
  onComplete();completion.tabIndex=-1;completion.focus();completion.scrollIntoView({block:'start'});
 }));
 entry.append(button(STUDENT_COPY.videoDone,async()=>{guard();entry.hidden=true;content.hidden=false;if(cooperative){await refreshContext();jump(group);}else{say('先瀏覽六類來源；準備好再選一關開始。');jump(study);}}));
 function updateSummary(){
  const passed=[...results.values()].filter(v=>v==='passed').length;
  summaryText.textContent=(personal.summary?.()??(`核心 ${passed}／2；整個活動 ${passed}／4。`+[0,1].map(i=>`第 ${i+1} 關：${results.get(i)==='passed'?'已通過':results.get(i)==='pending'?'待老師核對':'尚未確認通過'}`).join('；')))+
   (cooperative?`；小組成果：${receipts.artifact||context?.artifactPublished?'已發布':'尚未發布'}；回饋：${receipts.review||context?.reviewSubmitted?'已送出':'尚未送出'}；我的 e 度短記：${noteReceipt||context?.eNoteSubmitted?'已送出':'尚未送出'}`:'');
 }
 function sourcePractice(parent,item){
  const box=node('section');box.className='u207-card';box.append(node('h3','換你操作：'+item.title));
  const fields=[],add=(label,max=80)=>{const c=input(label,max);fields.push(c.field);box.append(c.wrap);};
  switch(item.topics[0]){
   case 'T1':add('修改後名額、時間與地點');break;
   case 'T2':add('我校正後的公告');break;
   case 'T3':{const c=select('我選的固定片段與方向',[{value:'g-east/text-to-speech',label:'東門朗讀，文字成為聲音'},{value:'g-west/text-to-speech',label:'西門朗讀，文字成為聲音'},{value:'g-east/speech-to-text',label:'東門朗讀，聲音成為文字'}]);box.append(c.wrap);fields.push(c.field);break;}
   case 'T4':add('我還原的完整文字');add('原文、字典加代號串各多少單位？');break;
   case 'T5':{const c=select('依透明圖示用途，我選的圖檔',['g-icon.png','g-icon-j82.jpg','g-icon-j14.jpg']);box.append(c.wrap);fields.push(c.field);add('我在背景、細線或小字看到的差異');break;}
   case 'T6':{const c=select('我認為應更換的檔案',['公告.pdf','圖示.png','說明.txt','不用更換']);box.append(c.wrap);fields.push(c.field);add('我找到的版本與內容差異');break;}
  }
  const result=node('p');result.setAttribute('role','status');box.append(button('預覽我的操作結果',()=>{guard();result.textContent=fields.every(f=>f.value.trim())?fields.map(f=>({'g-east/text-to-speech':'東門朗讀，文字成為聲音','g-west/text-to-speech':'西門朗讀，文字成為聲音','g-east/speech-to-text':'東門朗讀，聲音成為文字'})[f.value]??displayName(f.value)).join('；')+'。請再對照來源。這是本頁練習，不列為過關。':'先完成這張來源卡的操作欄位。';}),result);parent.append(box);
 }
 function remember(){if(handle&&question)personalDrafts.set(personalKey(question),handle.draft());}
 function personalKey(q){return JSON.stringify([initialIdentity,identity.versions,q.data.datasetToken,q.data.instance.id,round]);}
 function validatedQuestion(q){
  validatePersonalInstance(q?.data?.instance);
  if(q.data.instance.round!==round||![0,1].includes(q.slot)||!/^[\w-]{22}$/.test(q.data.datasetToken||''))throw Error('u207_personal_projection_required');
  return structuredClone(q);
 }
 function acceptQuestion(q){question=validatedQuestion(q);}
 function renderPersonal(){
  handle?.dispose();handle=personalView(question.data.instance,stage,{manifest,changed:()=>{guard();remember();}});
  handle.restoreDraft(personalDrafts.get(personalKey(question)));hintLevel=0;hints.replaceChildren();
  progress.textContent=`第 ${round+1} 關 · 第 ${question.slot+1}／2 份資料 · 已答對 ${question.slot}／2 份`;
  send.disabled=false;nextButton.hidden=true;hint.disabled=false;
 }
 function personalProblem(error){
  const code=String(error?.code??'').replaceAll('_','-');
  if(['identity-changed','login-required','reauth-required','stale'].includes(code)){
   personalDrafts.clear();handle?.dispose();handle=null;question=next=null;stage.replaceChildren();send.disabled=true;say('請重新登入，再讀取這一關。');return;
  }
  if(code==='restart-required'||code.startsWith('ticket-')||['content-changed','version-changed'].includes(code)){
   personalDrafts.clear();handle?.dispose();handle=null;question=next=null;stage.replaceChildren();send.disabled=true;nextButton.hidden=true;
   say('題目版本或答題期限已更新，請重新選關；已答對份數以讀回的回條為準。');return;
  }
  if(['round-locked','round-not-open','previous-round-required','round-not-allowed'].includes(code)){say('這一關還不能開始，請先完成前一關；兩關的來源仍可先看。');return;}
  say(typeof personal.explain==='function'?personal.explain(error):STUDENT_COPY.offline);
 }
 async function startRound(value){
  guard();if(busy)return;remember();handle?.dispose();handle=null;question=null;next=null;round=value;const g=++revision;
  busy=true;send.disabled=true;nextButton.hidden=true;stage.replaceChildren();say('正在讀取這一關；已答對份數以回條為準。');
  try{const v=await personal.start(round);guard();if(g!==revision)return;
   if(v.completed===true){results.set(round,v.pending||identity.guest?'pending':'passed');progress.textContent=v.pending||identity.guest?STUDENT_COPY.pending:'這一關已有完成回條。';}
   else{acceptQuestion(v.question);renderPersonal();say('請核對三張卡，再用自己的答案送出。');}
  }catch(e){if(stable())personalProblem(e);}
  finally{busy=false;updateSummary();}
 }
 async function submitPersonal(){
  guard();if(busy||!handle||!question)return;
  if(!handle.ready()){say('請先完成三張卡的結果。');return;}
  remember();const q=question,g=revision;busy=true;send.disabled=true;
  try{const v=await personal.answer(round,handle.submission(q.data.datasetToken));guard();if(g!==revision)return;
   if(v.correct===false){say(STUDENT_COPY.wrong);return;}
   if(v.correct!==true)throw Error('u207_unconfirmed_answer');
   if(q.slot===0){validatedQuestion(v.question);
    if(v.completed||v.question.slot!==1||v.question.data.instance.round!==round||v.question.data.datasetToken===q.data.datasetToken||v.question.data.instance.id===q.data.instance.id||seen.has(v.question.data.datasetToken))throw Error('u207_distinct_data_required');
    next=v.question;seen.add(q.data.datasetToken);nextButton.hidden=false;progress.textContent=`第 ${round+1} 關 · 已答對 1／2 份`;say('這份答對了。按「下一份資料」繼續。');
   }else{if(v.completed!==true)throw Error('u207_completion_unconfirmed');
    results.set(round,v.pending||identity.guest?'pending':'passed');personalDrafts.delete(personalKey(q));handle.dispose();handle=null;
    progress.textContent=results.get(round)==='pending'?STUDENT_COPY.pending:`第 ${round+1} 關 · 已答對 2／2 份`;say(progress.textContent);hint.disabled=true;}
  }catch(e){if(stable())personalProblem(e);}
  finally{busy=false;send.disabled=!handle||!!next;updateSummary();}
 }
 function contextOpen(){
  const opens=Date.parse(context?.opensAt),closes=Date.parse(context?.closesAt);
  if(!context||context.phase==='closed'||!Number.isFinite(opens)||!Number.isFinite(closes)||now()<opens||now()>=closes){clearCooperation();say('這堂成果展尚未開放或已關閉，請依老師指示進行個人檢核。');return false;}
  return true;
 }
 function clearCooperation(){drafts.clear();scope=null;context=null;board=null;boardStale=false;noteReceipt=null;receipts.artifact=receipts.review=null;group?.replaceChildren(node('h2','我的小組任務'));noteSection?.replaceChildren(node('h2','問 e 度，帶回來查核'));gallery?.replaceChildren(node('h2','全班成果展'));}
 async function coopError(e){
  if(!stable())return;
  if(['assignment_changed','content_changed'].includes(e.code)){clearCooperation();await refreshContext(true);}
  if(['phase_denied','lesson_not_open','not_open'].includes(e.code)){clearCooperation();renderContextRetry();}
  if(e.code==='target_changed'){boardStale=true;renderGallery();}
  if(context&&e.code==='already_published'){context.artifactPublished=true;renderGroup();}
  if(context&&e.code==='already_reviewed'){context.reviewSubmitted=true;renderGallery();}
  if(context&&e.code==='already_submitted'){context.eNoteSubmitted=true;renderGroup();}
  say(cooperationMessage(e));
 }
 async function refreshContext(internal=false){
  guard();if(!cooperative||busy&&internal!==true)return;busy=true;const g=revision;
  try{const c=await cooperation.context(lessonId);guard();if(g!==revision)return;
   const key=draftScope({...identity,lessonId},c);if(scope&&scope!==key)clearCooperation();context=c;scope=key;
   if(!contextOpen())return;renderGroup();renderGallery();say('先自己預測，再向夥伴指出一處來源。');
  }catch(e){if(stable()){
   if(['not_assigned','not_rostered','class_hint_required','phase_denied','lesson_not_open','not_open','login_required','assignment_changed','content_changed'].includes(e.code))clearCooperation();
   if(!context)renderContextRetry();say(cooperationMessage(e));}}
  finally{busy=false;updateSummary();}
 }
 function renderContextRetry(){group.replaceChildren(node('h2','我的小組任務'),node('p',STUDENT_COPY.noGroup),button('重新查看小組',refreshContext));}
 function formPreview(parent,get,submit,label){
  const preview=node('div'),errorText=node('p');errorText.setAttribute('role','status');preview.className='u207-preview';preview.hidden=true;let prepared=null;
  const confirm=button(label,async()=>{
   guard();if(busy||!contextOpen()||!prepared)return;
   let current;try{current=get();}catch(e){errorText.textContent=cooperationMessage(e);say(cooperationMessage(e));return;}
   if(JSON.stringify(current)!==JSON.stringify(prepared.value)){preview.hidden=true;prepared=null;say('內容已改動，請重新預覽。');return;}
   busy=true;confirm.disabled=true;
   try{await submit(prepared);guard();preview.hidden=true;prepared=null;updateSummary();}
   catch(e){errorText.textContent=cooperationMessage(e);await coopError(e);}finally{busy=false;confirm.disabled=false;}
  });
  const show=button('預覽'+(label==='發布一次'?'成果':label==='存下我的短記'?'短記':'回饋'),()=>{
   guard();if(!contextOpen())return;
   try{const value=get();prepared={value,requestId:prepared&&JSON.stringify(prepared.value)===JSON.stringify(value)?prepared.requestId:crypto.randomUUID()};
    preview.replaceChildren(node('h4','確認這份內容'),node('p',previewText(value)),confirm);preview.hidden=false;say('請核對預覽，再確認送出。');
   }catch(e){errorText.textContent=cooperationMessage(e);say(cooperationMessage(e));}
  });parent.append(show,errorText,preview);return {show,preview};
 }
 function renderGroup(){
  group.replaceChildren(node('h2','我的小組任務'),button('重新查看小組',refreshContext));
  if(!context?.groupId||!context.material){group.append(node('p',STUDENT_COPY.noGroup));return;}
  const c=context,m=c.material;
  group.className='u207-section u207-group topic-'+c.topicId;
  const groupHeader=node('div');groupHeader.className='u207-group-heading';
  groupHeader.append(node('strong',groupNumber(c.groupId).padStart(2,'0')));
  const intro=node('div');intro.append(node('p',`第 ${groupNumber(c.groupId)} 組的任務`),node('h3',GROUP_MATERIALS[c.topicId]?.title??'來源探究'));groupHeader.append(intro);group.append(groupHeader,node('p',STUDENT_COPY.group));
  sourceCards(group,c.topicId,m.evidenceRefs,manifest,false);
  const prediction=input('我的預測與依據（只留本頁）',120);group.append(prediction.wrap);prediction.field.oninput=()=>drafts.set(scope+':prediction',prediction.field.value);
  prediction.field.value=drafts.get(scope+':prediction')??'';
  const explanation=button('我已向夥伴說明依據',()=>{guard();say('請比較兩種做法，再由交付員整合成果。');});group.append(explanation);
  group.append(node('p',c.isPublisher?'由你代表發布。':'請把你的依據告訴交付員。'));
  const artifact=node('section');artifact.className='u207-card';artifact.append(node('h3','我們的成果'),node('p',STUDENT_COPY.publish));group.append(artifact);
  if(c.artifactPublished||receipts.artifact)artifact.append(node('p','已發布；原來的成果保留，不再覆寫。'));
  else if(c.isPublisher&&c.phase==='group'){
   const result={};for(const [key,values] of Object.entries(m.resultOptions)){
    if(Array.isArray(values))result[key]=choice(artifact,labels[key]??key,values);
    else{const wrap=node('label',labels[key]??key),f=node('input');f.type='number';f.min=values.min;f.max=values.max;f.step=1;f.setAttribute('aria-label',labels[key]??key);wrap.append(f);artifact.append(wrap);result[key]=f;}
   }
   const claim=choice(artifact,'我們的主張',m.claimCodes),alternative=choice(artifact,'另一種做法的問題',m.alternativeCodes),refs=references(artifact,m.evidenceRefs,true),reason=input('一句解釋（最多 80 字）',80);artifact.append(reason.wrap);
   const get=()=>validateArtifact({result:Object.fromEntries(Object.entries(result).map(([k,f])=>[k,f.type==='number'&&f.value!==''?Number(f.value):f.value])),claimCode:claim.value,evidenceRefs:refs.get(),reasonText:reason.field.value,alternativeCode:alternative.value},m);
   const saved=drafts.get(scope+':artifact');if(saved){for(const [k,f] of Object.entries(result))f.value=saved.result[k];claim.value=saved.claimCode;alternative.value=saved.alternativeCode;refs.restore(saved.evidenceRefs);reason.field.value=saved.reasonText;}
   artifact.oninput=artifact.onchange=()=>{const raw={result:Object.fromEntries(Object.entries(result).map(([k,f])=>[k,f.value])),claimCode:claim.value,evidenceRefs:refs.get(),reasonText:reason.field.value,alternativeCode:alternative.value};drafts.set(scope+':artifact',raw);};
   formPreview(artifact,get,async p=>{const v=await cooperation.publish(lessonId,envelope(context,'artifact',p.value,p.requestId));guard();
    receipt(v.groupId===context.groupId&&/^[a-f0-9]{64}$/.test(v.artifactHash||'')&&Number.isFinite(Date.parse(v.publishedAt)));
    receipts.artifact=v;drafts.delete(scope+':artifact');say('成果已發布：'+taiwanTime(v.publishedAt));renderGroup();},'發布一次');
  }else artifact.append(node('p','請在老師開放小組操作時，由交付員整合發布。'));
  renderNote(m);
  group.append(button('接著記下我的 e 度查核 →',()=>jump(noteSection)));
  noteSection.append(button('接著看全班成果 →',()=>jump(gallery)));
 }
 function renderNote(m){
  noteSection.replaceChildren(node('h2','問 e 度，帶回來查核'));
  noteSection.className='u207-section u207-note topic-'+context.topicId;
  const guide=node('div');guide.className='u207-note-guide';
  for(const [i,text] of ['帶著觀察去提問','用自己的話記重點','回來源查核，寫結論'].entries())guide.append(node('p',`${i+1}　${text}`));
  noteSection.append(node('p','每個人都要問一次；組內討論時就能先記。'),
   node('p','指出小組來源卡的一處現象，再問「為什麼」或「怎樣核對」；不要請 e 度替你選答案。帶回重點後，用來源查核。'),
   node('p','提問示例：'+GROUP_MATERIALS[context.topicId].eQuestion),guide,node('p','不貼個人檢核題、完整對話或個人資料。'));
  const note=node('section');note.className='u207-card';noteSection.append(note);
  if(context.eNoteSubmitted||noteReceipt){note.append(node('p','我的短記已送出。'));if(context.phase==='group')note.append(button('讀回我的短記',async()=>{guard();if(busy||!contextOpen())return;busy=true;
   try{const v=await cooperation.note(lessonId);guard();if(v.note){receipt(v.note.groupId===context.groupId);validateNote(notePayload(v.note),m.evidenceRefs);noteReceipt=v.note;const display=node('p',previewText(v.note));note.append(display);}else say('尚未讀到短記回條。');}
   catch(e){await coopError(e);}finally{busy=false;}}));return;}
  if(context.phase!=='group'){note.append(node('p','短記在小組操作階段送出。'));return;}
  const question=input('我問的問題（最多 120 字）',120),takeaway=input('e 度反問／引導重點（最多 80 字）',80),reason=input('自己的結論與查核理由（最多 40 字）',40);
  note.append(question.wrap,takeaway.wrap);const verdict=select('我的查核',[{value:'agree',label:'同意'},{value:'revise',label:'要修正'},{value:'unsure',label:'還不確定'}]);note.append(verdict.wrap);
  const ref=references(note,m.evidenceRefs);note.append(reason.wrap);
  const fields={question:question.field,takeaway:takeaway.field,verdict:verdict.field,evidenceRef:ref,checkReason:reason.field};
  const raw=()=>Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,f.value]));
  const saved=drafts.get(scope+':note');if(saved)for(const [k,f] of Object.entries(fields))f.value=saved[k]??'';
  note.oninput=note.onchange=()=>drafts.set(scope+':note',raw());
  const get=()=>validateNote(raw(),m.evidenceRefs);
  formPreview(note,get,async p=>{const v=await cooperation.saveNote(lessonId,envelope(context,'note',p.value,p.requestId));guard();
   receipt(v.note?.groupId===context.groupId&&Object.entries(p.value).every(([k,value])=>v.note[k]===value));
   context.eNoteSubmitted=true;drafts.delete(scope+':note');renderGroup();say('短記已送出；可按「讀回我的短記」確認本人內容。');},'存下我的短記');
 }
 function renderGallery(){
  gallery.replaceChildren(node('h2','全班成果展'),node('p',STUDENT_COPY.feedback),button('更新成果',refreshBoard));
  if(!board){gallery.append(node('p','按「更新成果」查看已發布作品，不會自動更新。'));return;}
  gallery.append(node('p','更新時間：'+taiwanTime(board.readAt)),node('p','先看發現，再打開來源查核。未發布的組別可能尚未列出。'));
  if(!board.groups.length)gallery.append(node('p','目前還沒有已發布作品。'));
  const grid=node('div');grid.className='u207-gallery-grid';gallery.append(grid);
  for(const g of board.groups){
   const card=node('article');card.className='u207-card u207-exhibit topic-'+g.topicId;
   card.append(node('strong',groupNumber(g.groupId).padStart(2,'0')),node('h3',`第 ${groupNumber(g.groupId)} 組 · ${GROUP_MATERIALS[g.topicId]?.title??'來源探究'}`));
   if(!g.artifact)card.append(node('p','尚未發布'));
   else{
    const result=node('p',artifactResult(g.artifact,g.topicId));result.className='u207-artifact-result';
    const claim=node('p',labels[g.artifact.claimCode]??displayName(g.artifact.claimCode));claim.className='u207-claim';
    const evidence=node('p','根據：'+g.artifact.evidenceRefs.map(displayName).join('、'));evidence.className='u207-evidence';
    const alternative=node('details');alternative.append(node('summary','比較另一種做法'),node('p',labels[g.artifact.alternativeCode]??displayName(g.artifact.alternativeCode)));
    card.append(result,claim,node('p',g.artifact.reasonText),evidence,alternative,node('p','發布時間：'+taiwanTime(g.publishedAt)));
    const sources=node('details');sources.append(node('summary','查看這件作品的來源'));sourceCards(sources,g.topicId,g.artifact.evidenceRefs,manifest);card.append(sources);}
   if(g.review)card.append(node('p','回饋：'+g.review.text));grid.append(card);
  }
  gallery.append(button('接著做個人檢核 →',()=>jump(personalSection)));
  if(boardStale){gallery.append(node('p','回饋對象作品已更新，請按「更新成果」後重新預覽。'));return;}
  const target=board.groups.find(g=>g.groupId===context.reviewTargetGroupId);
  if(context.reviewSubmitted||receipts.review){gallery.append(node('p','小組回饋已送出，保留原件。'));return;}
  if(!context.isPublisher||context.phase!=='gallery')return;
  if(!target?.artifact){gallery.append(node('p','指定對象尚未發布；請等老師確認，再手動更新成果。'));return;}
  const review=node('section');review.className='u207-card';review.append(node('h3',`回饋第 ${groupNumber(target.groupId)} 組`),node('p','先打開作品來源，再寫具體證據、問題或建議；只說「很好」還不夠。'));gallery.append(review);
  const kind=select('回饋類型',[{value:'evidence',label:'指出證據'},{value:'question',label:'提出問題'},{value:'suggestion',label:'提供建議'}]);review.append(kind.wrap);
  const refs=target.artifact.evidenceRefs,ref=references(review,refs),text=input('回饋內容（最多 80 字）',80);review.append(text.wrap);
  const reviewKey=scope+':review:'+target.artifactHash,saved=drafts.get(reviewKey);if(saved){kind.field.value=saved.kind;ref.value=saved.evidenceRef;text.field.value=saved.text;}
  review.oninput=review.onchange=()=>drafts.set(reviewKey,{kind:kind.field.value,evidenceRef:ref.value,text:text.field.value});
  const get=()=>validateReview({targetArtifactHash:target.artifactHash,kind:kind.field.value,evidenceRef:ref.value,text:text.field.value},refs);
  formPreview(review,get,async p=>{const v=await cooperation.review(lessonId,envelope(context,'review',p.value,p.requestId));guard();
   receipt(v.groupId===context.groupId&&v.review&&Object.entries(p.value).every(([k,value])=>v.review[k]===value));
   receipts.review=v;drafts.delete(reviewKey);renderGallery();say('小組回饋已送出。');},'送出回饋');
 }
 async function refreshBoard(){
  guard();if(busy||!contextOpen())return;busy=true;try{
   // Refresh context explicitly with the board so teacher phase/pair changes cannot leave a stale form enabled.
   const c=await cooperation.context(lessonId);guard();const key=draftScope({...identity,lessonId},c);
   if(key!==scope){clearCooperation();context=c;scope=key;renderGroup();renderGallery();say('任務已更新，請重新確認後再更新成果。');return;}
   context=c;if(!contextOpen())return;const b=await cooperation.board(lessonId);guard();
   if(b.assignmentVersion!==context.assignmentVersion)throw Object.assign(Error('assignment_changed'),{code:'assignment_changed'});
   board=b;boardStale=false;renderGroup();renderGallery();say('已更新成果；請先查來源。');
  }catch(e){await coopError(e);}finally{busy=false;updateSummary();}
 }
 function dispose(){if(!alive)return;alive=false;revision++;handle?.dispose();drafts.clear();personalDrafts.clear();results.clear();seen.clear();context=board=question=next=noteReceipt=null;host.replaceChildren();}
 updateSummary();
 return Object.freeze({refreshContext,refreshBoard,dispose,identityChanged:dispose,updateSummary,
  state:()=>({round,finished,results:Object.fromEntries(results),context:context?structuredClone(context):null})});
}
