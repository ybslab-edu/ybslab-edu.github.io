// u4-03「Wi-Fi 死角在哪裡」專屬呈現。只改說法與操作方式；答案與判分仍由 Worker 決定，這裡不含題庫答案。
// 卡片的點選、拖曳與抽回沿用 u4-02 作答板，不另做一套。
import {mountU402Board} from './fullrev-u402.mjs?v=1ac53ad1bb2562097f7b6f4cecae03a755a33f1c1d1398cc03cbcf7885791f47';

const NS='http://www.w3.org/2000/svg';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;};
const isPlainObject=v=>Boolean(v)&&typeof v==='object'&&!Array.isArray(v);
const inRange=(v,n)=>Number.isInteger(v)&&v>=0&&v<n;
const pending=code=>Object.assign(Error(code),{code:'renderer-pending'});
const minus=v=>String(v).replace('-','−');

export const U403_MARKS=Object.freeze(['技術分清','距離比好','死角找到','位置選好']);
export const U403_ROUND_COPY=Object.freeze([
  '練應援這一天，大家用了好幾種無線連線：不用接線，靠電波傳資料。每一種能傳的距離、連到的東西都不同。你要看每張卡在做什麼，放進它用到的無線技術。',
  '器材都擺好了，但不是每一個都連得上。電波傳得越遠越弱，超過能用的距離就收不到。你要量出現場的距離，和下面的規定比一比，判斷收不收得到。',
  '活動中心有些地方 Wi-Fi 很順，有些地方連不上。你拿手機在平面圖的每一格量一次「訊號強度」，單位是 dBm。你要找出訊號太弱的格子，也就是死角。',
  '死角太多，直播會斷。後援會想把路由器搬到 A、B、C、D 其中一個位置。你要先猜，再一個一個試放，選出收得到最多格的位置。'
]);

// 題庫原句 → 學生看到的說法。找不到時照原句顯示，不影響作答。
const SCENES=Object.freeze({
  '在公車上滑短影音':'坐公車時，用手機滑短影音',
  '爬山時用地圖 App 查路線':'爬山時，用手機打開地圖查路線',
  '在戶外廣場用手機直播應援練習':'在戶外廣場用手機直播，附近沒有 Wi-Fi',
  '在家用筆電看串流重播':'在家裡用筆電看演唱會重播，沒有插網路線',
  '活動中心裡十幾台筆電一起上網看練習影片':'活動中心裡十幾台筆電同時上網，都沒有插網路線',
  '教室的投影機無線連到老師的電腦':'投影機不接線，播放舞台另一頭筆電的畫面，兩台都連著活動中心的網路',
  '悠遊卡貼近手機查餘額':'把悠遊卡貼在手機背面查餘額',
  '手機刷一下感應區，就付好飲料錢':'手機靠近櫃檯的機器，就付好飲料錢',
  '應援手環碰一下入口的機器就入場':'應援手環碰一下入口的機器，就能入場',
  '智慧手錶把心跳傳到手機':'手上的智慧手錶，把心跳傳到口袋裡的手機',
  '無線耳機連到手機聽六連星新歌':'無線耳機播放手機裡的六連星新歌',
  '手機把歌放到旁邊的藍色小喇叭':'手機把歌傳到桌上的小喇叭播放'
});
const PLACES=Object.freeze({
  'NFC：2 公分':'手環靠近入口的機器',
  'NFC：3 公分':'手機靠近付款的機器',
  'NFC：4 公分':'悠遊卡靠近手機背面',
  'NFC：30 公分':'手環舉在入口機器的上方',
  'NFC：1 公尺':'人站在入口機器前，舉起手環',
  '藍牙：3 公尺':'手錶放在椅子上，手機在桌上',
  '藍牙：5 公尺':'戴著耳機走到舞台前，手機在桌上',
  '藍牙：10 公尺':'喇叭放在舞台邊，手機在門口',
  '藍牙：50 公尺':'戴著耳機走到停車場，手機在舞台',
  '藍牙：100 公尺':'喇叭搬到公園，手機在舞台',
  'Wi-Fi：10 公尺':'筆電在舞台邊，要連路由器',
  'Wi-Fi：20 公尺':'筆電在門口，要連路由器',
  'Wi-Fi：40 公尺':'筆電在走廊盡頭，要連路由器',
  'Wi-Fi：500 公尺':'手機在超商，要連活動中心的路由器',
  'Wi-Fi：2 公里':'手機在家裡，要連活動中心的路由器',
  '行動網路：離基地台 1 公里':'手機在活動中心，要連電信基地台',
  '行動網路：離基地台 2 公里':'手機在公車站，要連電信基地台'
});

