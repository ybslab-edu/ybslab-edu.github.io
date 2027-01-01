import {examplePreview} from "../shared/activities/u2-06/preview.mjs?v=93ad013b9d86a8902d7b7786501b645ceeec89fd0da46c7fc5e7c50d74d0af9c";
// Shared teaching adapter; release activation is controlled by the build flag.
import {CONFIG,ROUNDS} from "../shared/activities/u2-06/presentation.mjs?v=93ad013b9d86a8902d7b7786501b645ceeec89fd0da46c7fc5e7c50d74d0af9c";
import {MODE,validateProjection} from "../shared/activities/u2-06/submission.mjs?v=93ad013b9d86a8902d7b7786501b645ceeec89fd0da46c7fc5e7c50d74d0af9c";
import {teachingHTML,learningHeaderHTML} from "../shared/activity-shell.mjs?v=93ad013b9d86a8902d7b7786501b645ceeec89fd0da46c7fc5e7c50d74d0af9c";
import {shellCreateHints,shellCreateRoundFlow,shellCreateJudging} from "../shared/activity-flow.mjs?v=93ad013b9d86a8902d7b7786501b645ceeec89fd0da46c7fc5e7c50d74d0af9c";
const copy=x=>JSON.parse(JSON.stringify(x));
const clientProfile=client=>client.state?client.state().profile:client.session();
function projection(q,round){
 const d=q?.data;
 if(d?.mode!==MODE||d.schema!==1||d.instance?.round!==round||!/^[\w-]{22}$/.test(d.datasetToken||""))throw Error("u206_projection_required");
 validateProjection(d);return copy(d.instance);
}
export function createWorkerAdapter(client,{confirmCompletion=async()=>{}}={}){
 let current=null,next=null,generation=0,attempt=null,startAttempt=null,lastView=null;
 const profile=()=>clientProfile(client);
 const uid=profile()?.uid;
 const active=g=>{if(g!==generation||!uid||profile()?.uid!==uid)throw Error("u206_identity_changed");};
 // The client retries a failed send in the background. Retain its receipt for
 // the original submit, even when completion has already removed the draft.
 const unsubscribe=client.subscribe?.(state=>{
  const value=state.view;lastView=value;
  if(profile()?.uid!==uid||state.pending||value?.activity!==8)return;
  if(attempt&&attempt.g===generation&&value!==attempt.before&&value.round===attempt.round&&typeof value.correct==="boolean"){
   attempt.receipt=copy(value);
  }
  if(startAttempt&&startAttempt.g===generation&&value!==startAttempt.before&&value.round===startAttempt.round&&(value.completed===true||value.question)){
   startAttempt.receipt=copy(value);
  }
 });
 return {
  async start(round,options){
   const restored=!options?.restart&&startAttempt?.g===generation&&startAttempt.round===round&&startAttempt.receipt?startAttempt.receipt:null;
   const g=++generation;next=null;attempt=null;
   startAttempt={g,round,before:lastView,receipt:restored};
   const v=restored||await client.start(8,round,options);
   active(g);
   if(v.completed===true){
    if(v.correct===false)throw Error("u206_completion_unconfirmed");
    startAttempt={g,round,before:lastView,receipt:copy(v)};
    await confirmCompletion(round,v);active(g);
    startAttempt=null;current=null;
    return {completed:true,receipt:copy(v)};
   }
   startAttempt=null;
   projection(v.question,round);if(![0,1].includes(v.question.slot))throw Error("u206_slot_required");current=v;return copy(v.question.data.instance);
  },
  slot:()=>current?.question.slot,
  instance(round){if(next){current=next;next=null;}return projection(current?.question,round);},
  async previewChart(snapshot){const g=generation,v=current;active(g);const result=await client.previewChart(8,v.question.data.instance.round,snapshot);active(g);if(current!==v)throw Error("u206_stale_preview");return result.code;},
  token:()=>current?.question.data.datasetToken,
  async check(round,handle){
   const g=generation,slot=current?.question.slot;
   active(g);attempt??={g,round,before:lastView,receipt:null};
   const v=attempt.receipt||(client.state?.().pending?await client.resume(8,round):await client.answer(8,round,handle.submission(current.question.data.datasetToken)));active(g);
   if(v.correct!==true){if(v.correct!==false||typeof v.feedback!=="string"||v.feedback.length>256)throw Error("u206_feedback_required");attempt=null;return v.feedback;}
   if(slot===0){projection(v.question,round);if(v.question.slot!==1||v.question.data.datasetToken===current.question.data.datasetToken)throw Error("u206_second_group_required");next=v;}
   else if(slot!==1||v.completed!==true)throw Error("u206_completion_unconfirmed");
   else {attempt.receipt=copy(v);await confirmCompletion(round,v);active(g);}
   attempt=null;
   return true;
  },
  async demonstration(round){
   const g=generation,example=current?.hintExample;active(g);
   if(!example||!Object.hasOwn(example,"answer"))throw Error("u206_demonstration_required");
   const instance=projection(example.question,round);
   if(example.question.data.datasetToken===current.question.data.datasetToken||JSON.stringify(instance.rows.map(r=>r.cells))===JSON.stringify(current.question.data.instance.rows.map(r=>r.cells)))throw Error("u206_demonstration_not_isolated");
   return {instance,answer:copy(example.answer),datasetToken:example.question.data.datasetToken,previewChart:examplePreview(example.answer)};
  },
  dispose(){generation++;current=null;next=null;attempt=null;startAttempt=null;unsubscribe?.();}
 };
}

