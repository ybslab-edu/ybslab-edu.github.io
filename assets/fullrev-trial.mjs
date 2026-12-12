const fail=code=>Object.assign(Error(code),{code});
const copy=value=>JSON.parse(JSON.stringify(value));

// No Firebase, browser storage, account, progress or background retry dependency.
export function createTrialClient({workerOrigin,course='115-g9',fetcher=globalThis.fetch,timeoutMs=20000}){
  let current=null,generation=0,controller=null;
  const cancel=()=>{generation++;controller?.abort();controller=null;current=null;};
  async function request(path,body,g){
    const abort=new AbortController();controller=abort;
    const timeout=setTimeout(()=>abort.abort(),timeoutMs);
    try{
      const response=await fetcher(workerOrigin+'/trial/'+path,{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
        headers:{'Content-Type':'application/json'},signal:abort.signal,body:JSON.stringify(body)});
      const value=await response.json();
      if(g!==generation)throw fail('trial-stale');
      if(!response.ok)throw fail(response.status===429?'trial-rate-limited':response.status===422?'trial-unsupported':value?.error==='ticket_expired'?'trial-expired':'trial-unavailable');
      if(response.headers.get('cache-control')!=='no-store')throw fail('trial-unavailable');
      return value;
    }catch(error){if(g!==generation)throw fail('trial-stale');throw error.code?error:fail('trial-unavailable');}
    finally{clearTimeout(timeout);if(controller===abort)controller=null;}
  }
  async function question(activity,round){
    cancel();const g=generation,scope={course,activity,round};
    const value=await request('question',scope,g);
    if(!value?.question?.data||typeof value.ticket!=='string'||!value.ticket.startsWith('ybs-trial-v1.')||!Number.isFinite(Date.parse(value.expiresAt)))throw fail('trial-unavailable');
    current={...scope,ticket:value.ticket};return copy(value.question);
  }
  async function answer(value){
    if(!current)throw fail('trial-expired');
    const response=await request('answer',{...current,answer:value},generation);
    if(Object.keys(response).length!==1||typeof response.correct!=='boolean')throw fail('trial-unavailable');
    return response.correct;
  }
  async function preview(snapshot){
    if(!current)throw fail('trial-expired');
    const response=await request('preview',{...current,snapshot},generation);
    if(typeof response.code!=='string')throw fail('trial-unavailable');return response.code;
  }
  return Object.freeze({question,answer,preview,cancel});
}

const node=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=text;return el;};
const messages={'trial-rate-limited':'操作太密集，請稍候一分鐘再試。','trial-unsupported':'此活動不支援體驗模式',
  'trial-expired':'題目已過期，請按「下一組」重新取題。'};