const TECHS=Object.freeze([
  ['NFC','約 10 公分內，要靠得很近','兩個東西一靠近就能傳資料','<rect x="62" y="18" width="16" height="26" rx="3"/><rect x="94" y="18" width="16" height="26" rx="3"/><path class="wave" d="M80 52h12M80 48v8M92 48v8"/>'],
  ['藍牙','身邊的短距離，比較省電','兩個裝置直接連，第一次要先配對','<rect x="28" y="18" width="16" height="26" rx="3"/><rect x="116" y="18" width="16" height="26" rx="3"/><path class="wave" d="M52 22q7 9 0 18M58 17q11 14 0 28M108 22q-7 9 0 18M102 17q-11 14 0 28"/>'],
  ['Wi-Fi','室內約 50～100 公尺，速度快','連到路由器再上網（路由器是發出 Wi-Fi 的機器）','<path d="M30 28 80 6l50 22v30H30Z"/><rect x="42" y="42" width="24" height="10" rx="2"/><path d="M48 42V32M60 42V32"/><path class="wave" d="M72 34q7 9 0 18M78 29q11 14 0 28"/><rect x="104" y="30" width="16" height="26" rx="3"/>'],
  ['行動網路（4G／5G）','範圍很廣，邊移動邊用也行','連到電信基地台再上網（電信公司架在高處的天線）','<path d="M34 60 46 12l12 48M39 40h14M42 26h8"/><path class="wave" d="M66 14q7 9 0 18M74 9q11 14 0 28"/><path class="wave" stroke-dasharray="4 4" d="M92 58h22"/><rect x="124" y="32" width="16" height="26" rx="3"/>']
]);
// 橫條只表示遠近順序，不照比例。
const LIMITS=Object.freeze([['NFC','10 公分',4],['藍牙（這次用的裝置）','10 公尺',18],['Wi-Fi','100 公尺',42],['行動網路','離電信基地台 5 公里',100]]);

const HEADINGS=Object.freeze({選無線技術:0,收得到嗎:1});
export const isU403=q=>{
  const d=q?.data;
  return d?.mode==='wifi-dead'||d?.mode==='wifi-router'||d?.mode==='classify'&&Object.hasOwn(HEADINGS,d.heading);
};

const frame=(host,kind)=>{const root=el('section',undefined,'u403 u403-'+kind);host.append(root);return root;};
const card=(root,title)=>{const box=el('section',undefined,'u402-context-card');if(title)box.append(el('h3',title,'u402-context-title'));root.append(box);return box;};
const addMark=(root,label)=>{if(!label)return;const mark=root.querySelector('.u402-mark')||el('p',undefined,'u402-mark');mark.textContent='✓ '+label;root.append(mark);};

// ---- 第 1、2 關：放卡片 ----
function sortCards(root,api,rows,options,{cards,slots,prompt,wrong}){
  if(!Array.isArray(rows)||!rows.length||slots.some(s=>s.index<0))throw pending('u403_invalid_cards');
  const order=slots.map(s=>'t'+s.index);
  const toSteps=value=>{
    if(!Array.isArray(value)||value.length!==rows.length||value.some(v=>v!==null&&!inRange(v,options.length)))return null;
    const step1=Object.fromEntries(order.map(id=>[id,[]]));
    value.forEach((v,i)=>{if(v!==null)step1['t'+v].push('c'+i);});
    return {steps:{step1}};
  };
  const board=mountU402Board(root,{
    mode:'u403-cards',poolMode:'independent',
    steps:[{id:'step1',prompt,poolTitle:'情境卡',cards,layout:'grid-2',requireAllCards:true,
      slots:slots.map(s=>({id:'t'+s.index,label:s.label,description:s.description,multi:true,emptyText:'點此框放入卡片'}))}],
    serializeAnswer:snap=>rows.map((_,i)=>{const id=order.find(t=>snap.getSlotCards('step1',t).includes('c'+i));return id?Number(id.slice(1)):null;}),
    parseDraft:value=>toSteps(value.cards),
    formatSolution:toSteps
  },api);
  // 卡片放入框後會重排，依原本卡號對應判分位置。
  return {...board,itemValues:draft=>draft.cards,
    itemTargets:()=>rows.map((_,i)=>root.querySelector(`[data-u402-placed="c${i}"]`)),
    draft:()=>({cards:board.get()}),wrongNote:()=>wrong,passNote:()=>''};
}

