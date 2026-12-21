import {examplePreview} from "../shared/activities/u2-06/preview.mjs?v=0dcbb62641008000eeb3cc1fa22772603e1fc65db7c7847de170bc9e9eb1b95a";
// Shared teaching adapter; release activation is controlled by the build flag.
import {CONFIG,ROUNDS} from "../shared/activities/u2-06/presentation.mjs?v=0dcbb62641008000eeb3cc1fa22772603e1fc65db7c7847de170bc9e9eb1b95a";
import {MODE,validateProjection} from "../shared/activities/u2-06/submission.mjs?v=0dcbb62641008000eeb3cc1fa22772603e1fc65db7c7847de170bc9e9eb1b95a";
import {teachingHTML,learningHeaderHTML} from "../shared/activity-shell.mjs?v=0dcbb62641008000eeb3cc1fa22772603e1fc65db7c7847de170bc9e9eb1b95a";
import {shellCreateHints,shellCreateRoundFlow,shellCreateJudging} from "../shared/activity-flow.mjs?v=0dcbb62641008000eeb3cc1fa22772603e1fc65db7c7847de170bc9e9eb1b95a";
const copy=x=>JSON.parse(JSON.stringify(x));
const clientProfile=client=>client.state?client.state().profile:client.session();
function projection(q,round){
 const d=q?.data;
 if(d?.mode!==MODE||d.schema!==1||d.instance?.round!==round||!/^[\w-]{22}$/.test(d.datasetToken||""))throw Error("u206_projection_required");
 validateProjection(d);return copy(d.instance);
}
export function createWorkerAdapter(client,{confirmCompletion=async()=>{}}={}){
 let current=null,next=null,generation=0,attempt=null,lastView=null;
 const profile=()=>clientProfile(client);
 const uid=profile()?.uid;
 const active=g=>{if(g!==generation||!uid||profile()?.uid!==uid)throw Error("u206_identity_changed");};
 // The client retries a failed send in the background. Retain its receipt for
 // the original submit, even when completion has already removed the draft.
 const unsubscribe=client.subscribe?.(state=>{
  const value=state.view;lastView=value;
  if(!attempt||attempt.g!==generation||profile()?.uid!==uid||state.pending||value===attempt.before||value?.activity!==8||value.round!==attempt.round||typeof value.correct!=="boolean")return;
  attempt.receipt=copy(value);
 });
 return {
  async start(round,options){const g=++generation;next=null;attempt=null;const v=await client.start(8,round,options);active(g);projection(v.question,round);if(![0,1].includes(v.question.slot))throw Error("u206_slot_required");current=v;return copy(v.question.data.instance);},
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
  dispose(){generation++;current=null;next=null;attempt=null;unsubscribe?.();}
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
 s.load=async (round,{restart=true}={})=>{
  if(!cfg.rounds[round]||!alive||!s.isIdentityCurrent())return;
  onRound(round);
  const rev=++loading;s.identityGeneration++;s.busy=true;s.handle=null;s.closeDemo();s.changed();
  try{await adapter.start(round,{restart});if(!alive||rev!==loading||!s.isIdentityCurrent())return;s.busy=false;load(round);s.streak=adapter.slot();s.renderStreak();}
  catch(error){if(alive&&rev===loading){s.busy=false;missing();s.onError(error);}}
 };
 // 題目沒載入時在動手做區給重新讀取鈕，與「答案上傳中」狀態訊息分開。
 function missing(){
  const stage=$("stage");if(!stage||s.handle)return;
  const note=document.createElement("p"),again=document.createElement("button");
  note.id="question-missing";note.textContent="題目沒有載入成功，請按「重新讀取題目」。";
  again.id="b-reload-question";again.type="button";again.className="btn";again.textContent="重新讀取題目";
  // 待送中走 client.retry() 立即重送同一請求；成功後題面由頁面的狀態通知或這裡補載。
  again.onclick=async()=>{
   if(s.busy)return;
   if(!client.state?.().pending)return s.load(s.ri,{restart:false});
   try{await client.retry();if(!alive||s.handle||s.busy)return;
    if(client.state().pending)throw Object.assign(Error('retry-later'),{code:'retry-later'});
    await s.load(s.ri,{restart:false});
   }catch(error){if(alive)s.onError(error);}
  };
  stage.replaceChildren(note,again);
 }
 s.renderRounds();await s.load(initialRound,{restart});
 return {load:s.load,retry:()=>s.handle?s.submit():s.load(s.ri,{restart:false}),get handle(){return s.handle;},get busy(){return !!s.busy;},get inst(){return s.inst;},setCompleted(rounds){s.done=new Set(rounds);s.renderRounds();},dispose(){alive=false;loading++;s.identityGeneration++;adapter.dispose();host.replaceChildren();}};
}
