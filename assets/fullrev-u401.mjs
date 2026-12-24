import {CARD_SLIP} from './fullrev-answer-ui.mjs?v=b1665250511fe4c4ec9ad757d757c823f0c27608018d4f858b10a68767c1c7f1';
// 活動 10：繪製 Worker 題面及學生配置；第 1 關本機確認路線，整組由 Worker 判分。
const el=(tag,text,className)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;};
const button=(text,run,className='u401-button')=>{const b=el('button',text,className);b.type='button';b.onclick=run;return b;};
const NS='http://www.w3.org/2000/svg';
const shape=(tag,attrs={},text)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text!==undefined)n.textContent=text;return n;};
export const U401_MARKS=Object.freeze(['通路找到','概念確認','媒介完成','設備就緒']);
const FEEDBACK=[
 ['ROUTE',0,null,'通路','你沿實線核對起終點、叉號與相鄰連線，經過的站不要重複。'],
 ['CONCEPT',1,null,'主要概念','你看句子主要強調設備連起來、全球依共同規則互連，還是用瀏覽器看網頁，別只看到「全球」就選。'],
 ['MEDIUM_LAYER',2,null,'媒介與設備業者層次','你要選讓訊息通過的材料、光波或電波；設備和提供服務的業者是另一類。'],
 ['MEDIUM_MATERIAL',2,null,'材料用途','你再核對玻璃纖維、成對纏繞的銅線、中心銅線與外面的絕緣層，或遙控器使用的光波。'],
 ['MEDIUM_WIRELESS',2,1,'無線分列','你再讀一次工單裡電波的傳送特性，對照卡片名稱。'],
 ['DEVICE_FLOW',3,0,'流程分工','你沿著網路業者到電腦的順序，核對三台設備及各自的工作；這題要分別配出三台設備。'],
 ['DEVICE_REPLACEMENT',3,1,'換掉設備','你比較換掉前後還保留哪些工作，再找出少了哪些工作。'],
 ['DEVICE_EXPANSION',3,1,'保留設備與擴充','你保留原分享器，核對新增設備要解決的接孔需求。']
];
export function u401Feedback(value,round,slot){
 const codes=new Set(typeof value==='string'?value.split('|'):[]);
 const rows=FEEDBACK.filter(([code,r,s])=>codes.has(code)&&r===round&&(s===null||s===slot));
 if(!rows.length)return '你再核對題目條件與作答內容。';
 return (rows.length>1?rows.map(r=>r[3]).join('、')+'還要核對；':'')+rows[0][4];
}
// 僅供呈現查表；不改寫 Worker 題面或草稿中的 id。
const MEDIUM_NAMES=Object.freeze({m1:'光纖',m2:'雙絞線',m3:'紅外線',m4:'同軸電纜',m5:'微波',m6:'無線電波',m7:'路由器',m8:'網路業者（ISP）'});
export function u401CardText(d,id){
 if(d.mode==='u401-medium'){
  if(!Object.hasOwn(MEDIUM_NAMES,id))throw Object.assign(Error('unsupported-medium-card'),{code:'renderer-pending'});
  return MEDIUM_NAMES[id];
 }
 return d.cards?.find(c=>c[0]===id)?.[1]||'';
}
const MEDIUM_WORK_ORDERS=Object.freeze({
 'glass-section':'你要架設高速網路，使用極細的玻璃纖維，讓光訊號沿纖維傳送。',
 'paired-copper':'你要替工作室的區域網路佈線，使用兩兩互相纏繞的銅線傳送訊號。',
 'insulated-core':'你要接一條傳輸線：中心是一條銅線，外面包著絕緣層。',
 'tv-remote':'你拿遙控器朝向電視，在約一公尺處換台，利用看不見的光波傳送指令。',
 'news-relay':'你要把現場新聞即時傳回電視台，用沿直線傳送的電波，從轉播車對準接收站。',
 'gps-link':'你使用 GPS 導航，接收衛星用沿直線傳送的電波送來的定位訊號。',
 'bluetooth-link':'你用手機連接藍牙耳機，用不受限於特定方向、穿透力強的電波傳送，不必互相對準。',
 'wifi-link':'你讓手機與筆電用 Wi-Fi 上網，用不受限於特定方向、穿透力強的電波傳送，不必接網路線。'
});
export function u401MediumWorkOrder(figure){
 if(!Object.hasOwn(MEDIUM_WORK_ORDERS,figure))throw Object.assign(Error('unsupported-medium-figure'),{code:'renderer-pending'});
 return MEDIUM_WORK_ORDERS[figure];
}
// 靜態向量圖只表示材料／用途；列圖不標媒介名稱，卡庫採不同視角。
const FIGURES={
 'glass-section':['透明纖維束中有光沿管內前進','<path d="M25 38H170Q188 60 170 82H25Q7 60 25 38Z" fill="var(--u401-glass)"/><ellipse cx="25" cy="60" rx="14" ry="22"/><path d="M40 48H160M40 60H160M40 72H160"/><path class="u401-ray" d="m65 50 18 10-18 10m45-20 18 10-18 10"/>'],
 'paired-copper':['兩條一組的銅線，互相纏繞，旁邊還有另一組','<path class="u401-copper" d="M15 35C45 0 65 80 95 35S145 0 180 35M15 35C45 70 65-10 95 35S145 70 180 35M15 85C45 50 65 130 95 85S145 50 180 85M15 85C45 120 65 40 95 85S145 120 180 85"/>'],
 'tv-remote':['遙控器朝電視發送訊號，距離約一公尺','<rect x="15" y="70" width="28" height="40" rx="4"/><circle cx="29" cy="81" r="3"/><rect x="125" y="18" width="60" height="48" rx="3"/><path d="M140 78H170M155 66V78M48 73 120 44m-15-2 15 2-5 13"/><text x="54" y="100">約一公尺</text>'],
 'insulated-core':['剖面：中心銅線，外面包著絕緣層和保護外皮','<ellipse cx="75" cy="60" rx="48" ry="46"/><ellipse cx="75" cy="60" rx="32" ry="31" fill="var(--u401-glass)"/><ellipse cx="75" cy="60" rx="12" ry="12" class="u401-copper-fill"/><path d="M123 14H178M123 106H178M87 60H178"/><circle cx="178" cy="60" r="6" class="u401-copper-fill"/>'],
 'news-relay':['新聞轉播車和高塔間以直線傳送訊號','<path d="M15 98H80V68H15ZM35 68 60 45M42 40Q65 20 76 46M140 100l20-80 20 80m-30-35h20m-25 20h30"/><circle cx="30" cy="103" r="7"/><circle cx="67" cy="103" r="7"/><path class="u401-ray" d="M78 40H145m-12-7 12 7-12 7"/>'],
 'gps-link':['導航衛星與地面導航裝置間沿直線傳送訊號','<path d="m20 20 20 10-10 20-20-10Zm25 25 18 10-10 20-18-10Zm-13-8 13 8M125 75h40v35h-40Z"/><path class="u401-ray" d="m64 45 50 30m-14-1 14 1-6-13"/><path d="m140 101 6-15 8 15-8-5Z"/>'],
 'bluetooth-link':['耳機與手機以多方向電波連線，不需朝同一方向','<path d="M12 72V48a25 25 0 0 1 50 0v24M12 58h10v25H12ZM52 58h10v25H52Z"/><rect x="145" y="20" width="35" height="78" rx="5"/><path class="u401-ray" d="M82 40q-15 20 0 40m15-50q-22 30 0 60m15-70q-28 40 0 80"/>'],
 'wifi-link':['手機和筆電不用插線，無線訊號向多個方向連接','<rect x="12" y="68" width="60" height="33"/><path d="M7 107H78M145 100V65h30v35Z"/><circle cx="102" cy="70" r="4"/><path class="u401-ray" d="M85 57q17-16 34 0M75 44q27-25 54 0M63 30q39-34 78 0"/>']
};
const ICONS={
 computer:'<rect x="40" y="20" width="120" height="70" rx="5"/><path d="M100 90v15M70 108h60"/>',
 fiber:'<path d="M135 90c-80 0-90-65-35-65s65 60 10 60-65-45-15-45 45 30 10 30M135 90h40v15"/>',
 twisted:'<path d="M20 90h65V55h35V20h50v40h-50M130 20v18m10-18v18m10-18v18m10-18v18M85 65h20v25H85"/>',
 infrared:'<path d="M20 60q12-30 24 0t24 0 24 0 24 0 24 0 24 0"/>',
 coax:'<path d="M20 95h65V55h25V30h50v40h-50M120 30v40m10-40v40m10-40v40m20-30h20v20h-20"/>',
 microwave:'<circle cx="100" cy="60" r="9"/><path d="M75 35q-25 25 0 50M125 35q25 25 0 50M55 15q-40 45 0 90M145 15q40 45 0 90"/>',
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
// 確定性選邊：線段序位距中間最近，同距取靠終點者；無合法候選回傳 null。
export function selectU401SecondCut(d,path){
  if(!Array.isArray(path)||path.length<2||path[0]!==d.from||path.at(-1)!==d.to
    ||new Set(path).size!==path.length||!path.every(n=>d.nodes.some(([id])=>id===n)))return null;
  const edges=path.slice(1).map((n,i)=>d.edges.find(([id,a,b])=>!d.cut.includes(id)
    &&(a===path[i]&&b===n||b===path[i]&&a===n)));
  if(edges.some(e=>!e))return null;
  const middle=(edges.length-1)/2;
  let selected=null,bestDistance=Infinity;
  for(let i=0;i<edges.length;i++){
    const id=edges[i][0],seen=new Set([d.from]),queue=[d.from];
    for(let j=0;j<queue.length;j++)for(const [edge,a,b] of d.edges){
      if(edge===id||d.cut.includes(edge))continue;
      const next=a===queue[j]?b:b===queue[j]?a:null;
      if(next!==null&&!seen.has(next)){seen.add(next);queue.push(next);}
    }
    const distance=Math.abs(i-middle);
    // Ascending indices plus <= implement the tie toward the destination.
    if(seen.has(d.to)&&distance<=bestDistance){selected=id;bestDistance=distance;}
  }
  return selected;
}
export function isU401RouteValid(d,path){
 return Array.isArray(path)&&path.length>1&&path[0]===d.from&&path.at(-1)===d.to&&new Set(path).size===path.length&&path.every((id,i)=>d.nodes.some(n=>n[0]===id)&&(!i||d.edges.some(([edge,a,b])=>!d.cut.includes(edge)&&(a===path[i-1]&&b===id||b===path[i-1]&&a===id))));
}
function route(host,d,changed){
 let path=[d.from],firstPath=null,secondCut=null,frozen=false;
 const steps=el('ol',undefined,'u401-route-steps'),firstStep=el('li','①找到通路'),secondStep=el('li','②斷線後改道');steps.setAttribute('aria-label','改道步驟');steps.append(firstStep,secondStep);host.append(steps);
 const map=el('div',undefined,'u401-map'),svg=shape('svg',{viewBox:'-25 0 650 250',role:'group','aria-label':'六站連線示意圖；叉號代表斷線'});map.append(svg);host.append(map);
 const points=new Map(d.nodes.map(([id,r,x,y],i)=>[id,[x+(d.layoutId==='map-offset'?(i%2?10:-8):0),y,r]]));
 d.regions.forEach(([id,label],i)=>{svg.append(shape('rect',{x:i*200+6,y:3,width:188,height:240,rx:12,class:'u401-region'}),shape('text',{x:i*200+100,y:25,'text-anchor':'middle',class:'u401-region-label'},label));});
 const lines=[];
 for(const [id,a,b] of d.edges){const [x1,y1]=points.get(a),[x2,y2]=points.get(b),cut=d.cut.includes(id),line=shape('line',{x1,y1,x2,y2,class:'u401-edge'+(cut?' is-cut':'')});lines.push([line,a,b,id]);svg.append(line);if(cut)svg.append(shape('text',{x:(x1+x2)/2,y:(y1+y2)/2+8,class:'u401-cut','text-anchor':'middle'},'×'));}
 // 跳到沒有連線的站也保留選擇軌跡，讓錯答可在圖上核對。
 const original=shape('g',{'aria-hidden':'true'}),newCut=shape('g',{'aria-hidden':'true'}),gaps=shape('g',{'aria-hidden':'true'});svg.append(original,newCut,gaps);
 const nodes=[];
 for(const [id,r] of d.nodes){const [x,y]=points.get(id),g=shape('g',{transform:`translate(${x} ${y})`,role:'button',tabindex:0,'data-u401-node':id});
  const vertical=y<120?'上方':'下方',region=d.regions.find(([key])=>key===r)[1];g.setAttribute('aria-label',`${region}${vertical}電腦${id===d.from?'（起點）':id===d.to?'（終點）':''}`);
  g.append(shape('circle',{r:23,class:'u401-node-disc'}),shape('rect',{x:-13,y:-11,width:26,height:18,rx:2,class:'u401-node-screen'}),shape('path',{d:'M-8 13H8M0 7V13',class:'u401-node-screen'}));
  const order=shape('g',{class:'u401-node-order','aria-hidden':'true'}),number=shape('text',{x:19,y:-14,'text-anchor':'middle'});order.append(shape('circle',{cx:19,cy:-20,r:10}),number);g.append(order);
  if(id===d.from||id===d.to)g.append(shape('text',{x:x<300?-31:31,y:6,'text-anchor':x<300?'end':'start',class:'u401-end-label'},id===d.from?'起點':'終點'));
  const choose=()=>{if(frozen)return;const i=path.indexOf(id);if(i>=0)path=path.slice(0,i+1);else path.push(id);feedback.textContent='';draw();changed();};g.onclick=choose;g.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();choose();}};nodes.push([g,id,order,number]);svg.append(g);
 }
 const bar=el('div',undefined,'u401-route-bar'),status=el('p'),feedback=el('p',undefined,'u401-route-feedback'),back=button('退一步',()=>{if(!frozen&&path.length>1){path.pop();feedback.textContent='';draw();changed();}});
 const confirm=button('確認路線',()=>{
  if(frozen||firstPath)return;
  const cut=selectU401SecondCut(d,path);
  if(cut===null){feedback.textContent=u401Feedback('ROUTE',0,0);return;}
  firstPath=[...path];secondCut=cut;path=[d.from];draw();
  newCut.classList.add('is-new-cut');feedback.textContent='✓ 第 1 步正確，你的路線通了。現在有一段線路剛斷了，你改走另一條路到終點。';changed();nodes.find(([,id])=>id===d.from)?.[0].focus();
 });confirm.dataset.u401Confirm='';
 status.setAttribute('aria-live','polite');feedback.setAttribute('aria-live','polite');feedback.setAttribute('role','status');bar.append(back,confirm,status);host.append(bar,feedback);
 function draw(){
  firstStep.classList.toggle('is-active',!firstPath);secondStep.classList.toggle('is-active',!!firstPath);
  firstStep.setAttribute('aria-current',firstPath?'false':'step');secondStep.setAttribute('aria-current',firstPath?'step':'false');
  host.dataset.routeStage=firstPath?'reroute':'path';
  lines.forEach(([line,a,b,id])=>{line.classList.toggle('is-cut',d.cut.includes(id)||id===secondCut);line.classList.toggle('is-chosen',path.some((v,i)=>i>0&&(v===a&&path[i-1]===b||v===b&&path[i-1]===a)));});
  original.replaceChildren();newCut.replaceChildren();newCut.classList.remove('is-new-cut');
  if(firstPath)firstPath.slice(1).forEach((id,i)=>{const [x1,y1]=points.get(firstPath[i]),[x2,y2]=points.get(id);original.append(shape('line',{x1,y1,x2,y2,class:'u401-edge is-original'}));});
  if(secondCut){const [,a,b]=d.edges.find(([id])=>id===secondCut),[x1,y1]=points.get(a),[x2,y2]=points.get(b);newCut.append(shape('text',{x:(x1+x2)/2,y:(y1+y2)/2+8,class:'u401-cut u401-second-cut','text-anchor':'middle'},'×'));}

  gaps.replaceChildren();
  path.slice(1).forEach((id,i)=>{const previous=path[i];if(lines.some(([,a,b])=>a===previous&&b===id||b===previous&&a===id))return;const [x1,y1]=points.get(previous),[x2,y2]=points.get(id);gaps.append(shape('line',{x1,y1,x2,y2,class:'u401-edge is-chosen u401-gap'}));});
  nodes.forEach(([g,id,order,number])=>{const index=path.indexOf(id);g.classList.toggle('is-chosen',index>=0);g.setAttribute('aria-pressed',String(index>=0));order.setAttribute('display',index>=0?'inline':'none');number.textContent=index>=0?String(index+1):'';});
  back.disabled=frozen||path.length<=1;confirm.hidden=!!firstPath;confirm.disabled=frozen||path.length<=1||path.at(-1)!==d.to;
  status.textContent=path.length===1?(firstPath?'你從起點重新出發，避開所有叉號；未斷的線仍可走。':''):`你已連起 ${path.length} 站${path.at(-1)===d.to?(firstPath?'，可以送出檢查。':'，請確認路線。'):'，繼續點到終點。'}`;
 }
 draw();
 const partial=v=>Array.isArray(v)&&v.length>0&&v[0]===d.from&&v.length<=d.nodes.length&&new Set(v).size===v.length&&v.every(id=>points.has(id));
 return {
  get:()=>({path:[...(firstPath||path)],reroute:firstPath?[...path]:[]}),
  ready:()=>!!firstPath&&path.length>1&&path.at(-1)===d.to,
  readyReason:()=>firstPath?'你先依序點站，讓改道路線到達終點。':'你先找到通路，按「確認路線」後再改道。',
  fields:()=>[{target:map,reason:firstPath&&path.at(-1)===d.to?'':'你先完成確認路線與斷線後改道。'}],
  draft:()=>({stage:firstPath?'reroute':'path',path:[...(firstPath||path)],reroute:firstPath?[...path]:[]}),
  restoreDraft(v){
   if(!v||!partial(v.path)||v.stage!==undefined&&!['path','reroute'].includes(v.stage))return false;
   const rerouting=v.stage==='reroute'||v.stage===undefined&&Array.isArray(v.reroute);
   const cut=rerouting?selectU401SecondCut(d,v.path):null;
   if(rerouting&&(cut===null||!partial(v.reroute)))return false;
   firstPath=rerouting?[...v.path]:null;secondCut=cut;path=[...(rerouting?v.reroute:v.path)];
   draw();feedback.textContent=rerouting?'✓ 第 1 步正確，你的路線通了。現在有一段線路剛斷了，你改走另一條路到終點。':'';return true;
  },
  freeze(){frozen=true;nodes.forEach(([g])=>{g.setAttribute('tabindex',-1);g.setAttribute('aria-disabled','true');});draw();},
  routeSummary(){const copy=svg.cloneNode(true);copy.querySelectorAll('[role="button"]').forEach(g=>{g.removeAttribute('tabindex');g.setAttribute('role','img');});return copy;}
 };
}
function placements(host,d,changed){
 const concept=d.mode==='u401-concept',medium=d.mode==='u401-medium',diagnose=d.layoutId==='diagnose';
 let values=new Map(),selected=null,frozen=false,drag=null,suppressClick=false;
 const instruction=(concept?'每框可放多張卡。':'')+'你把卡片拖進框裡，也可以先點卡片再點框；放錯時點一下那張卡，或把它拖出框外，就能拿掉。';
 const work=el('div',undefined,'u401-work'+(concept?' u401-concepts':medium?' u401-media':diagnose?' u401-diagnose':' u401-flow'));
 const bank=el('section',undefined,'u401-bank'),bankTitle=el('h3',concept?'情境卡':'卡片（可重複取用）'),selection=el('p',instruction,'u401-selection');selection.setAttribute('aria-live','polite');bank.append(bankTitle,selection);
 const pool=el('div',undefined,'u401-pool'),emptyBank=el('p','卡片都放好了。','u401-pool-empty');emptyBank.hidden=true;bank.append(pool,emptyBank);const poolButtons=[];
 for(const [id,,icon] of d.cards){const b=button('',()=>{if(frozen)return;selected=selected===id?null:id;draw();},'u401-card');b.dataset.u401Card=id;if(icon)b.append(graphic(icon));b.append(el('span',u401CardText(d,id)));pool.append(b);poolButtons.push([b,id]);}
 const board=el('section',undefined,'u401-board');
 if(!concept&&!medium){
  if(diagnose){note(board,`① 你把寬頻分享器換成只有「${d.retainedDevice}」功能的設備。請在下方兩框各放一張少掉的工作卡，兩張先後不限。`);}
  else {note(board,'你要先把業者提供的線路訊號轉成數位訊號，再選擇資料傳送路徑，最後讓多台電腦接上網路。請在每台設備的兩個框，分別放設備卡和工作卡。');const direction=el('div',undefined,'u401-direction');direction.append(graphic('provider'),el('strong','網路業者 → 第 1 台 → 第 2 台 → 第 3 台 → 電腦'),graphic('computer'));board.append(direction);}
 }
 const slots=[];
 for(const [index,[id,text,description]] of d.slots.entries()){
  if(diagnose&&index===2){note(board,`② 你另有一台運作正常的寬頻分享器，只剩 ${d.freePorts} 個空接孔，卻要接上 ${d.computers} 台電腦。請保留它，選出加接的設備與工作；新增設備的一個接孔要先接回原分享器。`);
   const diagram=el('div',undefined,'u401-expansion');diagram.append(graphic('combo'),el('span',`原分享器 → 新增設備 → 電腦`),graphic('computer'));board.append(diagram);
   const portMap=el('div',undefined,'u401-port-map');portMap.setAttribute('role','img');portMap.setAttribute('aria-label',`新增設備有 ${d.addedDevicePorts} 個接孔，一孔接原分享器，其餘孔可接電腦；你要連接 ${d.computers} 台電腦`);portMap.append(el('span',`新增設備共 ${d.addedDevicePorts} 孔；■ 已接原分享器，□ 可接電腦 `));for(let port=0;port<d.addedDevicePorts;port++)portMap.append(el('span',port===0?'■':'□','u401-port'));board.append(portMap);
  }
  const row=el('div',undefined,'u401-slot-row');
  if(medium){const fig=el('figure');fig.append(graphic(text,{clue:true,angle:d.layoutId==='figure-angle'}),el('figcaption',`工單 ${index+1}`));row.append(fig);}
  const cell=el('div',undefined,'u401-cell');
  const b=button('',()=>{if(frozen)return;if(selected){place(selected,id);}else if(!concept&&values.has(id)){values.delete(id);draw();changed();}},'u401-slot');b.dataset.u401Slot=id;
  const label=medium?'配卡':text;if(medium)cell.append(el('p',u401MediumWorkOrder(text),'u401-definition'));cell.append(b);const assigned=el('div',undefined,'u401-assigned');if(concept)cell.append(el('p',description,'u401-definition'),assigned);
  row.append(cell);board.append(row);slots.push({id,b,assigned,label,row});
 }
 work.append(bank,board);host.append(work);
 const textFor=id=>u401CardText(d,id);
 // 點選與拖曳共用配置入口；重複取用的卡庫不移除其他槽的同款卡。
 function place(card,slot,sourceSlot){
  if(!concept&&sourceSlot&&sourceSlot!==slot)values.delete(sourceSlot);
  if(concept)values.set(card,slot);else values.set(slot,card);
  selected=null;draw();changed();
 }
 function clearDrag(){
  const previous=drag;drag=null;
  if(!previous)return;
  previous.ghost?.remove();previous.source.classList.remove('is-dragging');
  previous.target?.classList.remove('is-drop-target');
  if(previous.captured&&previous.source.hasPointerCapture?.(previous.pointerId))previous.source.releasePointerCapture(previous.pointerId);
 }
 // 已放入的卡拖到框以外的任何地方都算拿掉。
 function dropTarget(x,y,{source,sourceSlot}){
  const hit=document.elementFromPoint(x,y),inside=hit?.closest('.u401-work')===work;
  return inside&&slots.find(({row})=>hit.closest('.u401-slot-row')===row)?.row||
   (sourceSlot||source.dataset.u401Placed||inside&&hit.closest('.u401-bank')===bank?bank:null);
 }
 work.onpointerdown=e=>{
  if(frozen||drag||e.isPrimary===false||e.button!==0)return;
  suppressClick=false;
  const source=e.target.closest('button');if(!source||source.disabled)return;
  const card=source.dataset.u401Card||source.dataset.u401Placed||(!concept&&values.get(source.dataset.u401Slot));
  if(!card)return;
  drag={source,card,sourceSlot:!concept?source.dataset.u401Slot:null,pointerId:e.pointerId,x:e.clientX,y:e.clientY};
  // Touch 先保留 implicit capture；Mouse 先 capture，避免移出卡片漏事件。
  // Capture 只保證事件送達，是否拖曳仍由 pointermove 的距離決定。
  if(e.pointerType!=='touch'){source.setPointerCapture(e.pointerId);drag.captured=true;}
 };
 work.onpointermove=e=>{
  if(!drag||e.pointerId!==drag.pointerId)return;
  const moved=Math.hypot(e.clientX-drag.x,e.clientY-drag.y);if(moved>=CARD_SLIP)drag.far=true;
  if(!drag.ghost){
   if(moved<=6)return;
   if(!drag.captured){drag.source.setPointerCapture(e.pointerId);drag.captured=true;}
   const rect=drag.source.getBoundingClientRect(),ghost=drag.source.cloneNode(true);
   ghost.classList.add('u401-drag-ghost');ghost.setAttribute('aria-hidden','true');ghost.removeAttribute('id');ghost.tabIndex=-1;
   ghost.style.width=rect.width+'px';work.append(ghost);drag.ghost=ghost;
   drag.source.classList.add('is-dragging');
  }
  e.preventDefault();
  drag.ghost.style.left=(e.clientX+12)+'px';drag.ghost.style.top=(e.clientY+12)+'px';
  drag.target?.classList.remove('is-drop-target');drag.target=dropTarget(e.clientX,e.clientY,drag);drag.target?.classList.add('is-drop-target');
 };
 work.onpointerup=e=>{
  if(!drag||e.pointerId!==drag.pointerId)return;
  const previous=drag,target=previous.ghost?dropTarget(e.clientX,e.clientY,previous):null;
  clearDrag();
  // Pointerup 決定短按或拖放，不依賴 capture 後瀏覽器是否補發 click。
  // 若補發原生 click，只吞一次；下一次 pointerdown 會清除未用掉的標記。
  suppressClick=true;
  const slip=!previous.far&&(!target||target.contains(previous.source));
  if(!previous.ghost||slip){if(!frozen)previous.source.click();return;}
  if(frozen||!target)return;
  if(target===bank){
   if(concept)values.delete(previous.card);else if(previous.sourceSlot)values.delete(previous.sourceSlot);
   else return;
   selected=null;draw();changed();
  }else place(previous.card,slots.find(({row})=>row===target).id,previous.sourceSlot);
 };
 work.onpointercancel=e=>{if(drag?.pointerId===e.pointerId)clearDrag();};
 // Touch 從卡片內的 span／SVG 轉移 capture 時，舊目標的 lost 也會冒泡。
 work.onlostpointercapture=e=>{if(drag?.pointerId===e.pointerId&&e.target===drag.source&&!drag.source.hasPointerCapture(e.pointerId))clearDrag();};
 work.addEventListener('click',e=>{if(suppressClick&&e.detail>0){suppressClick=false;e.preventDefault();e.stopImmediatePropagation();}},true);

 function draw(){
  const focused=document.activeElement,focusedCard=focused?.dataset?.u401Card||focused?.dataset?.u401Placed;
  selection.textContent=instruction;
  poolButtons.forEach(([b,id])=>{b.setAttribute('aria-pressed',String(selected===id));b.classList.toggle('is-placed',concept&&values.has(id));b.disabled=frozen;b.hidden=concept&&values.has(id);});
  emptyBank.hidden=!concept||values.size!==d.cards.length;
  slots.forEach(({id,b,assigned,label},index)=>{
   b.disabled=frozen;b.replaceChildren();const placed=values.get(id),icon=!concept&&d.cards.find(c=>c[0]===placed)?.[2];if(icon)b.append(graphic(icon));b.append(el('span',concept?label:label+'：'+(values.has(id)?textFor(placed):'未配卡')));
   b.classList.toggle('has-card',!concept&&values.has(id));b.setAttribute('aria-label',(medium?`工單 ${index+1} `:'')+b.textContent);
   if(concept){assigned.replaceChildren();for(const [card,slot] of values)if(slot===id){const remove=button(textFor(card)+' ×',()=>{if(frozen)return;values.delete(card);draw();changed();},'u401-placed');remove.dataset.u401Placed=card;remove.setAttribute('aria-label','取回：'+textFor(card));remove.disabled=frozen;assigned.append(remove);}}
  });
  // 隱藏卡庫或重建框內卡時，把鍵盤焦點交給同一張卡的新位置。
  if(concept&&focusedCard){
   const target=values.has(focusedCard)?slots.find(s=>s.id===values.get(focusedCard))?.assigned.querySelector(`[data-u401-placed="${focusedCard}"]`):poolButtons.find(([,id])=>id===focusedCard)?.[0];
   if(target&&!target.disabled)target.focus();
  }
 }
 draw();
 const get=()=>({placements:concept?d.cards.filter(([id])=>values.has(id)).map(([id])=>[id,values.get(id)]):d.slots.filter(([id])=>values.has(id)).map(([id])=>[values.get(id),id])});
 return {get,ready:()=>values.size===(concept?d.cards.length:d.slots.length),readyReason:()=>concept?'你還有情境卡未分類。':'你還有空框未配卡。',fields:()=>slots.map(({id,b})=>({target:b,reason:!concept&&!values.has(id)?'這個框尚未配卡。':''})),draft:get,restoreDraft(v){
  if(!v||!Array.isArray(v.placements))return false;const next=new Map();
  for(const pair of v.placements){if(!Array.isArray(pair)||pair.length!==2)return false;const [card,slot]=pair;if(!d.cards.some(c=>c[0]===card)||!d.slots.some(s=>s[0]===slot)||next.has(concept?card:slot))return false;next.set(concept?card:slot,concept?slot:card);}
  clearDrag();values=next;selected=null;draw();return true;
 },freeze(){clearDrag();frozen=true;selected=null;draw();},dispose:clearDrag};
}
export function renderU401(q,host,api={changed(){}}){
 const d=q.data,box=el('section',undefined,'u401'),intro=el('div',undefined,'u401-intro');box.dataset.u401Mode=d.mode;host.append(box);box.append(intro);
 const notes={
  'u401-route':'先找到通路並確認，再避開新增斷線改道。淡色虛線是原路線；未斷的線仍可走。你避開叉號，依序點站形成通路；選過的站再點一下，可退回那一站。跳站以橘色虛線標示。',
  'u401-concept':'網際網路也是網路；全球資訊網是使用網際網路的網頁服務。協定是設備共同遵守的溝通規則。',
  'u401-medium':'媒介是讓訊息通過的材料、光波或電波。微波也是一種無線電波，這題把兩者分成兩張卡。',
  'u401-device':'這題的數據機負責「訊號轉換」，把線路上的類比訊號轉成電腦能處理的數位訊號；路由器負責「路徑選擇」；網路交換器提供更多接孔，負責「增加連接節點」。題目中的寬頻分享器整合這三項功能。'
 };
 if(!notes[d.mode])throw Object.assign(Error('unsupported-question'),{code:'renderer-pending'});
 note(intro,notes[d.mode]);
 const handle=d.mode==='u401-route'?route(box,d,api.changed):placements(box,d,api.changed);
 return {...handle,complete(label){handle.freeze();if(!label){box.classList.add('is-complete');return;}let mark=box.querySelector('.u401-mark');if(!mark){mark=el('p',undefined,'u401-mark');box.append(mark);}mark.textContent='✓ '+label;box.classList.add('is-complete');if(d.mode==='u401-route'&&!box.querySelector('.u401-limit')){const p=el('p','如果剩下的通路也斷了，就無法繞路。','u401-limit');box.append(p);}},dispose(){handle.dispose?.();}};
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
 for(const text of ['你重讀題目文字與圖片','你把原先的想法和題目條件比對','你依提示重查箭頭與材料']){const b=button(text,()=>{choices.querySelectorAll('button').forEach(c=>c.setAttribute('aria-pressed',String(c===b)));message.textContent='你把答案和本題依據核對，就是查證的方法。';});b.setAttribute('aria-pressed','false');choices.append(b);}
 box.append(choices,message);host.append(box);
}