function techRound(root,d,api){
  const handle=sortCards(root,api,d.rows,d.options,{
    cards:d.rows.map((row,i)=>({id:'c'+i,label:SCENES[row]||row,wide:true})),
    slots:TECHS.map(([label,description])=>({label,description,index:d.options.indexOf(label)})),
    prompt:`你把 ${d.rows.length} 張情境卡放進對的框。一框可以放好幾張，也可以空著。`,
    wrong:'有卡片放錯框。你一張一張問：兩個東西隔多遠？是兩個直接連，還是要上網？要上網的，再想是固定在室內用，還是在外面邊移動邊用。'
  });
  root.querySelectorAll('[data-u402-slot]').forEach((row,i)=>{
    const [,,link,shape]=TECHS[i],header=row.querySelector('.u402-slot-header'),svg=document.createElementNS(NS,'svg');
    svg.setAttribute('viewBox','0 0 160 64');svg.setAttribute('aria-hidden','true');svg.setAttribute('class','u403-picture');svg.innerHTML=shape;
    header.prepend(svg);header.append(el('p',link,'u402-slot-desc'));
  });
  return handle;
}

function rangeRound(root,d,api){
  const rule=card(root,'最遠能用的距離（本題規定，中間沒有牆）');
  for(const [name,limit,width] of LIMITS){
    const row=el('div',undefined,'u403-limit'),label=el('p'),bar=el('span',undefined,'u403-bar');
    label.append(el('b',name),el('span',limit));bar.style.width=width+'%';bar.setAttribute('aria-hidden','true');row.append(label,bar);rule.append(row);
  }
  rule.append(el('p','橫條只表示誰比較遠，沒有照真實比例畫。剛好等於也收得到。1 公尺＝100 公分，1 公里＝1000 公尺。'));
  const cards=d.rows.map((row,i)=>{
    const cut=row.indexOf('：'),tech=row.slice(0,cut),distance=row.slice(cut+1).replace('離基地台 ',''),place=PLACES[row]||'';
    return {id:'c'+i,label:row,wide:true,ariaLabel:`${tech}，${place?place+'，':''}距離 ${distance}`,
      labelParts:[{text:tech,cls:'u403-tech'},...(place?[{text:place}]:[]),{text:'點一下量距離',cls:'u403-ask'},{text:distance,cls:'u403-distance'}]};
  });
  // 距離要逐張量才出現；碰過的卡片在這一題裡都保持顯示。
  const measure=e=>e.target.closest?.('[data-u402-card]')?.classList.add('is-measured');
  root.addEventListener('pointerdown',measure,true);root.addEventListener('click',measure,true);
  return sortCards(root,api,d.rows,d.options,{
    cards,slots:d.options.map((label,index)=>({label,description:'',index})),
    prompt:'你點卡片量出距離，再放進「收得到」或「收不到」。',
    wrong:'有卡片放錯框。你先看單位一不一樣，換成一樣再比大小；剛好等於算收得到。'
  });
}