export async function mountTrial({cfg,workerOrigin,fetcher=globalThis.fetch}){
  const client=createTrialClient({workerOrigin,course:cfg.course,fetcher});
  const root=node('main');root.className='wrap fullrev-activity';root.id='trial';
  const header=node('header');header.className='top';
  const back=node('a','返回登入');back.href=location.pathname;back.className='header-back';
  const notice=node('p','體驗模式不會留下紀錄');notice.id='trial-notice';
  const nav=node('nav');nav.className='rounds';nav.setAttribute('aria-label','體驗關卡');
  header.append(back,node('h1',cfg.title),notice);
  if(cfg.week===9)header.append(node('p','體驗模式不含分組任務'));
  header.append(nav);
  const section=node('section');section.className='sec';
  const heading=node('h2'),stage=node('div'),feedback=node('p'),actions=node('div');
  stage.id='trial-stage';feedback.id='trial-feedback';feedback.setAttribute('role','status');actions.className='btns';
  const button=(text,run)=>{const b=node('button',text);b.type='button';b.className='btn';b.onclick=run;return b;};
  const send=button('送出',submit),next=button('下一組',()=>load(round));send.id='trial-send';send.classList.add('primary');next.id='trial-next';
  const footer=node('footer');footer.className='foot';
  const rights=node('a','保留所有權利，未經同意請勿轉載或改作');rights.href='/about/#h-rights';
  footer.append(node('span','© 2026 YBS Lab　'),rights);
  actions.append(send,next);section.append(heading,stage,actions,feedback);root.append(header,section,footer);
  document.body.replaceChildren(root);
  let round=0,handle=null,busy=false,matched=false,revision=0,alive=true;
  const controller=new AbortController();
  function controls(){send.disabled=busy||matched||!handle||!!handle.ready&&!handle.ready();next.disabled=busy;nav.querySelectorAll('button').forEach(b=>{b.disabled=busy;b.setAttribute('aria-pressed',String(Number(b.dataset.round)===round));});}
  function problem(error){if(error.code!=='trial-stale')feedback.textContent=messages[error.code]||'暫時無法連線，請重試或按「下一組」。';}
  async function render(question,g){
    if(cfg.week===8&&question.data.mode==='u206-parity-v4'){
      const [{ROUNDS},{validateProjection}]=await Promise.all([import('../shared/activities/u2-06/presentation.mjs?v=a05fb8701a632a11d0b313fd5c8aa2b2c66fe7e44bb7419ebfac8669843bb2b7'),import('../shared/activities/u2-06/submission.mjs?v=a05fb8701a632a11d0b313fd5c8aa2b2c66fe7e44bb7419ebfac8669843bb2b7')]);
      if(!alive||g!==revision)return;
      const instance=validateProjection(question.data).instance;
      handle=ROUNDS[round].view(instance,stage,{changed:controls,datasetToken:question.data.datasetToken,previewChart:snapshot=>client.preview(snapshot)});
      handle.get=()=>handle.submission(question.data.datasetToken);
    }else{
      // Trial projections omit the formal session title. Supply public round copy
      // before rendering, so native questions do not create an empty heading.
      const current=cfg.rounds[round];
      const presented={...question,title:question.title||current.name,
        instruction:question.instruction==='請依題面作答。'&&current.goal?current.goal:question.instruction};
      handle=cfg.renderQuestion(presented,stage,{changed:controls,shell:false,demonstration:false});
    }
  }
  async function load(i){
    const g=++revision;round=i;busy=true;matched=false;handle?.dispose?.();handle=null;stage.replaceChildren();feedback.textContent='題目載入中…';heading.textContent=`第 ${round+1} 關　${cfg.rounds[round].name}`;controls();
    try{const question=await client.question(cfg.week,round);if(!alive||g!==revision)return;stage.dataset.round=String(round);await render(question,g);if(!alive||g!==revision)return;feedback.textContent='';}
    catch(error){if(alive&&g===revision)problem(error);}
    finally{if(alive&&g===revision){busy=false;controls();}}
  }
  async function submit(){
    if(send.disabled||!handle)return;
    const g=revision;busy=true;feedback.textContent='';controls();
    try{matched=await client.answer(handle.get());if(!alive||g!==revision)return;feedback.textContent=matched?'✓ 答對':'還不對，請修改後再送出。';}
    catch(error){if(alive&&g===revision)problem(error);}
    finally{if(alive&&g===revision){busy=false;controls();}}
  }
  cfg.rounds.forEach((r,i)=>{const b=button(`第 ${i+1} 關`,()=>load(i));b.dataset.round=String(i);b.title=r.name;nav.append(b);});
  function suspend(){alive=false;revision++;client.cancel();handle?.dispose?.();handle=null;}
  function dispose(){suspend();controller.abort();}
  window.addEventListener('pagehide',event=>{if(event.persisted)suspend();else dispose();},{signal:controller.signal});
  window.addEventListener('pageshow',event=>{if(event.persisted&&!alive){alive=true;void load(round);}},{signal:controller.signal});
  await load(0);
  return {dispose};
}

export async function enterTrial({client,cfg}){
  client.suspendForTrial();
  return mountTrial({cfg,workerOrigin:client.workerOrigin});
}
