// 活動 10：只繪製 Worker 題面及學生配置；不含題庫、正解或判分。
const el=(tag,text,className)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;};
const button=(text,run,className='u401-button')=>{const b=el('button',text,className);b.type='button';b.onclick=run;return b;};
const NS='http://www.w3.org/2000/svg';
const shape=(tag,attrs={},text)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text!==undefined)n.textContent=text;return n;};
export const U401_MARKS=Object.freeze(['通路找到','概念確認','媒介完成','設備就緒']);
const FEEDBACK=[
 ['ROUTE',0,null,'通路','你沿實線核對起終點、叉號與相鄰連線，經過的站不要重複。'],
 ['CONCEPT',1,null,'主要概念','你看句子主要強調設備連起來、全球依共同規則互連，還是用瀏覽器看網頁，別只看到「全球」就選。'],
 ['MEDIUM_LAYER',2,null,'媒介與設備業者層次','你要選讓訊息通過的材料、光波或電波；設備和提供服務的業者是另一類。'],
 ['MEDIUM_MATERIAL',2,null,'材料用途','你再核對玻璃、成對銅線、包絕緣層的中心銅線，或近距遙控的用途線索。'],
 ['MEDIUM_WIRELESS',2,1,'無線分列','外部說法（或 AI）與影片分法不同時，你依影片 02 分列名稱，再核對直線或不限方向的用途圖。'],
 ['DEVICE_FLOW',3,0,'流程分工','你沿業者到電腦的箭頭，按影片三台設備的分工核對；一盒整合的外部建議未必符合本題。'],
 ['DEVICE_REPLACEMENT',3,1,'換掉設備','你比較換掉前後還保留哪些工作，再找出少了哪些工作。'],
 ['DEVICE_EXPANSION',3,1,'保留設備與擴充','你保留原分享器，核對新增設備要解決的接孔需求。']
];
export function u401Feedback(value,round,slot){
 const codes=new Set(typeof value==='string'?value.split('|'):[]);
 const rows=FEEDBACK.filter(([code,r,s])=>codes.has(code)&&r===round&&(s===null||s===slot));
 if(!rows.length)return '你再核對這一組的題目條件與影片。';
 return (rows.length>1?rows.map(r=>r[3]).join('、')+'還要核對；':'')+rows[0][4];
}
// 靜態向量圖只表示材料／用途；列圖不標媒介名稱，卡庫採不同視角。
const FIGURES={
 'glass-section':['透明纖維束中有光沿管內前進','<path d="M25 38H170Q188 60 170 82H25Q7 60 25 38Z" fill="var(--u401-glass)"/><ellipse cx="25" cy="60" rx="14" ry="22"/><path d="M40 48H160M40 60H160M40 72H160"/><path class="u401-ray" d="m65 50 18 10-18 10m45-20 18 10-18 10"/>'],
 'paired-copper':['兩條一組的銅線，互相纏繞，旁邊還有另一組','<path class="u401-copper" d="M15 35C45 0 65 80 95 35S145 0 180 35M15 35C45 70 65-10 95 35S145 70 180 35M15 85C45 50 65 130 95 85S145 50 180 85M15 85C45 120 65 40 95 85S145 120 180 85"/>'],
 'tv-remote':['遙控器朝電視發送訊號，距離約一公尺（影片示例）','<rect x="15" y="70" width="28" height="40" rx="4"/><circle cx="29" cy="81" r="3"/><rect x="125" y="18" width="60" height="48" rx="3"/><path d="M140 78H170M155 66V78M48 73 120 44m-15-2 15 2-5 13"/><text x="54" y="100">約一公尺</text>'],
 'insulated-core':['剖面：中心銅線，外面包著絕緣層和保護外皮','<ellipse cx="75" cy="60" rx="48" ry="46"/><ellipse cx="75" cy="60" rx="32" ry="31" fill="var(--u401-glass)"/><ellipse cx="75" cy="60" rx="12" ry="12" class="u401-copper-fill"/><path d="M123 14H178M123 106H178M87 60H178"/><circle cx="178" cy="60" r="6" class="u401-copper-fill"/>'],
 'news-relay':['新聞轉播車和高塔間以直線傳送訊號','<path d="M15 98H80V68H15ZM35 68 60 45M42 40Q65 20 76 46M140 100l20-80 20 80m-30-35h20m-25 20h30"/><circle cx="30" cy="103" r="7"/><circle cx="67" cy="103" r="7"/><path class="u401-ray" d="M78 40H145m-12-7 12 7-12 7"/>'],
 'gps-link':['導航衛星與地面導航裝置間沿直線傳送訊號','<path d="m20 20 20 10-10 20-20-10Zm25 25 18 10-10 20-18-10Zm-13-8 13 8M125 75h40v35h-40Z"/><path class="u401-ray" d="m64 45 50 30m-14-1 14 1-6-13"/><path d="m140 101 6-15 8 15-8-5Z"/>'],
 'bluetooth-link':['耳機與手機以多方向電波連線，不需朝同一方向','<path d="M12 72V48a25 25 0 0 1 50 0v24M12 58h10v25H12ZM52 58h10v25H52Z"/><rect x="145" y="20" width="35" height="78" rx="5"/><path class="u401-ray" d="M82 40q-15 20 0 40m15-50q-22 30 0 60m15-70q-28 40 0 80"/>'],
 'wifi-link':['手機和筆電不用插線，無線訊號向多個方向連接','<rect x="12" y="68" width="60" height="33"/><path d="M7 107H78M145 100V65h30v35Z"/><circle cx="102" cy="70" r="4"/><path class="u401-ray" d="M85 57q17-16 34 0M75 44q27-25 54 0M63 30q39-34 78 0"/>']
};
const ICONS={
 computer:'<rect x="40" y="20" width="120" height="70" rx="5"/><path d="M100 90v15M70 108h60"/>',
 fiber:'<path d="m25 30 150 60M25 50l150 40M25 70l150 40"/><path class="u401-ray" d="m80 50 20 5-10-18"/>',
 twisted:'<path class="u401-copper" d="M30 20c100 10-30 70 100 80M55 15c100 10-30 70 100 80"/>',
 infrared:'<rect x="70" y="15" width="45" height="90" rx="8"/><circle cx="92" cy="35" r="6"/><path d="M80 55h25M80 70h25M80 85h25"/>',
 coax:'<path d="M30 85 120 30l30 40-90 35Z"/><ellipse cx="135" cy="50" rx="22" ry="27"/><circle cx="135" cy="50" r="7" class="u401-copper-fill"/>',
 microwave:'<path d="M30 100 65 30l35 70M48 70h35M65 28q25-30 50 0M90 15q25-22 50 0"/>',
 radio:'<circle cx="100" cy="60" r="9"/><path d="M75 35q-25 25 0 50M125 35q25 25 0 50M55 15q-40 45 0 90M145 15q40 45 0 90"/>',
 modem:'<rect x="30" y="35" width="140" height="60" rx="6"/><path d="M45 55h40M45 73h40M125 55h25M125 73h25"/>',
 router:'<rect x="25" y="55" width="150" height="45" rx="5"/><path d="M45 55V12M155 55V12M75 78h10M100 78h10M125 78h10"/>',
 switch:'<rect x="20" y="40" width="160" height="60" rx="5"/><path d="M35 60h20v20H35Zm30 0h20v20H65Zm30 0h20v20H95Zm30 0h20v20h-20Zm30 0h12v20h-12Z"/>',
 combo:'<rect x="50" y="20" width="100" height="85" rx="8"/><path d="M65 40h70M65 60h70M65 80h70M150 40V8"/>',
 convert:'<path d="M15 60q12-45 24 0t24 0M75 60h45m-12-10 12 10-12 10M130 80V40h25v40h25V40"/>',
 route:'<path d="M20 60h70m0 0 65-40m-65 40 65 40m-65-40h80m-15-10 15 10-15 10M143 17l12 3-4 12M143 103l12-3-4-12"/>',
 ports:'<path d="M25 25h45v35H25Zm60 0h45v35H85Zm60 0h30v35h-30ZM85 90h50m-25-25v50"/>',
 provider:'<path d="M30 105V30h65v75m10 0V15h60v90M45 45h10m10 0h10M45 65h10m10 0h10M120 35h10m15 0h10M120 55h10m15 0h10M120 75h10m15 0h10"/>'
};
function graphic(id,{clue=false,angle=false}={}){
 const data=clue?FIGURES[id]:null;
 const svg=shape('svg',{viewBox:'0 0 200 120',class:'u401-graphic',...(clue?{role:'img','aria-label':data?.[0]||'材料與用途示意'}:{'aria-hidden':'true'})});
 const group=shape('g',{class:'u401-strokes',...(angle?{transform:'translate(8 2) rotate(4 100 60)'}:{})});
 // 僅插入上方白名單常數，不把 Worker 文字當 HTML。
 group.innerHTML=data?.[1]||ICONS[id]||ICONS.computer;svg.append(group);return svg;
}
function note(host,text){host.append(el('p',text,'u401-note'));}
function route(host,d,changed){
 let path=[d.from],frozen=false;
 const map=el('div',undefined,'u401-map'),svg=shape('svg',{viewBox:'-25 0 650 250',role:'group','aria-label':'六站連線示意圖；叉號代表斷線'});map.append(svg);host.append(map);
 const points=new Map(d.nodes.map(([id,r,x,y],i)=>[id,[x+(d.layoutId==='map-offset'?(i%2?10:-8):0),y,r]]));
 d.regions.forEach(([id,label],i)=>{svg.append(shape('rect',{x:i*200+6,y:3,width:188,height:240,rx:12,class:'u401-region'}),shape('text',{x:i*200+100,y:25,'text-anchor':'middle',class:'u401-region-label'},label));});
 const lines=[];
 for(const [id,a,b] of d.edges){const [x1,y1]=points.get(a),[x2,y2]=points.get(b),cut=d.cut.includes(id),line=shape('line',{x1,y1,x2,y2,class:'u401-edge'+(cut?' is-cut':'')});lines.push([line,a,b]);svg.append(line);if(cut)svg.append(shape('text',{x:(x1+x2)/2,y:(y1+y2)/2+8,class:'u401-cut','text-anchor':'middle'},'×'));}
 // 跳到沒有連線的站也保留選擇軌跡，讓錯答可在圖上核對。
 const gaps=shape('g',{'aria-hidden':'true'});svg.append(gaps);
 const nodes=[];
 for(const [id,r] of d.nodes){const [x,y]=points.get(id),g=shape('g',{transform:`translate(${x} ${y})`,role:'button',tabindex:0,'data-u401-node':id});
  const vertical=y<120?'上方':'下方',region=d.regions.find(([key])=>key===r)[1];g.setAttribute('aria-label',`${region}${vertical}電腦${id===d.from?'（起點）':id===d.to?'（終點）':''}`);
  g.append(shape('circle',{r:23,class:'u401-node-disc'}),shape('rect',{x:-13,y:-11,width:26,height:18,rx:2,class:'u401-node-screen'}),shape('path',{d:'M-8 13H8M0 7V13',class:'u401-node-screen'}));
  const order=shape('g',{class:'u401-node-order','aria-hidden':'true'}),number=shape('text',{x:19,y:-14,'text-anchor':'middle'});order.append(shape('circle',{cx:19,cy:-20,r:10}),number);g.append(order);
  if(id===d.from||id===d.to)g.append(shape('text',{x:x<300?-31:31,y:6,'text-anchor':x<300?'end':'start',class:'u401-end-label'},id===d.from?'起點':'終點'));
  const choose=()=>{if(frozen)return;const i=path.indexOf(id);if(i>=0)path=path.slice(0,i+1);else path.push(id);draw();changed();};g.onclick=choose;g.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();choose();}};nodes.push([g,id,order,number]);svg.append(g);
 }
 const bar=el('div',undefined,'u401-route-bar'),status=el('p'),back=button('退一步',()=>{if(path.length>1){path.pop();draw();changed();}});status.setAttribute('aria-live','polite');bar.append(back,status);host.append(bar);
 function draw(){
  lines.forEach(([line,a,b])=>line.classList.toggle('is-chosen',path.some((v,i)=>i>0&&(v===a&&path[i-1]===b||v===b&&path[i-1]===a))));
  gaps.replaceChildren();
  path.slice(1).forEach((id,i)=>{const previous=path[i];if(lines.some(([,a,b])=>a===previous&&b===id||b===previous&&a===id))return;const [x1,y1]=points.get(previous),[x2,y2]=points.get(id);gaps.append(shape('line',{x1,y1,x2,y2,class:'u401-edge is-chosen u401-gap'}));});
  nodes.forEach(([g,id,order,number])=>{const index=path.indexOf(id);g.classList.toggle('is-chosen',index>=0);g.setAttribute('aria-pressed',String(index>=0));order.setAttribute('display',index>=0?'inline':'none');number.textContent=index>=0?String(index+1):'';});
  back.disabled=frozen||path.length<=1;status.textContent=path.length===1?'你從起點開始，依序點站到終點。':`你已連起 ${path.length} 站${path.at(-1)===d.to?'，可以送出檢查。':'，繼續點到終點。'}`;
 }
 draw();
 return {get:()=>({path:[...path]}),ready:()=>path.length>1&&path.at(-1)===d.to,readyReason:()=> '你先依序點站，讓路徑到達終點。',fields:()=>[{target:map,reason:path.at(-1)===d.to?'':'你先點到終點。'}],draft:()=>({path:[...path]}),restoreDraft(v){if(!v||!Array.isArray(v.path)||v.path[0]!==d.from||v.path.length>d.nodes.length||new Set(v.path).size!==v.path.length||v.path.some(id=>!points.has(id)))return false;path=[...v.path];draw();return true;},freeze(){frozen=true;nodes.forEach(([g])=>{g.setAttribute('tabindex',-1);g.setAttribute('aria-disabled','true');});draw();},routeSummary(){const copy=svg.cloneNode(true);copy.querySelectorAll('[role="button"]').forEach(g=>{g.removeAttribute('tabindex');g.setAttribute('role','img');});return copy;}};
}
function placements(host,d,changed){
 const concept=d.mode==='u401-concept',medium=d.mode==='u401-medium',diagnose=d.layoutId==='diagnose';
 let values=new Map(),selected=null,frozen=false;
 const work=el('div',undefined,'u401-work'+(concept?' u401-concepts':medium?' u401-media':diagnose?' u401-diagnose':' u401-flow'));
 const bank=el('section',undefined,'u401-bank'),bankTitle=el('h3',concept?'五張情境卡':'圖卡庫（可重複取用）'),selection=el('p','你先點卡片，再點要放入的框。','u401-selection');selection.setAttribute('aria-live','polite');bank.append(bankTitle,selection);
 const pool=el('div',undefined,'u401-pool');bank.append(pool);const poolButtons=[];
 for(const [id,text,icon] of d.cards){const b=button('',()=>{selected=selected===id?null:id;draw();},'u401-card');b.dataset.u401Card=id;if(icon)b.append(graphic(icon));b.append(el('span',text));pool.append(b);poolButtons.push([b,id]);}
 const board=el('section',undefined,'u401-board');
 if(!concept&&!medium){
  if(diagnose){note(board,`① 你把影片中的寬頻分享器換成只保留「${d.retainedDevice}」這項功能的設備，少了哪兩項工作？`);}
  else {const direction=el('div',undefined,'u401-direction');direction.append(graphic('provider'),el('strong','網路業者 → 第 1 台 → 第 2 台 → 第 3 台 → 電腦'),graphic('computer'));board.append(direction);note(board,'本圖訊號方向：業者→電腦。你依影片拆成三台設備，分別配上工作。');}
 }
 const slots=[];
 for(const [index,[id,text,description]] of d.slots.entries()){
  if(diagnose&&index===2){note(board,`② 另一個正常的分享器：你保留原分享器，依影片從圖卡選加接設備並配工作，讓 ${d.computers} 台電腦都有接孔。`);
   const diagram=el('div',undefined,'u401-expansion');diagram.append(graphic('combo'),el('span',`原分享器剩 ${d.freePorts} 孔 → 留一孔連接新增設備 → ${d.computers} 台電腦`),graphic('computer'));board.append(diagram);
   const portMap=el('div',undefined,'u401-port-map');portMap.setAttribute('role','img');portMap.setAttribute('aria-label',`新增設備有 ${d.addedDevicePorts} 個接孔，一孔接原分享器，其餘孔可接電腦`);portMap.append(el('span','原分享器 → '));for(let port=0;port<d.addedDevicePorts;port++)portMap.append(el('span',port===0?'■':'□','u401-port'));portMap.append(el('span',` → ${d.computers} 台電腦（方框代表接孔）`));board.append(portMap);
  }
  const row=el('div',undefined,'u401-slot-row');
  if(medium){const fig=el('figure');fig.append(graphic(text,{clue:true,angle:d.layoutId==='figure-angle'}),el('figcaption',`工單 ${index+1}`));row.append(fig);}
  const cell=el('div',undefined,'u401-cell');
  const b=button('',()=>{if(frozen)return;if(selected){if(concept)values.set(selected,id);else values.set(id,selected);selected=null;draw();changed();}else if(!concept&&values.has(id)){values.delete(id);draw();changed();}},'u401-slot');b.dataset.u401Slot=id;
  const label=medium?`工單 ${index+1} 配卡`:text;cell.append(b);const assigned=el('div',undefined,'u401-assigned');if(concept)cell.append(el('p',description,'u401-definition'),assigned);
  row.append(cell);board.append(row);slots.push({id,b,assigned,label});
 }
 work.append(bank,board);host.append(work);
 const textFor=id=>d.cards.find(c=>c[0]===id)?.[1]||'';
 function draw(){
  selection.textContent=selected?'你已選「'+textFor(selected)+'」，接著點要放入的框。':'你先點卡片，再點框；點框內已放的卡可以取回。';
  poolButtons.forEach(([b,id])=>{b.setAttribute('aria-pressed',String(selected===id));b.classList.toggle('is-placed',concept&&values.has(id));b.disabled=frozen;});
  slots.forEach(({id,b,assigned,label})=>{
   b.disabled=frozen;b.replaceChildren();const placed=values.get(id),icon=!concept&&d.cards.find(c=>c[0]===placed)?.[2];if(icon)b.append(graphic(icon));b.append(el('span',concept?label:label+'：'+(values.has(id)?textFor(placed):'點此放卡')));
   b.classList.toggle('has-card',!concept&&values.has(id));b.setAttribute('aria-label',b.textContent);
   if(concept){assigned.replaceChildren();for(const [card,slot] of values)if(slot===id){const remove=button(textFor(card)+' ×',()=>{if(frozen)return;values.delete(card);draw();changed();},'u401-placed');remove.setAttribute('aria-label','取回：'+textFor(card));remove.disabled=frozen;assigned.append(remove);}}
  });
 }
 draw();
 const get=()=>({placements:concept?d.cards.filter(([id])=>values.has(id)).map(([id])=>[id,values.get(id)]):d.slots.filter(([id])=>values.has(id)).map(([id])=>[values.get(id),id])});
 return {get,ready:()=>values.size===(concept?d.cards.length:d.slots.length),readyReason:()=>concept?'你先把五張情境卡全部放入概念框。':'你先替每個空框配卡，再整組送出。',fields:()=>slots.map(({id,b})=>({target:b,reason:!concept&&!values.has(id)?'你先替這個框配卡。':''})),draft:get,restoreDraft(v){
  if(!v||!Array.isArray(v.placements))return false;const next=new Map();
  for(const pair of v.placements){if(!Array.isArray(pair)||pair.length!==2)return false;const [card,slot]=pair;if(!d.cards.some(c=>c[0]===card)||!d.slots.some(s=>s[0]===slot)||next.has(concept?card:slot))return false;next.set(concept?card:slot,concept?slot:card);}
  values=next;selected=null;draw();return true;
 },freeze(){frozen=true;selected=null;draw();}};
}
export function renderU401(q,host,api={changed(){}}){
 const d=q.data,box=el('section',undefined,'u401'),intro=el('div',undefined,'u401-intro');box.dataset.u401Mode=d.mode;host.append(box);box.append(intro);
 const notes={
  'u401-route':'你避開叉號，依序點站形成通路；選過的站再點一下，可退回那一站。橘線與數字標示你的選擇，不代表可通行；跳站以橘色虛線標示。連線示意，不代表實際地理路線。',
  'u401-concept':'你按句子「主要強調的作用」分類，每框可放多張。網際網路也是網路；全球資訊網是使用網際網路的網頁服務。協定，就是共同溝通規則。',
  'u401-medium':'媒介，就是讓訊息通過的材料、光波或電波。你依影片分列名稱，看材料或用途圖配卡。微波也是無線電波的一種；這裡依影片分列。Wi-Fi 是手機、筆電不插線的無線連線；無線特性限影片示例，須與用途合看。',
  'u401-device':'你沿箭頭核對設備與工作，再整組送出。這是影片的教學流程，不表示家庭必須分買三台設備。'
 };
 if(!notes[d.mode])throw Object.assign(Error('unsupported-question'),{code:'renderer-pending'});
 note(intro,notes[d.mode]);
 const handle=d.mode==='u401-route'?route(box,d,api.changed):placements(box,d,api.changed);
 return {...handle,complete(label){handle.freeze();let mark=box.querySelector('.u401-mark');if(!mark){mark=el('p',undefined,'u401-mark');box.append(mark);}mark.textContent='✓ '+label;box.classList.add('is-complete');if(d.mode==='u401-route'&&!box.querySelector('.u401-limit')){const p=el('p','如果剩下的通路也斷了，就無法繞路。','u401-limit');box.append(p);}},dispose(){}};
}
export function showU401Journey(host,completed,routeFigure){
 if(!completed.length)return;
 const trail=el('aside',undefined,'u401-journey');trail.setAttribute('aria-label','搶修成果');
 trail.append(el('p',completed.map(i=>'✓ '+U401_MARKS[i]).join('　'),'u401-mark'));
 if(routeFigure){const map=el('div',undefined,'u401-saved-route');map.append(routeFigure.cloneNode(true));trail.append(map);}
 host.append(trail);
}
export function showU401Reflection(host){
 const box=el('section',undefined,'u401-reflection');box.append(el('h3','訊息送達！'),el('p','你找到了能走的路，也分清媒介和設備的工作。'),el('p','這節卡關時你最後靠哪一招對出來？（可略過，不影響過關）'));
 const choices=el('div',undefined,'u401-reflection-choices'),message=el('p');message.setAttribute('role','status');
 for(const text of ['自己看圖或想影片','核對 AI 或直覺與影片、題目條件','依提示重查箭頭與材料']){const b=button(text,()=>{choices.querySelectorAll('button').forEach(c=>c.setAttribute('aria-pressed',String(c===b)));message.textContent='你把答案和本題依據核對，就是查證的方法。';});b.setAttribute('aria-pressed','false');choices.append(b);}
 box.append(choices,message);host.append(box);
}