// ---- 第 3、4 關：平面圖 ----
// 教學用訊號模擬；只從題目給的牆與位置算出可觀察的數值。
export function signals(walls,ap){
  const [vx,hy,vd,hd]=walls,x0=ap%8+.5,y0=Math.floor(ap/8)+.5;
  return Array.from({length:48},(_,i)=>{const x=i%8+.5,y=Math.floor(i/8)+.5;let n=0;
    if((x0<=vx)!==(x<=vx)&&Math.floor(y0+(vx-x0)/(x-x0)*(y-y0))!==vd)n++;
    if((y0<=hy)!==(y<=hy)&&Math.floor(x0+(hy-y0)/(y-y0)*(x-x0))!==hd)n++;
    return Math.max(-90,Math.round(-34-7*Math.hypot(x-x0,y-y0)-13*n));
  });
}
const LIMIT_DBM=-70;
const level=v=>v>=-55?'is-strong':v>=-65?'is-good':v>=LIMIT_DBM?'is-fair':'is-dead';
const levelText=v=>v>=LIMIT_DBM?'收得到':'死角';
function checkWalls(d){if(!Array.isArray(d.walls)||d.walls.length!==4||d.walls.some(v=>!inRange(v,9)))throw pending('u403_invalid_map');}
function drawMap(host,walls,tag){
  const [vx,hy,vd,hd]=walls,map=el('div',undefined,'u403-map');map.setAttribute('role','group');map.setAttribute('aria-label','活動中心平面圖，6 列 8 格');
  const cells=Array.from({length:48},(_,i)=>{
    const x=i%8,y=Math.floor(i/8),c=el(tag);c.dataset.cell=i;if(tag==='button')c.type='button';
    c.className=[x===vx-1&&y!==vd?'wall-right':'',y===hy-1&&x!==hd?'wall-bottom':''].filter(Boolean).join(' ');map.append(c);return c;
  });
  host.append(map);return cells;
}
const where=i=>`第 ${Math.floor(i/8)+1} 列第 ${i%8+1} 格`;

function deadRound(root,d,api){
  checkWalls(d);const grid=Array.isArray(d.grid)?d.grid.flat():[];
  if(grid.length!==48||!grid.every(Number.isFinite)||!inRange(d.ap,48))throw pending('u403_invalid_map');
  const rule=card(root,'數字怎麼看'),scale=el('div',undefined,'u403-scale');
  for(const [text,cls] of [['−30 強','is-start'],['−70','is-limit'],['−90 弱','is-end']])scale.append(el('span',text,cls));
  rule.append(scale,el('p','訊號強度是負數，越接近 0 越強。本題規定：比 −70 還弱就是死角，剛好 −70 還收得到。'));
  const work=card(root);work.append(el('p','你點出所有死角，再點一次可以取消。橘框是路由器，粗線是牆，牆的缺口是門。'));
  const marked=new Set(),cells=drawMap(work,d.walls,'button'),status=el('p','','u403-count');status.setAttribute('role','status');work.append(status);
  let frozen=false,complete=false;
  const draw=()=>{
    cells.forEach((b,i)=>{
      const on=marked.has(i);b.textContent=minus(grid[i]);b.disabled=frozen||complete;b.setAttribute('aria-pressed',String(on));
      b.classList.toggle('is-router',i===d.ap);
      for(const c of ['is-strong','is-good','is-fair','is-dead'])b.classList.toggle(c,complete?c===level(grid[i]):c==='is-dead'&&on);
      b.setAttribute('aria-label',`${where(i)}${i===d.ap?'，路由器在這裡':''}，訊號 ${minus(grid[i])}${complete?'，'+levelText(grid[i]):on?'，已標成死角':''}`);
    });
    status.textContent=`已標 ${marked.size} 格。`;
  };
  cells.forEach((b,i)=>{
    b.onclick=()=>{if(frozen||complete)return;if(marked.has(i))marked.delete(i);else marked.add(i);draw();api.changed?.();};
    b.onkeydown=e=>{
      const x=i%8,next={ArrowLeft:x>0?i-1:i,ArrowRight:x<7?i+1:i,ArrowUp:i-8,ArrowDown:i+8}[e.key];
      if(next===undefined)return;e.preventDefault();cells[next]?.focus();
    };
  });
  draw();
  const set=value=>{if(!Array.isArray(value)||value.length>48||new Set(value).size!==value.length||!value.every(v=>inRange(v,48)))return false;marked.clear();value.forEach(v=>marked.add(v));draw();return true;};
  return {
    selectionTarget:cells[0].parentNode,get:()=>[...marked].sort((a,b)=>a-b),ready:()=>marked.size>0,readyReason:()=>marked.size?'':'先點出你找到的死角。',
    fields:()=>[{target:cells[0].parentNode,reason:marked.size?'':'先點出你找到的死角。'}],
    draft:()=>({dead:[...marked].sort((a,b)=>a-b)}),restoreDraft:v=>isPlainObject(v)&&set(v.dead),applyTeacherSolution:set,
    setFrozen(next){if(frozen===Boolean(next))return;const active=document.activeElement;frozen=Boolean(next);draw();if(!frozen&&cells.includes(active))active.focus();},
    freeze(){frozen=true;draw();},complete(label){complete=true;draw();addMark(root,label);},
    wrongNote(){
      const extra=[...marked].filter(i=>grid[i]>=LIMIT_DBM).length,miss=grid.filter((v,i)=>v<LIMIT_DBM&&!marked.has(i)).length;
      return [extra?`有 ${extra} 格其實收得到`:'',miss?`還有 ${miss} 格死角沒標到`:''].filter(Boolean).join('，')+'。你把每格和 −70 比：−71、−80 比較弱，−69、−60 比較強。';
    },
    passNote:()=>'你看彩色地圖：綠色強、黃色勉強、紅色斜線是死角。死角大多離路由器很遠，或隔著牆。',
    dispose(){cells.forEach(b=>{b.onclick=b.onkeydown=null;});}
  };
}