// Called only after the existing identity gate. It never performs login or local grading.
export async function mountWorkerActivity({host,client,onError=()=>{},confirmCompletion,completed=[],initialRound=0,restart=false,onRound=()=>{},rounds=ROUNDS,prepareTeaching=()=>{}}){
 const sessionProfile=()=>clientProfile(client);
 const profile=sessionProfile();if(!profile?.uid||profile.owner)throw Error("u206_student_identity_required");
 const adapter=createWorkerAdapter(client,{confirmCompletion}),cfg={...CONFIG,rounds:rounds.map(r=>({...r}))};
 const $=id=>host.querySelector("#"+id),esc=v=>String(v).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]));
 host.classList.add("wrap");host.innerHTML="<header class=\"top\" id=\"activity-header\">"+learningHeaderHTML(cfg,esc)+"</header>"+teachingHTML;
 prepareTeaching(host);
 let alive=true,loading=0;
 const s={cfg,R:cfg.rounds,$,esc,ri:initialRound,ident:profile,teacher:false,done:new Set(completed),streak:0,previousKey:null,identityGeneration:0,adapter,
  isIdentityCurrent:()=>alive&&sessionProfile()?.uid===profile.uid,
  prog:{mask:0,tries:[0,0,0,0]},saveProg(){},upload(){},
  onError(error){onError(error);const hint=$("send-hint");if(hint&&s.handle)hint.textContent="尚未確認送出結果，請保持此頁並重試。";}
 };
 cfg.rounds.forEach((r,round)=>{const view=r.view;r.gen=()=>adapter.instance(round);r.check=()=>adapter.check(round,s.handle);
  r.view=(i,el,api)=>{const handle=view(i,el,{...api,datasetToken:api.demonstration?api.datasetToken:adapter.token(),previewChart:api.demonstration?api.previewChart:snapshot=>adapter.previewChart(snapshot)}),saved=api.demonstration?undefined:client.loadInput?.(8,round);if(saved!==undefined)handle.restoreDraft(saved);return handle;};
 });
 Object.assign(s,shellCreateHints(s),shellCreateRoundFlow(s),shellCreateJudging(s));
 const changed=s.changed;
 s.changed=()=>{changed();if(!s.busy&&s.handle&&s.isIdentityCurrent()&&!client.state?.().pending)client.saveInput?.(8,s.ri,s.handle.draft());};
 const load=s.load;
 function showCompleted(round){
  const r=cfg.rounds[round],next=cfg.rounds.findIndex((_,i)=>i>round),v=$("verdict");
  s.ri=round;s.streak=2;s.done.add(round);s.resetHints?.();
  $("stage").replaceChildren();
  const got=cfg.rounds.filter((_,i)=>s.done.has(i)).length;
  const end=got===cfg.rounds.length?"<p><strong>"+esc(cfg.finale||"全部完成！")+"</strong></p>"
   :"<p>這一關完成了！這個活動目前完成 "+got+"／"+cfg.rounds.length+" 關，還沒過的："+cfg.rounds.filter((_,i)=>!s.done.has(i)).map(x=>esc(x.name)).join("、")+"。</p>";
  v.className="verdict ok";
  v.innerHTML="<h3>過關！</h3>"+(r.learn?"<p>"+esc(r.learn)+"</p>":"")+"<div class=\"btns\">"+(next>=0?"<button class=\"btn primary\" id=\"b-next\">下一關</button>":end)+"</div>";
  v.hidden=false;
  s.answerState="passed";
  s.renderStreak();s.renderRounds();s.changed();
  $("send-hint").textContent="";$("answer-status").textContent="過關";
  if($("b-next"))$("b-next").onclick=()=>s.load(next);
 }
 s.load=async (round,{restart=false}={})=>{
  if(!cfg.rounds[round]||!alive||!s.isIdentityCurrent())return;
  // 待送答案時不可切他關或重開目前關卡；僅重整後尚無題面時允許續傳同關。
  if(client.state?.().pendingOp==="answer"){
   if(round!==s.ri||restart||s.handle||s.busy)return;
  }else if(round===s.ri&&!restart&&(s.busy||s.handle&&s.answerState!=="passed")){
   return;
  }
  // 先切換目前關卡，斷線時重試與重新讀取才能沿用目標關及原 start。
  if(s.ri!==round){s.previousKey=null;s.resetHints?.();}
  s.ri=round;s.answerState=null;s.streak=0;
  const r=cfg.rounds[round];
  $("says").innerHTML=typeof r.instruction==="function"?r.instruction(null):(r.instruction||esc(r.name));
  $("verdict").hidden=true;$("answer-status").textContent="";$("send-hint").textContent="";
  s.renderRounds();s.renderStreak();
  onRound(round);
  const rev=++loading;s.identityGeneration++;s.busy=true;s.handle=null;s.closeDemo();s.changed();
  try{
   const started=await adapter.start(round,{restart});
   if(!alive||rev!==loading||!s.isIdentityCurrent())return;
   s.busy=false;
   if(started?.completed){showCompleted(round);return;}
   load(round);s.streak=adapter.slot();s.renderStreak();
  }catch(error){if(alive&&rev===loading){s.busy=false;missing();s.onError(error);}}
 };
 // 題目沒載入時在動手做區給重新讀取鈕，與「答案上傳中」狀態訊息分開。
 function missing(){
  const stage=$("stage");if(!stage||s.handle)return;
  const note=document.createElement("p"),again=document.createElement("button");
  note.id="question-missing";note.textContent="題目沒有載入成功，請按「重新讀取題目」。";
  again.id="b-reload-question";again.type="button";again.className="btn";again.textContent="重新讀取題目";
  // 待送中走 client.retry() 立即重送同一請求；成功後題面由頁面的狀態通知或這裡補載。
  again.onclick=async()=>{
   if(s.busy||s.answerState==="passed")return;
   if(!client.state?.().pending)return s.load(s.ri,{restart:false});
   try{await client.retry();if(!alive||s.handle||s.busy||s.answerState==="passed")return;
    if(client.state().pending)throw Object.assign(Error('retry-later'),{code:'retry-later'});
    await s.load(s.ri,{restart:false});
   }catch(error){if(alive)s.onError(error);}
  };
  stage.replaceChildren(note,again);
 }
 s.renderRounds();await s.load(initialRound,{restart});
 return {load:s.load,retry:()=>s.busy||s.answerState==="passed"?Promise.resolve():s.handle?s.submit():s.load(s.ri,{restart:false}),get handle(){return s.handle;},get busy(){return !!s.busy;},get passed(){return s.answerState==="passed";},get inst(){return s.inst;},setCompleted(rounds){s.done=new Set(rounds);s.renderRounds();},dispose(){alive=false;loading++;s.identityGeneration++;adapter.dispose();host.replaceChildren();}};
}