function routerRound(root,d,api){
  checkWalls(d);const names='ABCD';
  if(!Array.isArray(d.cells)||d.cells.length!==4||new Set(d.cells).size!==4||!d.cells.every(v=>inRange(v,48)))throw pending('u403_invalid_map');
  const maps=d.cells.map(i=>signals(d.walls,i)),counts=maps.map(g=>g.filter(v=>v>=LIMIT_DBM).length);
  let guess=null,choice=null,frozen=false,shown=false;const tried=new Set();
  const work=card(root),title=el('h3','','u402-context-title'),note=el('p');work.append(title,note);
  const picker=(kind,label,run)=>{const row=el('div',undefined,'u403-picks');row.dataset.u403Picks=kind;row.setAttribute('role','group');row.setAttribute('aria-label',label);
    const buttons=[...names].map((n,k)=>{const b=el('button',n);b.type='button';b.onclick=()=>{if(!frozen)run(k);};row.append(b);return b;});work.append(row);return {row,buttons};};
  const guesses=picker('guess','猜哪個位置最好',k=>{guess=k;draw();tests.buttons[0].focus();api.changed?.();});
  const tests=picker('test','試放位置',k=>{choice=k;tried.add(k);draw();api.changed?.();});
  const layout=el('div',undefined,'u403-compare');work.append(layout);
  const cells=drawMap(layout,d.walls,'span'),walled=cells.map(c=>c.className),table=el('table',undefined,'u402-table'),head=el('tr');
  cells[0].parentNode.setAttribute('role','img');head.append(el('th','位置'),el('th','收得到的格數（共 48 格）'));table.append(head);
  const results=[...names].map(n=>{const tr=el('tr'),td=el('td');tr.append(el('td',n),td);table.append(tr);return td;});layout.append(table);
  const draw=()=>{
    const testing=guess!==null||shown,g=choice===null?null:maps[choice];
    title.textContent=testing?'第 2 步：試放四個位置，再選最好的':'第 1 步：你猜哪個位置最好？';
    note.textContent=testing?`${guess===null?'':`你猜的是 ${names[guess]}。`}點位置就能試放，紅色斜線是死角。`:'猜錯不影響過關。';
    guesses.row.hidden=testing;tests.row.hidden=table.hidden=!testing;
    tests.buttons.forEach((b,k)=>{b.setAttribute('aria-pressed',String(choice===k));b.disabled=frozen;});guesses.buttons.forEach(b=>{b.disabled=frozen;});
    cells.forEach((c,i)=>{
      const k=d.cells.indexOf(i);c.textContent=k>=0?names[k]:g?minus(g[i]):'';
      c.className=[walled[i],g?level(g[i]):k>=0?'is-spot':'',choice!==null&&d.cells[choice]===i?'is-router':''].filter(Boolean).join(' ');
    });
    cells[0].parentNode.setAttribute('aria-label',g?`路由器放在 ${names[choice]} 的訊號地圖，收得到 ${counts[choice]} 格`:'活動中心平面圖，標出 A、B、C、D 四個位置');
    results.forEach((td,k)=>{td.textContent=tried.has(k)?`${counts[k]} 格`:'還沒試';});
  };
  draw();
  const reason=()=>shown?'':guess===null?'先猜一個位置。':tried.size<4?`還有 ${4-tried.size} 個位置沒試。`:'';
  return {
    get:()=>choice,ready:()=>!reason()&&choice!==null,readyReason:reason,fields:()=>[{target:(guess===null?guesses:tests).row,reason:reason()}],
    draft:()=>({guess,tried:[...tried].sort(),choice}),
    restoreDraft(v){
      if(!isPlainObject(v)||!Array.isArray(v.tried)||new Set(v.tried).size!==v.tried.length||!v.tried.every(k=>inRange(k,4)))return false;
      if(v.guess!==null&&!inRange(v.guess,4)||v.choice!==null&&!v.tried.includes(v.choice)||v.guess===null&&v.tried.length)return false;
      guess=v.guess;choice=v.choice;tried.clear();v.tried.forEach(k=>tried.add(k));draw();return true;
    },
    applyTeacherSolution(v){if(!inRange(v,4))return false;shown=true;choice=v;for(let k=0;k<4;k++)tried.add(k);draw();return true;},
    setFrozen(next){if(frozen===Boolean(next))return;const active=document.activeElement;frozen=Boolean(next);draw();if(!frozen&&tests.buttons.includes(active))active.focus();},
    freeze(){frozen=true;draw();},complete(label){frozen=true;draw();addMark(root,label);},
    wrongNote:()=>`${names[choice]} 收得到 ${counts[choice]} 格，紀錄表裡還有更多的。`,
    passNote:()=>`${guess===null?'':`你原本猜 ${names[guess]}，`}試放後選 ${names[choice]}，收得到 ${counts[choice]} 格。`,
    dispose(){for(const b of [...guesses.buttons,...tests.buttons])b.onclick=null;}
  };
}

export function renderU403(q,host,api={}){
  const d=q.data,round=d.mode==='wifi-dead'?2:d.mode==='wifi-router'?3:HEADINGS[d.heading];
  const root=frame(host,['tech','range','dead','router'][round]);
  try{return [techRound,rangeRound,deadRound,routerRound][round](root,d,api);}
  catch(e){root.remove();throw e;}
}

export function showU403Reflection(host){
  const box=el('section',undefined,'u402-reflection u403-reflection');
  box.append(el('h3','全部完成！'),
    el('p','你分清了四種無線技術，也量出死角、幫路由器找到好位置。'),
    el('p','無線把東西連上網，物聯網（讓手錶、冷氣這類東西也能上網）收集資料，雲端（遠方的大型電腦）負責存和算。'),
    el('h3','收工前想一想（不計分）'),
    el('p','路由器常用兩種頻段發出 Wi-Fi，頻段就像不同的車道。2.4 GHz 傳得比較遠，但比較慢；5 GHz 比較快，但距離短，也比較怕牆。'),
    el('p','更衣室隔著兩道牆，Wi-Fi 一直斷。你會先改用哪一種？'));
  const choices=el('div',undefined,'u402-reflection-choices'),message=el('p',undefined,'u402-reflection-msg');message.setAttribute('role','status');
  for(const [name,text] of [['2.4 GHz','可以先試這個：2.4 GHz 傳得比較遠，隔牆也比較不容易斷。'],['5 GHz','5 GHz 比較怕牆，隔兩道牆可能更弱，可以先試 2.4 GHz。']]){
    const b=el('button',name,'btn u402-reflection-btn');b.type='button';b.setAttribute('aria-pressed','false');
    b.onclick=()=>{choices.querySelectorAll('button').forEach(c=>c.setAttribute('aria-pressed',String(c===b)));message.textContent=text+'另外，5 GHz 是 Wi-Fi 的頻段；手機上的 5G 是第五代行動網路，兩個不一樣。';};
    choices.append(b);
  }
  box.append(choices,message);host.append(box);
}
