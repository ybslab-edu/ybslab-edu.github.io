import {mountCardDrag} from './fullrev-answer-ui.mjs?v=1ac53ad1bb2562097f7b6f4cecae03a755a33f1c1d1398cc03cbcf7885791f47';
// 活動 11（u4-02）：共用點卡放框元件核心、動態元件與題型 adapter 介面。
const NS='http://www.w3.org/2000/svg';
const el=(tag,text,className)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;};
const button=(text,run,className='u402-button')=>{const b=el('button',text,className);b.type='button';b.onclick=run;return b;};
const shape=(tag,attrs={},text)=>{
  const n=document.createElementNS?document.createElementNS(NS,tag):document.createElement(tag);
  for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));
  if(text!==undefined)n.textContent=text;
  return n;
};

export const U402_MARKS=Object.freeze(['封包送達','位址分清','網址看懂','查到門牌']);

// 四關合併後的單段任務說明（先情境→再「你要做的事」）；供共用外框／活動目錄直接引用，避免同畫面重複。
export const U402_ROUND_COPY=Object.freeze([
  '店長阿嵐要把一串貼圖傳給住在大阪的熟客小凜。資料在網路上會先切成好幾個小包，叫做「封包」。你要幫封包寫上正確位址、分辨 TCP 和 IP 各做什麼，再把收到的封包照號碼組回原樣。',
  '貓島咖啡的點餐平板、收銀機、店長筆電、門口監視器都要上網，但店裡對外只有一條線路。路由器像公司總機，會把店裡的私有位址換成公開位址，叫做「NAT」。你要先依規則分清第 4 版私有／公開位址與第 6 版位址，再照轉接表幫店裡的裝置轉接回覆。',
  '小凜想上網看貓島咖啡的菜單，店長也要聯絡合作夥伴。網址（URL）就是告訴電腦去哪裡找網頁的地址，看起來很長，其實分成好幾段，每段各有工作。你要把網址分出協定、網域名稱、路徑與參數四段，再依資料卡拼出四段式網域名稱。',
  '小凜拿到貓島咖啡的網址，店長也要用新平板上網和寄信。文字名字好記，但電腦連線要用網路位址，所以會先問像查號台的「DNS」：報出名字，它告訴你號碼。你要依網址和資料向查號台查詢，在查號紀錄表裡找出網站主機要連的網路位址。'
]);

// 僅供第 1 關範例封包示意用的公開文件網段候選（RFC 5737），會自動避開本題資料卡與卡片出現的位址。
const EXAMPLE_PACKET_IP_PAIRS=Object.freeze([
  ['198.51.100.7','203.0.113.42'],
  ['192.0.2.15','198.51.100.88'],
  ['203.0.113.19','192.0.2.64'],
  ['198.51.100.53','192.0.2.91'],
  ['203.0.113.77','198.51.100.29']
]);

function pickExamplePacketIps(d){
  const used=new Set();
  for(const row of d?.info||[])if(row?.[1]!=null)used.add(String(row[1]).trim());
  for(const card of d?.cards||[])if(card?.[1]!=null)used.add(String(card[1]).trim());
  for(const [src,dst] of EXAMPLE_PACKET_IP_PAIRS){
    if(!used.has(src)&&!used.has(dst))return [src,dst];
  }
  return ['198.51.100.201','203.0.113.202'];
}

// 教學範例只讀題目資料；連回覆文字裡的位址／轉接號也避開，不改題目與判分。
function pickExampleValue(d,makeValue,limit=65536){
  const used=JSON.stringify(d);
  for(let i=0;i<limit;i++){
    const value=makeValue(i);
    if(!used.includes(value))return value;
  }
  throw new Error('找不到與題目不同的教學範例');
}

function exampleAddresses(d){
  return {
    ipv4:pickExampleValue(d,i=>`192.168.${(57+(i>>8))%256}.${(8+i)%256}`),
    ipv6:pickExampleValue(d,i=>`2001:0db8:0057:0000:0000:0000:0000:${(8+i).toString(16).padStart(4,'0')}`,65528)
  };
}

function exampleNat(d){
  return {
    privateIp:pickExampleValue(d,i=>`10.77.${(8+(i>>8))%256}.${(9+i)%256}`),
    publicIp:pickExampleValue(d,i=>`198.51.100.${(206+i)%256}`,256),
    remoteIp:pickExampleValue(d,i=>`203.0.113.${(207+i)%256}`,256),
    port:pickExampleValue(d,i=>String(62001-i),60978)
  };
}

// u4-02 專屬封包示意與標頭作答樣式（僅使用明暗共用色票，不更動共用 CSS）。
const U402_EXTRA_CSS=`
.u402-packet-demo{display:grid;grid-template-columns:minmax(0,max-content) minmax(0,1fr);gap:14px 24px;align-items:center;min-width:0}
.u402-packet-frame,.u402 .u402-board.is-packet-header{border:2px solid var(--edge);border-radius:10px;background:var(--panel);overflow:hidden;min-width:0}
.u402 .u402-board.is-packet-header{padding:0;gap:0;display:grid}
.u402-packet-hdr{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;padding:12px 14px;background:var(--panel-hi);border-bottom:2px solid var(--edge);min-width:0}
.u402 .u402-board.is-packet-header .u402-packet-hdr{display:grid;grid-template-columns:auto minmax(0,1fr) auto minmax(0,1fr);gap:10px;align-items:center}
.u402-packet-seq{display:inline-flex;align-items:center;justify-content:center;padding:6px 10px;border:2px solid var(--teach-memory);border-radius:8px;background:var(--panel);color:var(--text);font-weight:700;font-size:var(--text-min,17px);white-space:nowrap;flex:none}
.u402-packet-addr{display:inline-flex;align-items:center;padding:6px 12px;border:2px solid var(--edge);border-top-width:4px;border-radius:8px;background:var(--panel);color:var(--text);font-weight:700;font-size:var(--text-min,17px);white-space:nowrap}
.u402-packet-addr.is-src,.u402 .u402-board.is-packet-header .u402-slot-row.is-src{border-top-color:var(--teach-alu)}
.u402-packet-addr.is-dst,.u402 .u402-board.is-packet-header .u402-slot-row.is-dst{border-top-color:var(--teach-output)}
.u402 .u402-board.is-packet-header .u402-slot-row{padding:8px 10px;border:2px solid var(--edge);border-top-width:4px;border-radius:8px;background:var(--panel);gap:6px}
.u402-packet-hdr .u402-packet-arrow{display:inline-flex;align-items:center;justify-content:center;font-weight:700;font-size:20px;line-height:1;color:var(--text);text-align:center;flex:none;pointer-events:none}
.u402-packet-body{display:flex;align-items:center;gap:10px;padding:10px 14px;background:var(--panel);color:var(--text);font-size:var(--text-min,17px);min-width:0}
.u402-packet-body-text{color:var(--text);min-width:0}
.u402-packet-tags{list-style:none;margin:0;padding:0;display:grid;gap:8px;align-content:center;min-width:0}
.u402-packet-tag-item{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;color:var(--text);font-size:var(--text-min,17px);min-width:0}
.u402-packet-tag{display:inline-block;min-width:3.4em;text-align:center;padding:2px 10px;border:2px solid var(--edge);border-left-width:5px;border-radius:6px;background:var(--panel-hi);color:var(--text);font-weight:700;white-space:nowrap;flex:none}
.u402-packet-tag.is-seq{border-left-color:var(--teach-memory)}
.u402-packet-tag.is-src{border-left-color:var(--teach-alu)}
.u402-packet-tag.is-dst{border-left-color:var(--teach-output)}
.u402-packet-tag-text{color:var(--text);min-width:0}
.u402-step.is-locked .u402-packet-seq,.u402-step.is-locked .u402-packet-body-text{color:var(--dim)}
.u402-example-flow{display:flex;flex-wrap:wrap;align-items:center;gap:10px;margin:12px 0}
.u402-example-cell,.u402[data-u402-mode="u402-ip-classify"] .u402-slot-row,.u402[data-u402-mode="u402-nat"] .u402-slot-row,.u402[data-u402-mode="u402-url-parts"] .u402-slot-row{border:2px solid var(--edge);border-top:4px solid var(--teach-memory);border-radius:10px;background:var(--panel);padding:12px;min-width:0}
.u402-example-cell{display:grid;gap:8px;flex:1 1 190px;margin:10px 0}
.u402-example-value{overflow-wrap:anywhere;color:var(--text)}
.u402-example-label{color:var(--text)}
.u402-address-groups{display:flex;flex-wrap:wrap;align-items:center;gap:4px}
.u402-address-group{padding:4px 6px;border:1px solid var(--edge);border-radius:5px;background:var(--panel-hi)}
.u402-private-ranges{display:grid;gap:8px;margin-top:12px}
.u402-private-ranges code{overflow-wrap:anywhere}
.u402-example-url{display:flex;flex-wrap:wrap;gap:8px}
.u402-example-url .u402-example-cell{flex:1 1 180px}
.u402-example-arrow{font-size:20px;color:var(--text)}
@media(max-width:1060px){
  .u402-work:has(.is-packet-header){grid-template-columns:minmax(0,1fr)}
}
@media(max-width:760px){
  .u402-example-flow{display:grid;grid-template-columns:minmax(0,1fr)}
  .u402-example-flow .u402-example-cell{margin:0}
  .u402-example-arrow{justify-self:center;transform:rotate(90deg)}
  .u402-packet-demo{grid-template-columns:minmax(0,1fr);gap:12px}
  .u402-packet-demo .u402-packet-arrow{display:inline-flex}
  .u402 .u402-board.is-packet-header .u402-packet-hdr{grid-template-columns:minmax(0,1fr);gap:8px}
  .u402 .u402-board.is-packet-header .u402-packet-seq{justify-self:start}
  .u402 .u402-board.is-packet-header .u402-packet-arrow{display:inline-flex;justify-self:center;width:24px;height:24px;transform:rotate(90deg)}
}
`;

function ensureU402Styles(){
  if(typeof document==='undefined'||!document.head||document.getElementById?.('u402-extra-styles'))return;
  const style=document.createElement('style');
  style.id='u402-extra-styles';
  style.textContent=U402_EXTRA_CSS;
  document.head.append(style);
}

// 僅供封包貼圖小圖使用的靜態向量圖示白名單，與判分無關；不將題目文字當 HTML 插入。
export const STICKER_ICONS=Object.freeze({
  fish:['魚貼圖','<path d="M22 60q35-32 76-12l24-14-8 26 8 26-24-14q-41 20-76-12Z"/><circle cx="48" cy="56" r="4"/>'],
  yarn:['毛線球貼圖','<circle cx="70" cy="60" r="32"/><path d="M46 44q24 14 48-2M42 62q28 12 56-4M48 80q24 10 44-4M100 72q18 14 34 4"/>'],
  paw:['貓掌貼圖','<ellipse cx="70" cy="72" rx="22" ry="17"/><circle cx="44" cy="46" r="8"/><circle cx="62" cy="36" r="8"/><circle cx="80" cy="36" r="8"/><circle cx="96" cy="48" r="8"/>'],
  pudding:['布丁貼圖','<path d="M42 86h56l-10-42H52Z"/><path d="M52 44h36l4 10H48Z"/><path d="M34 92h72"/>'],
  coffee:['咖啡杯貼圖','<path d="M42 44h52v32a18 18 0 0 1-18 18H60a18 18 0 0 1-18-18Z"/><path d="M94 50h12a10 10 0 0 1 0 20H94"/><path d="M56 26q6 8 0 14M72 24q6 8 0 14"/>'],
  bell:['鈴鐺貼圖','<path d="M70 28a22 22 0 0 1 22 22v22l10 10H38l10-10V50a22 22 0 0 1 22-22Z"/><circle cx="70" cy="90" r="7"/>'],
  star:['星星貼圖','<path d="m70 22 13 27 30 4-22 21 5 30-26-14-26 14 5-30-22-21 30-4Z"/>']
});

function stickerGraphic(kind){
  const data=STICKER_ICONS[kind];
  if(!data)return null;
  const svg=shape('svg',{viewBox:'0 0 140 120',class:'u402-sticker','aria-hidden':'true'});
  const group=shape('g',{class:'u402-sticker-strokes'});
  group.innerHTML=data[1];
  svg.append(group);
  return svg;
}

const isPlainObject=value=>!!value&&typeof value==='object'&&!Array.isArray(value);

function normalizeCard(card){
  if(typeof card==='string')return {id:card,label:card,header:'',parts:null,labelParts:null,icon:'',mono:false,wide:false,nowrap:false,kind:'',ariaLabel:''};
  return {
    id:String(card.id),
    label:String(card.label??card.text??card.id),
    header:card.header?String(card.header):'',
    parts:Array.isArray(card.parts)?card.parts:null,
    labelParts:Array.isArray(card.labelParts)?card.labelParts:null,
    icon:card.icon?String(card.icon):'',
    mono:Boolean(card.mono),
    wide:Boolean(card.wide||card.kind==='ipv6'),
    nowrap:Boolean(card.nowrap),
    kind:card.kind?String(card.kind):'',
    ariaLabel:card.ariaLabel?String(card.ariaLabel):''
  };
}

function normalizeSlot(slot){
  const multi=Boolean(slot.multi)||(slot.capacity!==undefined&&slot.capacity>1);
  return {
    id:String(slot.id),
    label:String(slot.label??slot.id),
    inlinePrompt:slot.inlinePrompt?String(slot.inlinePrompt):'',
    inlineMono:Boolean(slot.inlineMono),
    description:slot.description?String(slot.description):'',
    capacity:multi?(Number.isFinite(slot.capacity)?Math.max(2,slot.capacity):Infinity):1,
    multi,
    mono:Boolean(slot.mono),
    emptyText:slot.emptyText?String(slot.emptyText):(multi?'點此框放入卡片':'尚未放卡')
  };
}

function normalizeSpec(raw){
  if(!isPlainObject(raw)||!Array.isArray(raw.steps)||raw.steps.length<1||raw.steps.length>2){
    throw Object.assign(Error('u402_invalid_spec'),{code:'renderer-pending'});
  }
  const poolMode=raw.poolMode==='shared'?'shared':'independent';
  const sharedCards=poolMode==='shared'?(raw.cards||[]).map(normalizeCard):[];
  const steps=raw.steps.map((step,index)=>{
    if(!isPlainObject(step)||!Array.isArray(step.slots)||!step.slots.length){
      throw Object.assign(Error('u402_invalid_step'),{code:'renderer-pending'});
    }
    const id=String(step.id??'step'+(index+1));
    return {
      id,
      title:step.title!==undefined?String(step.title):(raw.steps.length>1?`第 ${index+1} 步`:''),
      prompt:step.prompt?String(step.prompt):'',
      layout:step.layout?String(step.layout):'stack',
      poolTitle:step.poolTitle?String(step.poolTitle):'卡片庫',
      cards:poolMode==='independent'?(step.cards||[]).map(normalizeCard):[],
      slots:step.slots.map(normalizeSlot),
      requireAllCards:Boolean(step.requireAllCards),
      locked:Boolean(step.locked),
      status:step.status==='correct'||step.status==='error'?step.status:null,
      feedback:step.feedback?String(step.feedback):'',
      aux:step.aux||null,
      auxPosition:step.auxPosition||'before-board',
      renderAux:typeof step.renderAux==='function'?step.renderAux:null
    };
  });
  return {
    mode:raw.mode?String(raw.mode):'u402-board',
    layout:raw.layout?String(raw.layout):'',
    intro:raw.intro?String(raw.intro):'',
    poolMode,
    poolTitle:raw.poolTitle?String(raw.poolTitle):'卡片庫',
    cards:sharedCards,
    requireAllCards:Boolean(raw.requireAllCards),
    contextBlocks:Array.isArray(raw.contextBlocks)?raw.contextBlocks:[],
    steps,
    onChange:typeof raw.onChange==='function'?raw.onChange:null,
    serializeAnswer:typeof raw.serializeAnswer==='function'?raw.serializeAnswer:null,
    parseDraft:typeof raw.parseDraft==='function'?raw.parseDraft:null,
    formatSolution:typeof raw.formatSolution==='function'?raw.formatSolution:null
  };
}

// 範例與作答共用相同框線、標籤位置；例子獨立於題目資料與判分。
function exampleCell(label,value){
  const cell=el('div',undefined,'u402-example-cell u402-slot-row');
  cell.append(el('span',label,'u402-slot-label'),el('code',value,'u402-example-value u402-mono'));
  return cell;
}
function exampleFlow(host,cells){
  const flow=el('div',undefined,'u402-example-flow');
  cells.forEach(([label,value],i)=>{
    if(i)flow.append(el('span','→','u402-example-arrow'));
    flow.append(exampleCell(label,value));
  });
  host.append(flow);
}

function renderContextBlock(host,block){
  if(!block||typeof block!=='object')return;
  if(block.type==='url-bar'){
    const bar=el('div',undefined,'u402-context-card u402-url-bar');
    bar.append(el('span',block.label||'網址列','u402-url-label'),el('code',String(block.url||''),'u402-url-value'));
    host.append(bar);
    return;
  }
  const box=el('section',undefined,'u402-context-card'+(block.className?' '+block.className:''));
  if(block.title)box.append(el('h3',block.title,'u402-context-title'));
  if(block.type==='packet-example'){
    box.classList.add('u402-packet-example-card');
    const demo=el('div',undefined,'u402-packet-demo');
    const frame=el('div',undefined,'u402-packet-frame');
    frame.setAttribute('role','group');
    frame.setAttribute('aria-label',block.ariaLabel||'範例封包');
    const hdr=el('div',undefined,'u402-packet-hdr');
    const arrow=el('span','→','u402-packet-arrow');
    arrow.setAttribute('aria-hidden','true');
    hdr.append(
      el('span',block.seq||'3/5','u402-packet-seq u402-mono'),
      el('span',block.src||'198.51.100.7','u402-packet-addr is-src u402-mono u402-ip'),
      arrow,
      el('span',block.dst||'203.0.113.42','u402-packet-addr is-dst u402-mono u402-ip')
    );
    const body=el('div',undefined,'u402-packet-body');
    const icon=stickerGraphic(block.icon||'paw');
    if(icon)body.append(icon);
    body.append(el('span',block.bodyText||'內容：貼圖片段','u402-packet-body-text'));
    frame.append(hdr,body);
    const tags=el('ul',undefined,'u402-packet-tags');
    for(const tag of block.tags||[]){
      const li=el('li',undefined,'u402-packet-tag-item');
      li.append(
        el('span',tag.key,'u402-packet-tag'+(tag.cls?' '+tag.cls:'')+(tag.mono?' u402-mono':'')),
        el('span',tag.text,'u402-packet-tag-text')
      );
      tags.append(li);
    }
    demo.append(frame,tags);
    box.append(demo);
  }else if(block.type==='ip-example'){
    box.classList.add('u402-ip-example');
    for(const [label,groups,separator,note] of [
      ['IPv4（第 4 版）',block.ipv4.split('.'),'.','4 組，每組 0～255'],
      ['IPv6（第 6 版）',block.ipv6.split(':'),':','這裡用完整 8 組；每組 4 字，只能用 0～9、a～f（十六進位，a～f 代表 10～15）']
    ]){
      const row=el('div',undefined,'u402-example-cell u402-slot-row');
      row.append(el('span',label,'u402-slot-label'));
      const address=el('div',undefined,'u402-address-groups u402-mono');
      groups.forEach((g,i)=>{if(i)address.append(el('span',separator));address.append(el('span',g,'u402-address-group'));});
      row.append(address,el('span',note,'u402-example-label'));box.append(row);
    }
    const ranges=el('div',undefined,'u402-private-ranges');
    ranges.append(el('strong','IPv4 私有範圍：只在內部網路使用'));
    for(const range of ['10.0.0.0 ～ 10.255.255.255','172.16.0.0 ～ 172.31.255.255','192.168.0.0 ～ 192.168.255.255'])ranges.append(el('code',range,'u402-mono'));
    box.append(ranges,el('p','你先檢查寫法，再看範圍；題目裡寫法正確、又不在這三段的 IPv4，歸到公開位址。','u402-context-line'));
  }else if(block.type==='nat-example'){
    box.classList.add('u402-nat-example');
    exampleFlow(box,[['範例裝置・私有位址',block.privateIp],['路由器・公開位址',block.publicIp],['外部網站',block.remoteIp]]);
    const table=el('table',undefined,'u402-table u402-nat-table');
    table.append(el('caption','範例轉接表'));
    const head=el('tr');head.append(el('th','轉接號'),el('th','裝置私有位址'));
    const body=el('tr');body.append(el('td',block.port,'u402-mono'),el('td',block.privateIp,'u402-mono'));
    table.append(head,body);box.append(table);
    exampleFlow(box,[['回覆帶回轉接號',block.port],['查表後交給裝置',block.privateIp]]);
    box.append(el('p','你往外送資料時，路由器會記下轉接號和裝置的對應；回覆回來就照表轉交。','u402-context-line'));
  }else if(block.type==='url-example'){
    box.classList.add('u402-url-example');
    const parts=el('div',undefined,'u402-example-url');
    for(const [label,value,note] of [
      ['① 協定',block.proto||'http://','怎麼拿網頁・到 :// 為止'],
      ['② 網域名稱','library.example.test','哪台主機・到下一個 / 之前'],
      ['③ 路徑','/books','哪一頁・到 ? 之前'],
      ['④ 參數','?tag=cat','額外資料・從 ? 到最後']
    ]){
      const cell=exampleCell(label,value);cell.append(el('span',note,'u402-example-label'));parts.append(cell);
    }
    box.append(parts,el('p','你從左到右讀，四格接起來就是完整網址。','u402-context-line'));
  }else if(block.type==='rule'||block.type==='note'){
    for(const line of block.paragraphs||[])box.append(el('p',line,'u402-context-line'));
    if(Array.isArray(block.items)&&block.items.length){
      const list=el('ul',undefined,'u402-rule-list');
      for(const item of block.items)list.append(el('li',item));
      box.append(list);
    }
  }else if(block.type==='data-card'){
    box.classList.add('u402-data-card');
    if(block.text)box.append(el('p',block.text,'u402-context-line'));
    if(Array.isArray(block.rows)&&block.rows.length){
      const list=el('dl',undefined,'u402-kv-list');
      for(const row of block.rows){
        const item=el('div',undefined,'u402-kv-row');
        const dt=el('dt',row.label);
        const dd=el('dd',row.value,row.mono?'u402-mono':'');
        item.append(dt,dd);
        list.append(item);
      }
      box.append(list);
    }
    for(const p of block.notes||[])box.append(el('p',p,'u402-context-line'));
  }else if(block.type==='topology'){
    box.classList.add('u402-topology');
    const grid=el('div',undefined,'u402-topology-grid');
    const local=el('div',undefined,'u402-topo-col');
    local.append(el('h4',block.localTitle||'店裡裝置'));
    const devs=el('ul',undefined,'u402-topo-devices');
    for(const dev of block.devices||[]){
      const li=el('li');
      li.append(el('span',dev.name+' '),el('code',dev.address,'u402-mono'));
      devs.append(li);
    }
    local.append(devs);
    const router=el('div',undefined,'u402-topo-col u402-topo-mid');
    router.append(el('h4',block.routerTitle||'路由器（總機）'));
    const rp=el('p');
    rp.append(el('span','公開位址 '),el('code',block.routerAddress||'','u402-mono u402-ip'));
    router.append(rp);
    const remote=el('div',undefined,'u402-topo-col');
    remote.append(el('h4',block.remoteTitle||'外送平台'),el('code',block.remoteAddress||'','u402-mono u402-ip'));
    grid.append(local,router,remote);
    box.append(grid);
    for(const line of block.notes||[])box.append(el('p',line,'u402-context-line'));
  }else if(block.type==='dns-panel'){
    box.classList.add('u402-dns-panel');
    const head=el('p',undefined,'u402-dns-server');
    head.append(el('span',block.serverLabel||'查號台（網域名稱伺服器）　它自己的位址：'),el('code',block.serverAddress||'','u402-mono'));
    box.append(head);
    const columns=el('div',undefined,'u402-dns-columns');
    const tableWrap=el('div',undefined,'u402-table-scroll');
    const tbl=el('table',undefined,'u402-table');
    const cap=el('caption',block.tableTitle||'查號紀錄表');
    const thead=el('thead'),hr=el('tr');
    hr.append(el('th','網域名稱'),el('th','網路位址'));
    thead.append(hr);
    const tbody=el('tbody');
    for(const [domain,ip] of block.records||[]){
      const tr=el('tr');
      tr.append(el('td',domain,'u402-mono'),el('td',ip,'u402-mono'));
      tbody.append(tr);
    }
    tbl.append(cap,thead,tbody);
    tableWrap.append(tbl);
    columns.append(tableWrap);
    if(Array.isArray(block.legend)&&block.legend.length){
      const legend=el('aside',undefined,'u402-code-legend');
      legend.append(el('h4',block.legendTitle||'小代碼表'));
      for(const line of block.legend)legend.append(el('p',line));
      columns.append(legend);
    }
    box.append(columns);
  }
  host.append(box);
}

function renderBuiltInAux(auxHost,aux,snapshot){
  auxHost.replaceChildren();
  if(!aux)return;
  if(aux.type==='nat-table'){
    const wrap=el('div',undefined,'u402-table-scroll u402-nat-wrap');
    const tbl=el('table',undefined,'u402-table u402-nat-table');
    tbl.append(el('caption',aux.title||'轉接表'));
    const thead=el('thead'),hr=el('tr');
    hr.append(el('th','轉接號'),el('th','私有位址'));
    thead.append(hr);
    const tbody=el('tbody');
    const liveCard=snapshot.getCard(snapshot.getSlotValue(aux.sourceStepId,aux.sourceSlotId),aux.sourceStepId);
    for(const row of aux.rows||[]){
      const tr=el('tr');
      const portCell=el('td',String(row.port),'u402-mono');
      const addrCell=el('td',undefined,'u402-mono');
      if(row.dynamic){
        tr.classList.add('is-live-row');
        addrCell.dataset.u402NatLive='true';
        addrCell.textContent=liveCard?liveCard.label:(aux.emptyLabel||'（第 1 步尚未填入）');
        if(!liveCard)addrCell.classList.add('is-empty');
      }else{
        addrCell.textContent=String(row.address||'');
      }
      tr.append(portCell,addrCell);
      tbody.append(tr);
    }
    tbl.append(thead,tbody);
    wrap.append(tbl);
    auxHost.append(wrap);
  }
}

function renderInlineParts(target,parts){
  for(const part of parts){
    const cls=part.cls||(part.nowrap?(part.mono?'u402-mono u402-ip':'u402-ip'):part.mono?'u402-mono':'');
    target.append(el('span',part.text,cls||undefined));
  }
}

function renderCardContent(target,card){
  if(card.parts){
    const header=el('span',undefined,'u402-card-header u402-mono');
    renderInlineParts(header,card.parts);
    target.append(header);
  }else if(card.header){
    const header=el('span',card.header,'u402-card-header u402-mono');
    target.append(header);
  }
  const icon=card.icon?stickerGraphic(card.icon):null;
  if(icon)target.append(icon);
  if(card.labelParts){
    const text=el('span',undefined,'u402-card-text'+(card.mono?' u402-mono':'')+(card.wide?' is-wide':''));
    renderInlineParts(text,card.labelParts);
    target.append(text);
  }else if(card.label){
    const text=el('span',card.label,'u402-card-text'+(card.mono?' u402-mono':'')+(card.wide?' is-wide':'')+(card.nowrap?' u402-ip':''));
    target.append(text);
  }
}

const cardAriaText=card=>card.ariaLabel||[card.header,card.label].filter(Boolean).join(' ')||card.id;

/**
 * 掛載 u4-02 共用點卡放框元件。
 * 支援 1 或 2 步、獨立或共用卡池、單格（capacity 1）與多卡框、單步鎖定與 onChange 即時聯動。
 */
export function mountU402Board(host,rawSpec,api={}){
  ensureU402Styles();
  const spec=normalizeSpec(rawSpec);
  const changed=typeof api.changed==='function'?api.changed:()=>{};
  const onChange=typeof api.onChange==='function'?api.onChange:spec.onChange;

  const root=el('section',undefined,'u402'+(spec.layout?' u402-'+spec.layout:''));
  root.dataset.u402Mode=spec.mode;
  root.dataset.u402PoolMode=spec.poolMode;
  host.append(root);

  if(spec.intro){
    const intro=el('div',undefined,'u402-intro');
    intro.append(el('p',spec.intro,'u402-note'));
    root.append(intro);
  }
  if(spec.contextBlocks.length){
    const ctx=el('div',undefined,'u402-context');
    for(const block of spec.contextBlocks)renderContextBlock(ctx,block);
    root.append(ctx);
  }

  // 內部狀態：placements[stepId][slotId] -> string[]
  const placements=new Map();
  const stepStates=new Map();
  for(const step of spec.steps){
    const slotMap=new Map();
    for(const slot of step.slots)slotMap.set(slot.id,[]);
    placements.set(step.id,slotMap);
    stepStates.set(step.id,{locked:step.locked,status:step.status,feedback:step.feedback});
  }

  let selected=null; // { poolKey, cardId }
  let frozen=false;
  let completed=false;
  let disposed=false;

  const getPoolCards=poolKey=>poolKey==='shared'?spec.cards:(spec.steps.find(s=>s.id===poolKey)?.cards||[]);
  const getCard=(cardId,stepId)=>{
    if(!cardId)return null;
    if(spec.poolMode==='shared')return spec.cards.find(c=>c.id===cardId)||null;
    if(stepId)return spec.steps.find(s=>s.id===stepId)?.cards.find(c=>c.id===cardId)||null;
    for(const step of spec.steps){
      const found=step.cards.find(c=>c.id===cardId);
      if(found)return found;
    }
    return null;
  };
  const isCardPlaced=(poolKey,cardId)=>{
    if(spec.poolMode==='shared'){
      for(const slotMap of placements.values())for(const arr of slotMap.values())if(arr.includes(cardId))return true;
      return false;
    }
    const slotMap=placements.get(poolKey);
    if(!slotMap)return false;
    for(const arr of slotMap.values())if(arr.includes(cardId))return true;
    return false;
  };
  const availableCount=poolKey=>getPoolCards(poolKey).filter(c=>!isCardPlaced(poolKey,c.id)).length;

  function snapshot(){
    const steps=spec.steps.map(s=>{
      const st=stepStates.get(s.id);
      const slotObj={};
      for(const slot of s.slots)slotObj[slot.id]=[...placements.get(s.id).get(slot.id)];
      return {id:s.id,locked:st.locked,status:st.status,slots:slotObj};
    });
    return {
      steps,
      getSlotCards(stepId,slotId){return [...(placements.get(stepId)?.get(slotId)||[])];},
      getSlotValue(stepId,slotId){return placements.get(stepId)?.get(slotId)?.[0]??null;},
      getCard
    };
  }

  function defaultAnswer(){
    return {
      steps:Object.fromEntries(spec.steps.map(s=>[
        s.id,
        Object.fromEntries(s.slots.map(slot=>{
          const arr=placements.get(s.id).get(slot.id);
          return [slot.id,slot.capacity===1?(arr[0]??null):[...arr]];
        }))
      ]))
    };
  }

  function get(){
    const snap=snapshot();
    return spec.serializeAnswer?spec.serializeAnswer(snap,spec):defaultAnswer();
  }

  // 建立卡池區（共用或每步獨立）
  const DEFAULT_NOTE='點卡片放入格子或框；放錯時點一下那張卡，或把它拖出框外，就會回到卡片庫。';
  const pools=new Map(); // poolKey -> { bank, pool, empty, selection, live, buttons: Map<cardId, HTMLButtonElement> }
  function buildBank(poolKey,title,stepLocked=false){
    const bank=el('section',undefined,'u402-bank');
    bank.dataset.u402Bank=poolKey;
    const heading=el('h3',title,'u402-bank-title');
    const selection=el('p',DEFAULT_NOTE,'u402-selection');
    const live=el('p','','u402-live u402-sr-only');
    live.setAttribute('role','status');
    live.setAttribute('aria-live','polite');
    live.setAttribute('aria-atomic','true');
    const pool=el('div',undefined,'u402-pool');
    const cards=getPoolCards(poolKey);
    if(cards.some(c=>c.wide))pool.classList.add('has-wide-cards');
    const empty=el('p','卡片都放好了。','u402-pool-empty u402-sr-only');
    empty.setAttribute('role','status');
    empty.setAttribute('aria-live','polite');
    empty.hidden=true;
    const buttons=new Map();
    for(const card of cards){
      const b=button(undefined,()=>onPoolCardClick(poolKey,card.id),'u402-card'+(card.wide?' is-wide':''));
      b.dataset.u402Card=card.id;
      b.dataset.u402OwnerStep=poolKey;
      b.setAttribute('aria-pressed','false');
      b.setAttribute('aria-label',cardAriaText(card));
      b.disabled=stepLocked;
      renderCardContent(b,card);
      pool.append(b);
      buttons.set(card.id,b);
    }
    bank.append(heading,selection,live,pool,empty);
    pools.set(poolKey,{bank,pool,empty,selection,live,buttons});
    return bank;
  }

  const stepViews=new Map(); // stepId -> { section, feedbackEl, auxEl, board, slots: Map<slotId, { slot, row, btn, assigned }> }
  const workspace=el('div',undefined,'u402-workspace'+(spec.poolMode==='shared'?' is-shared-pool':''));
  root.append(workspace);

  if(spec.poolMode==='shared'){
    workspace.append(buildBank('shared',spec.poolTitle));
  }

  const stepsWrap=el('div',undefined,'u402-steps');
  workspace.append(stepsWrap);

  for(const step of spec.steps){
    const section=el('section',undefined,'u402-step'+(step.locked?' is-locked':''));
    section.dataset.u402Step=step.id;
    section.dataset.u402Layout=step.layout;
    if(step.title||step.prompt){
      const head=el('div',undefined,'u402-step-head');
      if(step.title)head.append(el('span',step.title,'u402-step-badge'));
      if(step.prompt)head.append(el('p',step.prompt,'u402-step-prompt'));
      section.append(head);
    }

    const feedbackEl=el('p',undefined,'u402-step-feedback');
    feedbackEl.setAttribute('role','status');
    feedbackEl.setAttribute('aria-live','polite');
    feedbackEl.hidden=true;
    section.append(feedbackEl);

    const isPacketHeader=step.aux?.type==='packet-header';
    const auxEl=el('div',undefined,'u402-step-aux');
    if((!step.aux||isPacketHeader)&&!step.renderAux)auxEl.hidden=true;

    const work=el('div',undefined,'u402-work'+(spec.poolMode==='shared'?' is-no-local-bank':''));
    if(spec.poolMode==='independent'){
      work.append(buildBank(step.id,step.poolTitle,step.locked));
    }

    const board=el('div',undefined,'u402-board'+(isPacketHeader?' is-packet-header':step.layout==='grid-2'?' is-grid-2':step.layout==='rows'?' is-rows':''));
    let slotsContainer=board;
    if(isPacketHeader){
      const count=step.aux.count||4;
      const hdr=el('div',undefined,'u402-packet-hdr');
      hdr.append(el('span',`1～${count}/${count}`,'u402-packet-seq u402-mono'));
      board.append(hdr);
      slotsContainer=hdr;
    }
    const slotMap=new Map();
    step.slots.forEach((slot,slotIndex)=>{
      if(isPacketHeader&&slotIndex===1){
        const arrow=el('span','→','u402-packet-arrow');
        arrow.setAttribute('aria-hidden','true');
        slotsContainer.append(arrow);
      }
      const packetRole=isPacketHeader?(slotIndex===0?' is-src':slotIndex===1?' is-dst':''):'';
      const row=el('div',undefined,'u402-slot-row'+(slot.multi?' is-multi':' is-single')+packetRole);
      row.dataset.u402Slot=slot.id;

      if(slot.inlinePrompt)row.append(el('p',slot.inlinePrompt,'u402-slot-inline'+(slot.inlineMono?' u402-mono u402-url-inline':'')));
      const header=el('div',undefined,'u402-slot-header');
      header.append(el('span',slot.label,'u402-slot-label'));
      if(slot.description)header.append(el('p',slot.description,'u402-slot-desc'));
      row.append(header);

      const control=el('div',undefined,'u402-slot-control');
      const slotBtn=button('',()=>onSlotBtnClick(step.id,slot.id),'u402-slot-btn');
      slotBtn.dataset.u402SlotBtn=slot.id;
      slotBtn.dataset.u402OwnerStep=step.id;
      control.append(slotBtn);

      let assigned=null;
      if(slot.multi){
        assigned=el('div',undefined,'u402-assigned');
        control.append(assigned);
      }
      row.append(control);
      slotsContainer.append(row);
      slotMap.set(slot.id,{slot,row,control,btn:slotBtn,assigned});
    });
    if(isPacketHeader){
      const count=step.aux.count||4;
      const body=el('div',undefined,'u402-packet-body');
      const icon=stickerGraphic(step.aux.icon||'star');
      if(icon)body.append(icon);
      body.append(el('span',step.aux.bodyText||`內容：店長的貼圖（共 ${count} 包）`,'u402-packet-body-text'));
      board.append(body);
    }
    work.append(board);

    if(step.auxPosition==='before-work'){
      section.append(auxEl,work);
    }else if(step.auxPosition==='after-board'){
      section.append(work,auxEl);
    }else{
      // before-board：在 work 內但位於 board 上方，或獨立置於 work 前
      section.append(auxEl,work);
    }

    stepsWrap.append(section);
    stepViews.set(step.id,{step,section,feedbackEl,auxEl,board,slots:slotMap});
  }

  const poolNotes=new Map(); // poolKey -> string
  function setLiveNote(poolKey,text){
    poolNotes.set(poolKey,text);
    const view=pools.get(poolKey);
    if(view)view.live.textContent=text;
  }

  function onPoolCardClick(poolKey,cardId){
    if(frozen)return;
    if(poolKey!=='shared'&&stepStates.get(poolKey)?.locked)return;
    if(isCardPlaced(poolKey,cardId))return;
    const same=selected&&selected.poolKey===poolKey&&selected.cardId===cardId;
    selected=same?null:{poolKey,cardId};
    const card=getCard(cardId,poolKey==='shared'?undefined:poolKey);
    poolNotes.set(poolKey,selected?`已選取「${cardAriaText(card)}」，請點要放入的格子或框；再點一次可取消選取。`:'已取消選取。');
    draw({action:'select',poolKey,cardId});
  }

  function onSlotBtnClick(stepId,slotId){
    if(frozen||stepStates.get(stepId)?.locked)return;
    const slot=spec.steps.find(s=>s.id===stepId)?.slots.find(x=>x.id===slotId);
    if(!slot)return;
    const list=placements.get(stepId).get(slotId);
    if(selected){
      if(spec.poolMode==='independent'&&selected.poolKey!==stepId){
        setLiveNote(selected.poolKey,'這張卡屬於其他步驟，請選本步驟的卡片。');
        return;
      }
      placeCard(stepId,slotId,selected.cardId);
      return;
    }
    if(slot.capacity===1&&list.length>0){
      returnCard(stepId,slotId,list[0]);
      return;
    }
    const poolKey=spec.poolMode==='shared'?'shared':stepId;
    setLiveNote(poolKey,'請先點選一張卡片，再點此格放入。');
  }

  function placeCard(stepId,slotId,cardId){
    const slot=spec.steps.find(s=>s.id===stepId)?.slots.find(x=>x.id===slotId);
    if(!slot)return false;
    const poolKey=spec.poolMode==='shared'?'shared':stepId;
    const list=placements.get(stepId).get(slotId);
    if(slot.capacity>1&&list.length>=slot.capacity)return false;
    if(slot.capacity===1){
      placements.get(stepId).set(slotId,[cardId]);
    }else{
      list.push(cardId);
    }
    selected=null;
    const card=getCard(cardId,stepId);
    poolNotes.set(poolKey,`已放入「${cardAriaText(card)}」到「${slot.label}」。`);
    draw({action:'place',stepId,slotId,cardId,poolKey});
    notifyAll();
    return true;
  }

  function returnCard(stepId,slotId,cardId){
    if(frozen||stepStates.get(stepId)?.locked)return false;
    const list=placements.get(stepId).get(slotId);
    const index=list.indexOf(cardId);
    if(index<0)return false;
    list.splice(index,1);
    selected=null;
    const poolKey=spec.poolMode==='shared'?'shared':stepId;
    const card=getCard(cardId,stepId);
    poolNotes.set(poolKey,`已取回「${cardAriaText(card)}」到卡片庫。`);
    draw({action:'return',stepId,slotId,cardId,poolKey});
    notifyAll();
    return true;
  }

  function notifyAll(){
    const snap=snapshot();
    onChange?.(snap,{get});
    changed();
  }

  function draw(meta={}){
    if(disposed)return;
    const active=typeof document!=='undefined'?document.activeElement:null;
    const activeInfo=active?{
      el:active,
      cardId:active.dataset?.u402Card||null,
      placedId:active.dataset?.u402Placed||null,
      slotBtnId:active.dataset?.u402SlotBtn||null,
      stepKey:active.dataset?.u402OwnerStep||null
    }:null;

    // 1. 更新卡池狀態
    const allStepsLocked=spec.steps.every(s=>stepStates.get(s.id).locked);
    for(const [poolKey,view] of pools){
      const stepLocked=poolKey==='shared'?allStepsLocked:Boolean(stepStates.get(poolKey)?.locked);
      const cards=getPoolCards(poolKey);
      let visible=0;
      for(const card of cards){
        const btn=view.buttons.get(card.id);
        const placed=isCardPlaced(poolKey,card.id);
        const pressed=Boolean(selected&&selected.poolKey===poolKey&&selected.cardId===card.id);
        btn.hidden=placed;
        btn.disabled=frozen||stepLocked;
        btn.setAttribute('aria-pressed',String(pressed));
        if(!placed)visible++;
      }
      view.empty.hidden=visible>0;
      view.selection.textContent=DEFAULT_NOTE;
      view.live.textContent=poolNotes.get(poolKey)||'';
    }

    // 2. 更新每一步的框格、鎖定與回饋
    const snap=snapshot();
    for(const step of spec.steps){
      const view=stepViews.get(step.id);
      const st=stepStates.get(step.id);
      const stepLocked=frozen||st.locked;
      view.section.classList.toggle('is-locked',st.locked);
      view.section.classList.toggle('is-step-correct',st.status==='correct');
      view.section.classList.toggle('is-step-error',st.status==='error');
      if(st.locked)view.section.dataset.u402Locked='true';
      else delete view.section.dataset.u402Locked;

      if(st.feedback){
        view.feedbackEl.textContent=st.feedback;
        view.feedbackEl.hidden=false;
        view.feedbackEl.className='u402-step-feedback'+(st.status==='correct'?' is-correct':st.status==='error'?' is-error':'');
      }else{
        view.feedbackEl.textContent='';
        view.feedbackEl.hidden=true;
        view.feedbackEl.className='u402-step-feedback';
      }

      if(step.renderAux){
        step.renderAux(view.auxEl,snap,spec);
        view.auxEl.hidden=view.auxEl.childNodes.length===0;
      }else if(step.aux&&step.aux.type!=='packet-header'){
        renderBuiltInAux(view.auxEl,step.aux,snap);
        view.auxEl.hidden=view.auxEl.childNodes.length===0;
      }

      for(const [slotId,slotView] of view.slots){
        const {slot,btn,assigned}=slotView;
        const list=placements.get(step.id).get(slotId);
        btn.disabled=stepLocked;
        btn.replaceChildren();

        if(slot.capacity===1){
          const cardId=list[0]??null;
          const card=cardId?getCard(cardId,step.id):null;
          btn.classList.toggle('has-card',Boolean(card));
          if(card){
            btn.dataset.u402Placed=card.id;
            renderCardContent(btn,card);
            const actionHint=stepLocked?'':'，點選可取回';
            btn.setAttribute('aria-label',`${slot.label}：已放「${cardAriaText(card)}」${actionHint}`);
          }else{
            delete btn.dataset.u402Placed;
            btn.append(el('span',slot.emptyText,'u402-slot-placeholder'));
            btn.setAttribute('aria-label',`${slot.label}：${slot.emptyText}`);
          }
        }else{
          btn.classList.toggle('has-card',list.length>0);
          btn.append(el('span',slot.emptyText,'u402-slot-placeholder'));
          btn.setAttribute('aria-label',`${slot.label}（可放多張，目前 ${list.length} 張）`);
          // 只在卡片庫選取／取消時，保留框內卡片的焦點和訂正提示。
          if(meta.action==='select'||meta.action==='escape')continue;
          assigned.replaceChildren();
          for(const cardId of list){
            const card=getCard(cardId,step.id);
            if(!card)continue;
            const chip=button(undefined,()=>returnCard(step.id,slotId,cardId),'u402-placed'+(card.wide?' is-wide':''));
            chip.dataset.u402Placed=card.id;
            chip.dataset.u402OwnerSlot=slotId;
            chip.dataset.u402OwnerStep=step.id;
            chip.disabled=stepLocked;
            renderCardContent(chip,card);
            chip.append(el('span','×','u402-placed-remove'));
            chip.setAttribute('aria-label','取回：'+cardAriaText(card));
            assigned.append(chip);
          }
        }
      }
    }

    // 3. 鍵盤焦點移交：避免卡片離池或退回重建時失焦
    if(activeInfo){
      if(meta.action==='return'&&meta.cardId&&activeInfo.stepKey===meta.stepId&&(activeInfo.placedId===meta.cardId||activeInfo.slotBtnId===meta.slotId)){
        const targetPool=pools.get(meta.poolKey)?.buttons.get(meta.cardId);
        if(targetPool&&!targetPool.hidden&&!targetPool.disabled)targetPool.focus?.();
      }else if(meta.action==='place'&&activeInfo.cardId===meta.cardId){
        const stepView=stepViews.get(meta.stepId);
        const slotView=stepView?.slots.get(meta.slotId);
        const placedBtn=slotView?.assigned?.querySelector(`[data-u402-placed="${meta.cardId}"]`)||slotView?.btn;
        if(placedBtn&&!placedBtn.disabled)placedBtn.focus?.();
      }else if(meta.action==='lock'&&meta.stepId){
        const lockedView=stepViews.get(meta.stepId);
        if(activeInfo.el&&lockedView?.section.contains?.(activeInfo.el)){
          const fallback=root.querySelector('button:not(:disabled)')||lockedView.feedbackEl;
          if(fallback===lockedView.feedbackEl)fallback.tabIndex=-1;
          fallback?.focus?.();
        }
      }
    }
  }

  const stopDrag=mountCardDrag(root,{
    source:hit=>hit.closest?.('[data-u402-card],[data-u402-placed]'),
    target(hit,source){
      if(frozen||source.disabled)return null;
      const poolKey=source.dataset.u402OwnerStep;
      const row=hit&&root.contains(hit)?hit.closest('[data-u402-slot]'):null;
      // 卡片庫可能捲出畫面；已放入的卡拖到格子以外的任何地方都算取回。
      if(!row&&source.dataset.u402Placed)return pools.get(spec.poolMode==='shared'?'shared':poolKey)?.bank||null;
      const stepId=row?.closest('[data-u402-step]')?.dataset.u402Step;
      if(!row||stepStates.get(stepId)?.locked||spec.poolMode==='independent'&&poolKey!==stepId)return null;
      const view=stepViews.get(stepId)?.slots.get(row.dataset.u402Slot);
      if(!view||view.btn.disabled||source===view.btn||source.dataset.u402OwnerSlot===row.dataset.u402Slot&&source.dataset.u402OwnerStep===stepId)return null;
      const list=placements.get(stepId).get(view.slot.id);
      if(view.slot.capacity>1&&list.length>=view.slot.capacity)return null;
      return row;
    },
    drop(source,target){
      const cardId=source.dataset.u402Card||source.dataset.u402Placed;
      if(source.dataset.u402Placed){
        const stepId=source.dataset.u402OwnerStep,slotId=source.dataset.u402OwnerSlot||source.dataset.u402SlotBtn;
        if(!returnCard(stepId,slotId,cardId))return;
      }
      if(target.classList.contains('u402-bank'))return;
      const stepId=target.closest('[data-u402-step]').dataset.u402Step;
      selected=null;
      placeCard(stepId,target.dataset.u402Slot,cardId);
    }
  });

  // 初始繪製與動態欄位首次同步（不誤觸 api.changed）
  draw();
  onChange?.(snapshot(),{get});

  root.onkeydown=e=>{
    if(e.key==='Escape'&&selected&&!frozen){
      const prevPool=selected.poolKey,prevCard=selected.cardId;
      selected=null;
      poolNotes.set(prevPool,'已取消選取。');
      draw({action:'escape',poolKey:prevPool});
      pools.get(prevPool)?.buttons.get(prevCard)?.focus?.();
    }
  };

  function resolveStepId(stepIdOrIndex){
    if(typeof stepIdOrIndex==='number')return spec.steps[stepIdOrIndex]?.id??null;
    const id=String(stepIdOrIndex);
    return spec.steps.some(s=>s.id===id)?id:null;
  }

  function applyPlacements(parsed){
    if(!parsed||!isPlainObject(parsed.steps))return false;
    const next=new Map();
    const seenShared=new Set();
    for(const step of spec.steps){
      const rawStep=parsed.steps[step.id];
      if(!isPlainObject(rawStep))return false;
      const stepSlotIds=new Set(step.slots.map(s=>s.id));
      for(const k of Object.keys(rawStep))if(!stepSlotIds.has(k))return false;
      const slotMap=new Map();
      const seenStep=new Set();
      for(const slot of step.slots){
        const rawVal=rawStep[slot.id];
        let ids;
        if(slot.capacity===1){
          if(rawVal===null||rawVal===undefined)ids=[];
          else if(typeof rawVal==='string')ids=[rawVal];
          else return false;
        }else{
          if(!Array.isArray(rawVal)||rawVal.some(v=>typeof v!=='string')||rawVal.length>slot.capacity)return false;
          ids=[...rawVal];
        }
        for(const id of ids){
          if(!getCard(id,step.id))return false;
          if(spec.poolMode==='shared'){
            if(seenShared.has(id))return false;
            seenShared.add(id);
          }else{
            if(seenStep.has(id))return false;
            seenStep.add(id);
          }
        }
        slotMap.set(slot.id,ids);
      }
      next.set(step.id,slotMap);
    }
    for(const [stepId,slotMap] of next)placements.set(stepId,slotMap);
    selected=null;
    poolNotes.clear();
    draw({action:'restore'});
    onChange?.(snapshot(),{get});
    return true;
  }

  function draft(){
    const base=get();
    const hasStepState=spec.steps.some(s=>{
      const st=stepStates.get(s.id);
      return st.locked||st.status||st.feedback;
    });
    if(!hasStepState||!isPlainObject(base))return base;
    return {
      ...base,
      lockedSteps:spec.steps.map(s=>Boolean(stepStates.get(s.id).locked)),
      stepFeedback:spec.steps.map(s=>String(stepStates.get(s.id).feedback||''))
    };
  }

  function validStepMeta(value){
    if(Object.hasOwn(value,'lockedSteps')){
      if(!Array.isArray(value.lockedSteps)||value.lockedSteps.length!==spec.steps.length||value.lockedSteps.some(v=>typeof v!=='boolean'))return false;
    }
    if(Object.hasOwn(value,'stepFeedback')){
      if(!Array.isArray(value.stepFeedback)||value.stepFeedback.length!==spec.steps.length||value.stepFeedback.some(v=>typeof v!=='string'))return false;
    }
    if(Object.hasOwn(value,'sentValue')&&typeof value.sentValue!=='string')return false;
    return true;
  }

  function restoreDraft(value){
    if(!isPlainObject(value)||!validStepMeta(value))return false;
    if(spec.parseDraft){
      const parsed=spec.parseDraft(value,spec);
      if(!applyPlacements(parsed))return false;
    }else{
      if(!isPlainObject(value.steps))return false;
      for(const k of Object.keys(value.steps))if(!spec.steps.some(s=>s.id===k))return false;
      for(const step of spec.steps)if(!Object.hasOwn(value.steps,step.id))return false;
      if(!applyPlacements(value))return false;
    }
    if(Object.hasOwn(value,'lockedSteps')||Object.hasOwn(value,'stepFeedback')){
      spec.steps.forEach((step,idx)=>{
        const locked=Array.isArray(value.lockedSteps)?value.lockedSteps[idx]:false;
        const msg=Array.isArray(value.stepFeedback)?value.stepFeedback[idx]:'';
        const status=locked?'correct':(msg?'error':null);
        stepStates.set(step.id,{locked,status,feedback:locked?(msg||`第 ${idx+1} 步正確。`):msg});
      });
      draw({action:'restore'});
    }
    return true;
  }

  function applyTeacherSolution(solution){
    const parsed=spec.formatSolution?spec.formatSolution(solution,spec):(spec.parseDraft?spec.parseDraft(solution,spec):solution);
    if(!parsed)return false;
    for(const step of spec.steps){
      stepStates.set(step.id,{locked:false,status:null,feedback:''});
    }
    return applyPlacements(parsed);
  }

  function setStepState(stepIdOrIndex,{locked,status,message}={}){
    const stepId=resolveStepId(stepIdOrIndex);
    if(!stepId)return false;
    const prev=stepStates.get(stepId);
    const nextLocked=locked!==undefined?Boolean(locked):prev.locked;
    const nextStatus=status!==undefined?(status==='correct'||status==='error'?status:null):prev.status;
    const nextMsg=message!==undefined?String(message):prev.feedback;
    stepStates.set(stepId,{locked:nextLocked,status:nextStatus,feedback:nextMsg});
    if(nextLocked){
      const allLocked=spec.steps.every(s=>stepStates.get(s.id).locked);
      if(selected&&(selected.poolKey===stepId||(selected.poolKey==='shared'&&allLocked)))selected=null;
    }
    draw({action:nextLocked?'lock':'unlock',stepId});
    return true;
  }

  function applyStepResults(results,expectedJson){
    if(!Array.isArray(results))return false;
    if(expectedJson!==undefined&&JSON.stringify(get())!==expectedJson)return false;
    let ok=true;
    results.forEach((item,index)=>{
      if(!item)return;
      const target=item.id!==undefined?item.id:index;
      if(!setStepState(target,item))ok=false;
    });
    return ok;
  }

  function ready(){
    for(const step of spec.steps){
      for(const slot of step.slots){
        if(slot.capacity===1&&placements.get(step.id).get(slot.id).length===0)return false;
      }
      if(spec.poolMode==='independent'&&step.requireAllCards&&availableCount(step.id)>0)return false;
    }
    if(spec.poolMode==='shared'&&spec.requireAllCards&&availableCount('shared')>0)return false;
    return true;
  }

  function readyReason(){
    for(const step of spec.steps){
      for(const slot of step.slots){
        if(slot.capacity===1&&placements.get(step.id).get(slot.id).length===0)return '還有格子是空的。';
      }
    }
    if(spec.poolMode==='shared'&&spec.requireAllCards&&availableCount('shared')>0)return '還有卡片沒放進框。';
    for(const step of spec.steps){
      if(spec.poolMode==='independent'&&step.requireAllCards&&availableCount(step.id)>0)return '還有卡片沒放進框。';
    }
    return '';
  }

  function fields(){
    const list=[];
    for(const step of spec.steps){
      const locked=stepStates.get(step.id).locked;
      const view=stepViews.get(step.id);
      for(const slot of step.slots){
        if(slot.capacity!==1)continue;
        const slotView=view.slots.get(slot.id);
        const empty=placements.get(step.id).get(slot.id).length===0;
        list.push({target:slotView.btn,reason:!locked&&empty?'這個格子還是空的。':''});
      }
      if(spec.poolMode==='independent'&&step.requireAllCards&&!locked){
        const bank=pools.get(step.id).bank;
        list.push({target:bank,reason:availableCount(step.id)>0?'還有卡片沒放進框。':''});
      }
    }
    const allStepsLocked=spec.steps.every(s=>stepStates.get(s.id).locked);
    if(spec.poolMode==='shared'&&spec.requireAllCards&&!allStepsLocked){
      list.push({target:pools.get('shared').bank,reason:availableCount('shared')>0?'還有卡片沒放進框。':''});
    }
    return list;
  }

  function setFrozen(next){
    const val=Boolean(next);
    if(completed&&!val)return;
    if(frozen===val)return;
    frozen=val;
    if(frozen)selected=null;
    root.classList.toggle('is-frozen',frozen);
    if(frozen)root.dataset.u402Frozen='true';
    else delete root.dataset.u402Frozen;
    draw({action:frozen?'freeze':'unfreeze'});
  }

  function freeze(){
    setFrozen(true);
  }

  function complete(label){
    completed=true;
    frozen=true;
    selected=null;
    root.classList.add('is-frozen','is-complete');
    root.dataset.u402Frozen='true';
    for(const step of spec.steps){
      const st=stepStates.get(step.id);
      if(st)stepStates.set(step.id,{locked:st.locked,status:null,feedback:''});
    }
    draw({action:'complete'});
    if(!label)return;
    let mark=root.querySelector('.u402-mark');
    if(!mark){mark=el('p',undefined,'u402-mark');root.append(mark);}
    mark.textContent='✓ '+label;
  }

  function dispose(){
    stopDrag();
    disposed=true;
    root.onkeydown=null;
  }

  return {
    get,
    snapshot,
    ready,
    readyReason,
    fields,
    draft,
    restoreDraft,
    applyTeacherSolution,
    setStepState,
    applyStepResults,
    setFrozen,
    freeze,
    complete,
    dispose
  };
}

// u4-02 正式 20 類錯類查表（依 contract.md 順序固定）。
export const U402_FEEDBACK_TABLE=Object.freeze([
  ['SEND_ADDR',0,0,'寄件與收件位址','位址還不對。寄件是送出貼圖的那台，收件是要收到貼圖的那台；你一個數字一個數字對照資料卡，有兩個位址很像。'],
  ['SEND_TCPIP',0,0,'TCP 與 IP 分工','還有卡片放錯框。你看這件事是在處理「排第幾、到齊沒」，還是「從哪台來、送到哪台」。如果你問過 AI，它可能多講別的名詞；這題只看兩個框寫的工作。'],
  ['RECV_ADDR',0,1,'收件位址','有收件位址不是 {targetIp} 的封包被收下了，或是寄給小凜的封包被放進「不收」。你一組一組比對收件位址。很像的位址，人和 AI 都可能看錯一位，你自己逐組再比一次。'],
  ['RECV_SEQ',0,1,'封包號碼','收下的封包順序還不對。你只看標頭的「第幾號」。'],
  ['IP_FORMAT',1,0,'位址寫法','有位址的寫法沒判斷對。你一張一張看：用什麼符號隔開？有幾組？每組有沒有超出範圍，或用了不能用的字？'],
  ['IP_SCOPE',1,0,'私有與公開範圍','有第 4 版位址的私有、公開分錯了。你先看第一組數字，再對範圍表；172 開頭的要看第二組是不是在 16 到 31 之間。範圍的頭尾數字最容易說錯，AI 也一樣，你拿範圍表的頭尾逐一比。'],
  ['NAT_OUTBOUND_SRC',1,1,'外送平台寄件位址','外面看不到店裡的分機號碼。外送平台收到的訂單，是從哪個位址來的？'],
  ['NAT_TABLE_ENTRY',1,1,'轉接表項目','轉接表要記住這次連線是店裡哪一台送出的。你再看題目寫的是哪台裝置，對照它的私有位址。'],
  ['NAT_REPLY',1,1,'回覆轉接對象','有回覆轉錯了。你先在轉接表找到回覆上的轉接號，看它對應哪個私有位址，再找是哪台裝置。不管答案從哪裡來，都要拿這張轉接表逐列核對。'],
  ['URL_SPLIT_PROTO_DOMAIN',2,0,'協定與網域名稱','協定或網域名稱那段還沒分對。「://」後面到下一個「/」前面，中間的點也在同一段裡。AI 有時把 www 和後面分開講，這題照畫面的四段說明。'],
  ['URL_SPLIT_PATH_QUERY',2,0,'路徑與參數','路徑和參數的分界還沒分對。你先找到「?」，看它前後各屬於哪一段。'],
  ['URL_DIFF_PART',2,0,'改動段落','有改法找錯段。你把新網址和原網址一個字一個字比，找到不一樣的地方，再看它落在哪兩個符號之間。'],
  ['DOMAIN_HOST',2,1,'主機名稱','主機名稱和要做的事不合。題目要的是哪一種服務？'],
  ['DOMAIN_ORG',2,1,'機構名稱','機構名稱要用題目要找的那個團體的縮寫。'],
  ['DOMAIN_CAT_REGION',2,1,'類別與地區','類別或地區和資料卡不合。你看這個團體靠什麼運作、在哪個國家。AI 可能說真實世界常寫 co.jp；這題只能用畫面上的卡，照四格說明拼。'],
  ['DNS_QUERY_PART',3,0,'要查的段落','查號台做的是把名字換成號碼。網址四段裡，哪一段是網站主機的名字？'],
  ['DNS_SERVER_IP',3,null,'查號台自己的位址','你放的是查號台自己的位址，它只負責回答問題；電腦要連的是它查出來的網站位址。AI 常說「DNS 是 8.8.8.8」，那是查號台的位址，不是網站的。'],
  ['DNS_RECORD_MISMATCH',3,0,'查號紀錄比對','紀錄表裡有長得很像的名字。你把主機、機構、類別、地區一段一段比，找出和要查的名字一模一樣的那列。'],
  ['DNS_STEP1_URL',3,1,'網址查詢比對','這個位址對應的名字和網址裡的網域名稱不一樣。你先從網址找出網域名稱，再到紀錄表找一模一樣的那列。'],
  ['DNS_STEP2_MAIL',3,1,'機構網域與查詢','主機、類別或地區還沒對上。你先照資料和代碼表想出網域名稱，再去紀錄表找。']
]);

// 正式題型共用序列化與草稿解析（統一輸出 { placements: [[cardId, slotId], ...] }）。
function serializePlacements(snap,spec){
  const placements=[];
  for(const step of spec.steps){
    for(const slot of step.slots){
      for(const cardId of snap.getSlotCards(step.id,slot.id)){
        placements.push([cardId,slot.id]);
      }
    }
  }
  return {placements};
}

function parsePlacementsDraft(value,spec){
  if(!isPlainObject(value)||!Array.isArray(value.placements))return null;
  for(const k of Object.keys(value)){
    if(!['placements','lockedSteps','stepFeedback','sentValue'].includes(k))return null;
  }
  if(value.placements.length>32)return null;
  const slotToStep=new Map();
  const slotMeta=new Map();
  const stepsObj={};
  for(const step of spec.steps){
    const obj={};
    for(const slot of step.slots){
      slotToStep.set(slot.id,step.id);
      slotMeta.set(slot.id,slot);
      obj[slot.id]=slot.capacity===1?null:[];
    }
    stepsObj[step.id]=obj;
  }
  const seenCards=new Set();
  for(const pair of value.placements){
    if(!Array.isArray(pair)||pair.length!==2||typeof pair[0]!=='string'||typeof pair[1]!=='string')return null;
    const [cardId,slotId]=pair;
    const stepId=slotToStep.get(slotId);
    if(!stepId||seenCards.has(cardId))return null;
    seenCards.add(cardId);
    const slot=slotMeta.get(slotId);
    if(slot.capacity===1){
      if(stepsObj[stepId][slotId]!==null)return null;
      stepsObj[stepId][slotId]=cardId;
    }else{
      stepsObj[stepId][slotId].push(cardId);
    }
  }
  return {steps:stepsObj};
}

function ipParts(text){
  return [{text:String(text),nowrap:true}];
}

function natReplyParts(label){
  const m=String(label).match(/^(回覆[^｜]*｜收件 )([0-9.]+)(｜轉接號 \d+)$/);
  if(!m)return null;
  return [{text:m[1]},{text:m[2],nowrap:true},{text:m[3]}];
}

function dnsDoubleTaskPrompt(task={}){
  const place=task.place||'',desc=task.orgDesc||'',code=task.orgCode||'',nature=task.nature||'';
  if(task.service==='www')return `打開位於${place}的${desc}「${code}」（${nature}）的網頁。電腦要連的位址是：`;
  if(task.service==='nas')return `連線到位於${place}的${desc}「${code}」（${nature}）存放檔案的那台主機。電腦要連的位址是：`;
  return `寄信給設在${place}的${desc}「${code}」（${nature}），信要送到他們收發電子郵件的那台主機。電腦要連的位址是：`;
}

function domainBuildPrompt(d){
  const org=d.targetOrg||'';
  const note='網域名稱用點「.」接成四段（真實世界的網址不一定都是四段）；';
  if(d.service==='www')return `店長要看 ${org} 的網頁。${note}你從卡片選 4 張放進 4 格，拼出 ${org} 放網頁的主機網域名稱。`;
  if(d.service==='nas')return `店長要向 ${org} 取得活動檔案。${note}你從卡片選 4 張放進 4 格，拼出 ${org} 存放檔案的主機網域名稱。`;
  return `店長要寄信給 ${org}。${note}你從卡片選 4 張放進 4 格，拼出 ${org} 收發電子郵件的主機網域名稱。`;
}

const DOMAIN_SLOT_DESCS={
  host:'依主機提供的服務取名。www＝放網頁、mail＝收發電子郵件、nas＝存放檔案。',
  org:'機構的英文名字或縮寫。',
  cat:'機構的性質。com＝做生意的公司或商店、edu＝教育機構、gov＝政府機關、org＝不以賺錢為目的的團體（例如基金會）。',
  region:'國家或地區。tw＝臺灣、jp＝日本、uk＝英國、kr＝韓國。'
};

export const U402_ADAPTERS=new Map([
  ['u402-packet-send',q=>{
    const d=q.data,total=d.packetsTotal||4;
    const [sampleSrc,sampleDst]=pickExamplePacketIps(d);
    const addrCards=(d.cards||[]).filter(c=>c[2]==='addr').map(([id,text])=>({id,label:text,mono:true,nowrap:true,kind:'addr'}));
    const eventCards=(d.cards||[]).filter(c=>c[2]==='event').map(([id,text])=>({id,label:text,wide:true,kind:'event'}));
    const s1=(d.slots||[]).filter(s=>s[3]===1).map(([id,label])=>({id,label,capacity:1,mono:true,emptyText:'點這裡放位址'}));
    const tcpIpDescs={
      tcp:'管「順序」。讓收到的一方知道每包排第幾、到齊了沒有，再拼回原樣。',
      ip:'管「送到哪」。讓每一包帶著從哪台來、要去哪台的資料，收到的一方也靠它認出是不是給自己的。'
    };
    const s2=(d.slots||[]).filter(s=>s[3]===2).map(([id,label])=>({id,label,description:tcpIpDescs[id]||'',multi:true,emptyText:'點此框放入事件卡'}));
    return {
      mode:d.mode,
      intro:'',
      contextBlocks:[
        {
          type:'packet-example',
          title:'標頭怎麼看',
          ariaLabel:'範例封包',
          seq:'3/5',
          src:sampleSrc,
          dst:sampleDst,
          icon:'paw',
          bodyText:'內容：貼圖片段',
          tags:[
            {key:'3/5',text:'＝第 3 包、共 5 包',cls:'is-seq',mono:true},
            {key:'左邊',text:'＝誰寄的',cls:'is-src'},
            {key:'右邊',text:'＝寄給誰',cls:'is-dst'}
          ]
        },
        {
          type:'data-card',
          title:'資料卡',
          rows:(d.info||[]).map(([label,value])=>({label,value,mono:true}))
        }
      ],
      poolMode:'independent',
      steps:[
        {
          id:'step1',
          title:'第 1 步',
          prompt:`這 ${total} 包已經寫好編號了。你從位址卡選兩張，放進標頭的「寄件」和「收件」格，讓這 ${total} 包送到小凜的電腦。`,
          poolTitle:'位址卡',
          cards:addrCards,
          slots:s1,
          aux:{type:'packet-header',stepId:'step1',senderSlotId:'src',receiverSlotId:'dst',count:total,icon:'star',bodyText:`內容：店長的貼圖（共 ${total} 包）`},
          auxPosition:'before-work',
          requireAllCards:false
        },
        {
          id:'step2',
          title:'第 2 步',
          prompt:'電腦傳資料時，要遵守大家共同的一組溝通規則，叫 TCP/IP。其中 TCP 和 IP 是兩條規則，各管一件事。你把下面 4 張卡放進負責那件事的框，每框可以放不只一張。',
          poolTitle:'事件卡',
          layout:'grid-2',
          cards:eventCards,
          slots:s2,
          requireAllCards:true
        }
      ],
      serializeAnswer:serializePlacements,
      parseDraft:parsePlacementsDraft
    };
  }],
  ['u402-packet-recv',q=>{
    const d=q.data;
    const cards=(d.cards||[]).map(([id,seq,total,src,dst,iconId])=>({
      id,
      header:`第 ${seq}/${total} 號｜寄件 ${src} → 收件 ${dst}`,
      parts:[
        {text:`第 ${seq}/${total} 號｜寄件 `},
        {text:String(src),nowrap:true},
        {text:' → 收件 '},
        {text:String(dst),nowrap:true}
      ],
      icon:iconId,
      label:STICKER_ICONS[iconId]?.[0]||String(iconId||''),
      wide:true,
      ariaLabel:`第 ${seq}/${total} 號，寄件 ${src}，收件 ${dst}，${STICKER_ICONS[iconId]?.[0]||iconId}`
    }));
    const slots=(d.slots||[]).map(([id,label,, ,maxCards])=>({
      id,
      label,
      capacity:maxCards===0?Infinity:1,
      multi:maxCards===0,
      emptyText:maxCards===0?'點此放不收的封包':'點此放封包'
    }));
    return {
      mode:d.mode,
      intro:'',
      contextBlocks:[
        {type:'data-card',title:'資料卡',rows:(d.info||[]).map(([label,value])=>({label,value,mono:true}))}
      ],
      poolMode:'independent',
      steps:[
        {
          id:'step1',
          title:'',
          prompt:'小凜的電腦收到一堆順序全亂的封包，裡面還混進不是寄給她的。你對照資料卡的位址，把寄給小凜的封包照標頭號碼放進第 1～5 格，其餘放進「不收」框。',
          poolTitle:'收到的封包',
          layout:'rows',
          cards,
          slots,
          requireAllCards:true
        }
      ],
      serializeAnswer:serializePlacements,
      parseDraft:parsePlacementsDraft
    };
  }],
  ['u402-ip-classify',q=>{
    const d=q.data;
    const cards=(d.cards||[]).map(([id,ipText])=>{
      const text=String(ipText);
      const isSixLike=text.includes(':');
      return {
        id,
        label:text,
        mono:true,
        wide:isSixLike||text.length>18,
        nowrap:!isSixLike&&text.length<=16,
        kind:isSixLike?'ipv6':'ipv4'
      };
    });
    const slots=(d.slots||[]).map(([id,label])=>({id,label,multi:true,mono:true,emptyText:'點此框放入位址'}));
    return {
      mode:d.mode,
      intro:'',
      contextBlocks:[
        {type:'ip-example',title:'寫法與範圍規則（範例）',...exampleAddresses(d)}
      ],
      poolMode:'independent',
      steps:[
        {
          id:'step1',
          title:'',
          prompt:`你把 ${cards.length} 張位址卡放進對的框，每框可以放不只一張。`,
          poolTitle:'位址卡',
          layout:'grid-2',
          cards,
          slots,
          requireAllCards:true
        }
      ],
      serializeAnswer:serializePlacements,
      parseDraft:parsePlacementsDraft
    };
  }],
  ['u402-nat',q=>{
    const d=q.data;
    const addrCards=(d.cards||[]).filter(c=>c[2]==='addr').map(([id,text])=>({id,label:text,mono:true,nowrap:true,kind:'addr'}));
    const replyCards=(d.cards||[]).filter(c=>c[2]==='reply').map(([id,text])=>({
      id,
      label:text,
      labelParts:natReplyParts(text),
      wide:true,
      kind:'reply'
    }));
    const s1=(d.slots||[]).filter(s=>s[3]===1).map(([id,label])=>({id,label,capacity:1,mono:true,emptyText:'點這裡放位址'}));
    const s2=(d.slots||[]).filter(s=>s[3]===2).map(([id,label])=>({id,label,multi:true,emptyText:'點此放回覆'}));
    const originName=d.originDevice?.[1]||'裝置';
    return {
      mode:d.mode,
      intro:'',
      contextBlocks:[
        {type:'nat-example',title:'總機怎麼轉接（範例）',...exampleNat(d)},
        {
          type:'topology',
          title:'店裡與外送平台連線圖',
          devices:(d.devices||[]).map(([,name,address])=>({name,address})),
          routerAddress:d.routerIp,
          remoteAddress:d.platformIp
        }
      ],
      poolMode:'independent',
      steps:[
        {
          id:'step1',
          title:'第 1 步',
          prompt:`${originName}把一筆訂單送到外送平台，總機替這次連線編了轉接號 ${d.newPort}。你從位址卡選卡，填好下面兩格。`,
          poolTitle:'位址卡',
          cards:addrCards,
          slots:s1,
          requireAllCards:false
        },
        {
          id:'step2',
          title:'第 2 步',
          prompt:`外送平台寄回兩則回覆，都寄到 ${d.routerIp}。你看轉接號、查轉接表，把每則回覆放到店裡該收到它的那台裝置上。`,
          poolTitle:'回覆卡',
          layout:'grid-2',
          aux:{
            type:'nat-table',
            title:'轉接表',
            sourceStepId:'step1',
            sourceSlotId:'nat_entry',
            emptyLabel:'（第 1 步尚未填入）',
            rows:(d.natTable||[]).map(([port,address])=>({port,address,dynamic:address===null}))
          },
          auxPosition:'before-work',
          cards:replyCards,
          slots:s2,
          requireAllCards:true
        }
      ],
      serializeAnswer:serializePlacements,
      parseDraft:parsePlacementsDraft
    };
  }],
  ['u402-url-parts',q=>{
    const d=q.data;
    const changeMap=new Map(d.changes||[]);
    const pieceCards=(d.cards||[]).filter(c=>c[2]==='piece').map(([id,text])=>({id,label:text,mono:true,kind:'piece'}));
    const segCards=(d.cards||[]).filter(c=>c[2]==='segment').map(([id,text])=>({id,label:text,kind:'segment'}));
    const slotLabels={proto:'① 協定',domain:'② 網域名稱',path:'③ 路徑',query:'④ 參數'};
    const s1=(d.slots||[]).filter(s=>s[3]===1).map(([id,label])=>({id,label:slotLabels[id]||label,multi:true,mono:true,emptyText:'點此框放入片段'}));
    const s2=(d.slots||[]).filter(s=>s[3]===2).map(([id,label])=>({
      id,
      label,
      inlinePrompt:changeMap.get(id)||'',
      inlineMono:true,
      capacity:1,
      emptyText:'點此放改動段落'
    }));
    return {
      mode:d.mode,
      intro:'',
      contextBlocks:[
        {type:'url-bar',label:'原本的網址',url:d.url},
        {type:'url-example',title:'網址分成四段（範例）',proto:String(d.url||'').startsWith('https://')?'http://':'https://'}
      ],
      poolMode:'independent',
      steps:[
        {
          id:'step1',
          title:'第 1 步',
          prompt:`網址已經切成 ${pieceCards.length} 張卡。你把每張卡放進它所屬的那一段，每段可以放不只一張。`,
          poolTitle:'網址片段卡',
          layout:'grid-2',
          cards:pieceCards,
          slots:s1,
          requireAllCards:true
        },
        {
          id:'step2',
          title:'第 2 步',
          prompt:'小凜把網址改了三次，每次只改一段。你把新網址和上面原本的網址比一比，把「改的是哪一段」的卡放進格子。',
          poolTitle:'段名卡',
          layout:'rows',
          cards:segCards,
          slots:s2,
          requireAllCards:false
        }
      ],
      serializeAnswer:serializePlacements,
      parseDraft:parsePlacementsDraft
    };
  }],
  ['u402-domain-build',q=>{
    const d=q.data;
    const cards=(d.cards||[]).map(([id,text])=>({id,label:text,mono:true}));
    const slots=(d.slots||[]).map(([id,label])=>({
      id,
      label,
      description:DOMAIN_SLOT_DESCS[id]||'',
      capacity:1,
      mono:true,
      emptyText:'點此放入段卡'
    }));
    return {
      mode:d.mode,
      intro:'',
      contextBlocks:[
        {
          type:'data-card',
          title:'資料卡',
          text:'店長收到兩個合作邀請：',
          rows:(d.orgs||[]).map(([code,desc])=>({label:code,value:desc}))
        }
      ],
      poolMode:'independent',
      steps:[
        {
          id:'step1',
          title:'',
          prompt:domainBuildPrompt(d),
          poolTitle:'網域名稱段卡',
          layout:'rows',
          cards,
          slots,
          requireAllCards:false
        }
      ],
      serializeAnswer:serializePlacements,
      parseDraft:parsePlacementsDraft
    };
  }],
  ['u402-dns-single',q=>{
    const d=q.data;
    const urlCards=(d.cards||[]).filter(c=>c[2]==='url_part').map(([id,text])=>({
      id,
      label:text,
      mono:true,
      wide:String(text).length>24,
      kind:'url_part'
    }));
    const ipCards=(d.cards||[]).filter(c=>c[2]==='ip').map(([id,text])=>({
      id,
      label:text,
      mono:true,
      nowrap:true,
      kind:'ip'
    }));
    const s1=(d.slots||[]).filter(s=>s[3]===1).map(([id,label])=>({id,label,capacity:1,mono:true,emptyText:'點此放要查的名字'}));
    const s2=(d.slots||[]).filter(s=>s[3]===2).map(([id,label])=>({id,label,capacity:1,mono:true,emptyText:'點此放要連的位址'}));
    return {
      mode:d.mode,
      intro:'',
      contextBlocks:[
        {type:'url-bar',label:'小凜收到的網址',url:d.url},
        {
          type:'dns-panel',
          title:'查號台面板',
          serverLabel:'查號台（網域名稱伺服器）　它自己的位址：',
          serverAddress:d.resolverIp,
          tableTitle:'查號紀錄表',
          records:d.table||[]
        }
      ],
      poolMode:'independent',
      steps:[
        {
          id:'step1',
          title:'第 1 步',
          prompt:'瀏覽器要向查號台報出網址裡的哪一段？你把那張卡放進「要查的名字」格。',
          poolTitle:'網址片段卡',
          cards:urlCards,
          slots:s1,
          requireAllCards:false
        },
        {
          id:'step2',
          title:'第 2 步',
          prompt:'你在查號紀錄表裡找答案，把瀏覽器最後要連的位址放進「要連的位址」格。',
          poolTitle:'位址卡',
          cards:ipCards,
          slots:s2,
          requireAllCards:false
        }
      ],
      serializeAnswer:serializePlacements,
      parseDraft:parsePlacementsDraft
    };
  }],
  ['u402-dns-double',q=>{
    const d=q.data;
    const cards=(d.cards||[]).map(([id,text])=>({id,label:text,mono:true,nowrap:true}));
    const s1=(d.slots||[]).filter(s=>s[3]===1).map(([id,label])=>({id,label,capacity:1,mono:true,emptyText:'點此放第 1 步位址'}));
    const s2=(d.slots||[]).filter(s=>s[3]===2).map(([id,label])=>({id,label,capacity:1,mono:true,emptyText:'點此放第 2 步位址'}));
    return {
      mode:d.mode,
      intro:'',
      contextBlocks:[
        {
          type:'dns-panel',
          title:'查號台面板',
          serverLabel:'查號台（網域名稱伺服器）　它自己的位址：',
          serverAddress:d.resolverIp,
          tableTitle:'查號紀錄表',
          records:d.table||[],
          legendTitle:'小代碼表',
          legend:[
            '主機：www＝放網頁、mail＝收發電子郵件、nas＝存放檔案',
            '類別：com＝商業或營利公司、edu＝教育機構、gov＝政府機關、org＝不以賺錢為目的的團體',
            '地區：tw＝臺灣、jp＝日本、uk＝英國、kr＝韓國'
          ]
        }
      ],
      poolMode:'shared',
      poolTitle:'共用位址卡',
      cards,
      steps:[
        {
          id:'step1',
          title:'第 1 步',
          prompt:`打開這個網址：${d.step1Url} ，電腦要連的位址是：`,
          slots:s1,
          requireAllCards:false
        },
        {
          id:'step2',
          title:'第 2 步',
          prompt:dnsDoubleTaskPrompt(d.step2Task),
          slots:s2,
          requireAllCards:false
        }
      ],
      serializeAnswer:serializePlacements,
      parseDraft:parsePlacementsDraft
    };
  }]
]);

export function registerU402Adapter(mode,adapter){
  if(typeof mode!=='string'||!mode||typeof adapter!=='function')throw Error('u402_invalid_adapter');
  U402_ADAPTERS.set(mode,adapter);
}

export function adaptU402Question(q,customAdapters){
  const d=q?.data;
  const mode=d?.mode;
  if(!d||typeof mode!=='string')throw Object.assign(Error('unsupported-question'),{code:'renderer-pending'});
  const custom=customAdapters instanceof Map?customAdapters.get(mode):customAdapters?.[mode];
  if(typeof custom==='function')return custom(q);
  const registered=U402_ADAPTERS.get(mode);
  if(typeof registered==='function')return registered(q);
  if(mode==='u402-board')return d;
  throw Object.assign(Error('unsupported-question'),{code:'renderer-pending'});
}

// 類別碼回饋查表：依表順序取類別前綴與主要提示句，並代換 {targetIp}。
export function u402Feedback(value,round,slot,table=U402_FEEDBACK_TABLE,vars={}){
  const codes=new Set(typeof value==='string'?value.split('|').filter(Boolean):[]);
  const rows=table.filter(([code,r,s])=>codes.has(code)&&(r===null||r===round)&&(s===null||s===slot));
  if(!rows.length)return '你再核對這一組的題目條件與畫面說明。';
  const msg=String(rows[0][4]).replaceAll('{targetIp}',String(vars?.targetIp||''));
  return (rows.length>1?rows.map(r=>r[3]).join('、')+'還要核對；':'')+msg;
}

export function u402ResultSummary(question,handle){
  const d=question?.data;
  if(!d)return {lines:['這一組完成了！']};
  const snap=handle?.snapshot?.();
  if(d.mode==='u402-packet-send'){
    const n=d.packetsTotal||4;
    return {lines:[`${n} 包都寫好編號和位址，出發了！它們會各自找好走的路，所以到達的順序可能會亂掉。`]};
  }
  if(d.mode==='u402-packet-recv'){
    const stickers=[];
    if(snap){
      for(let i=1;i<=5;i++){
        const cid=snap.getSlotValue('step1','s'+i);
        const card=snap.getCard(cid,'step1');
        if(card?.icon)stickers.push({seq:i,icon:card.icon,title:STICKER_ICONS[card.icon]?.[0]||card.label||card.icon});
      }
    }
    return {
      lines:['第一關完成！小凜收到完整的貼圖：','IP 讓每包靠位址送到對的電腦，也讓電腦認出不是自己的封包；TCP 讓收下的封包照號碼組回原樣。'],
      stickers:stickers.length===5?stickers:null
    };
  }
  if(d.mode==='u402-ip-classify'){
    return {lines:['位址分好了。私有位址只能在店裡用；要上網際網路，店裡的裝置得共用一個公開位址。']};
  }
  if(d.mode==='u402-nat'){
    return {lines:[`第二關完成！店裡的裝置各有私有位址，對外共用路由器的公開位址 ${d.routerIp}；回覆靠轉接號查轉接表，回到正確的裝置。`]};
  }
  if(d.mode==='u402-url-parts'){
    return {lines:['網址分好四段了！改參數：還是同一頁，只是要找的字變了；改路徑：同一個網站換一頁；改網域名稱：換到另一台主機；改協定：換一種拿網頁的規則。']};
  }
  if(d.mode==='u402-domain-build'){
    if(snap){
      const val=id=>snap.getCard(snap.getSlotValue('step1',id),'step1')?.label||'';
      const h=val('host'),o=val('org'),c=val('cat'),r=val('region');
      const hDesc={www:'放網頁',mail:'收發信',nas:'放檔案'}[h]||'服務';
      const cDesc={com:'公司或商店',edu:'教育機構',gov:'政府機關',org:'不以賺錢為目的的團體'}[c]||c;
      const rDesc={tw:'臺灣',jp:'日本',uk:'英國',kr:'韓國'}[r]||r;
      if(h&&o&&c&&r){
        return {lines:[`第三關完成！你拼出 ${h}.${o}.${c}.${r}：${h} 是${hDesc}的主機，${o} 是機構名稱，${c} 表示${cDesc}，${r} 表示${rDesc}。`]};
      }
    }
    return {lines:['第三關完成！網域名稱由主機、機構、類別與地區四段用點接起來。']};
  }
  if(d.mode==='u402-dns-single'){
    const ip=snap?snap.getCard(snap.getSlotValue('step2','target_ip'),'step2')?.label:'';
    return {lines:[ip?`查到了！瀏覽器會連到 ${ip}。你報出好記的網域名稱，查號台幫你換成網路位址。`:'查到了！你報出好記的網域名稱，查號台幫你換成網路位址。']};
  }
  if(d.mode==='u402-dns-double'){
    return {lines:['第四關完成！DNS 把好記的網域名稱換成網路位址；不管是打開網頁還是寄信，電腦都要先查到主機的位址才連得上。']};
  }
  return {lines:['這一組完成了！']};
}

export function renderU402ResultCard(host,summary){
  if(!summary)return;
  const lines=Array.isArray(summary.lines)?summary.lines:[];
  if(summary.stickers?.length&&lines.length>=2){
    host.append(el('p',lines[0]));
    const row=el('div',undefined,'u402-stickers-result');
    row.setAttribute('aria-label','依序組回的五格貼圖');
    for(const item of summary.stickers){
      const cell=el('div',undefined,'u402-sticker-tile');
      const g=stickerGraphic(item.icon);
      if(g)cell.append(g);
      cell.append(el('span',item.title,'u402-sticker-name'));
      row.append(cell);
    }
    host.append(row);
    for(const extra of lines.slice(1))host.append(el('p',extra));
    return;
  }
  for(const line of lines)host.append(el('p',line));
}

export function showU402Reflection(host){
  const box=el('section',undefined,'u402-reflection');
  box.append(
    el('h3','全部完成！'),
    el('p','你把貼圖拆包送到、讓店裡的裝置共用一條線路，也看懂了網址、向查號台問到位址。'),
    el('p','這節卡關時，你最後靠哪一招對出來？（可略過，不影響過關）')
  );
  const choices=el('div',undefined,'u402-reflection-choices');
  const message=el('p',undefined,'u402-reflection-msg');
  message.setAttribute('role','status');
  for(const text of ['自己看畫面上的說明','拿 AI 或直覺的答案和題目資料對照','照提示重新比對位址、查表']){
    const b=button(text,()=>{
      choices.querySelectorAll('button').forEach(c=>c.setAttribute('aria-pressed',String(c===b)));
      message.textContent='你把答案和題目給的資料逐項對照，這就是查證。';
    },'u402-button u402-reflection-btn');
    b.setAttribute('aria-pressed','false');
    choices.append(b);
  }
  box.append(choices,message);
  host.append(box);
}

export function renderU402UrlBreakdown(host,question,urlBreakdown){
  if(!urlBreakdown||typeof urlBreakdown!=='object')return false;
  const segments=Array.isArray(urlBreakdown.segments)?urlBreakdown.segments:[];
  const diffs=Array.isArray(urlBreakdown.diffs)?urlBreakdown.diffs:[];
  if(!segments.length&&!diffs.length)return false;
  const wrap=el('div',undefined,'u402-url-breakdown');
  if(segments.length){
    const barTitle=el('p','原網址四段對照：','u402-breakdown-label');
    const bar=el('div',undefined,'u402-seg-bar');
    for(const [slotId,label,text] of segments){
      const seg=el('span',undefined,`u402-seg u402-seg-${slotId}`);
      seg.append(el('span',label,'u402-seg-name'),el('code',String(text||''),'u402-mono u402-seg-text'));
      bar.append(seg);
    }
    wrap.append(barTitle,bar);
  }
  const changeMap=new Map(question?.data?.changes||[]);
  if(diffs.length){
    const listTitle=el('p','三列改動高亮度標記：','u402-breakdown-label');
    const list=el('ul',undefined,'u402-diff-list');
    for(const [diffSlotId,,partLabel,fromText,toText] of diffs){
      const li=el('li',undefined,'u402-diff-item');
      const full=String(changeMap.get(diffSlotId)||'');
      const code=el('code',undefined,'u402-mono u402-diff-url');
      const needle=String(toText||'');
      const idx=needle?full.indexOf(needle):-1;
      if(idx>=0){
        if(idx>0)code.append(el('span',full.slice(0,idx)));
        const mark=el('mark',needle,'u402-diff-mark');
        code.append(mark);
        if(idx+needle.length<full.length)code.append(el('span',full.slice(idx+needle.length)));
      }else{
        code.textContent=full;
      }
      li.append(code,el('span',`（${partLabel}：${fromText} → ${toText}）`,'u402-diff-note'));
      list.append(li);
    }
    wrap.append(listTitle,list);
  }
  host.append(wrap);
  return true;
}

// 與 Worker 契約對齊的教師端本地比對與錯類分類（僅比對教師授權取得的 solution.answer，不內含任何題庫）。
export function gradeU402Teacher(question,expected,actual){
  const d=question?.data;
  if(!d||typeof d.mode!=='string')return {correct:false,feedback:'',stepResults:null,stepFeedback:null};
  const expPs=Array.isArray(expected?.placements)?expected.placements:[];
  if(!expPs.length)return {correct:false,feedback:'TEACHER_EXPECTED_REQUIRED',stepResults:null,stepFeedback:null};
  const ps=Array.isArray(actual?.placements)?actual.placements:[];

  const slotsById=new Map();
  for(const s of d.slots||[]){
    slotsById.set(s[0],{id:s[0],label:s[1],kind:s[2],step:s[3],max:s[4]});
  }
  const expBySlot=new Map([...slotsById.keys()].map(id=>[id,[]]));
  const expSlotOfCard=new Map();
  for(const [cid,sid] of expPs){
    expBySlot.get(sid)?.push(cid);
    expSlotOfCard.set(cid,sid);
  }

  const bySlot=new Map([...slotsById.keys()].map(id=>[id,[]]));
  const cardCounts=new Map();
  let malformed=false;
  for(const pair of ps){
    if(!Array.isArray(pair)||pair.length!==2||typeof pair[0]!=='string'||typeof pair[1]!=='string'){malformed=true;continue;}
    const [cid,sid]=pair;
    if(!bySlot.has(sid)){malformed=true;continue;}
    bySlot.get(sid).push(cid);
    cardCounts.set(cid,(cardCounts.get(cid)||0)+1);
  }

  const cardsMap=new Map((d.cards||[]).map(c=>[c[0],c]));
  for(const cid of cardCounts.keys())if(!cardsMap.has(cid))malformed=true;
  const noDup=cid=>cardCounts.get(cid)===1;

  const sortOrder=codes=>{
    const seen=new Set(codes.filter(Boolean));
    return U402_FEEDBACK_TABLE.map(r=>r[0]).filter(code=>seen.has(code)).join('|');
  };

  let stepResults=null;
  let stepFeedback=null;
  const allCodes=[];

  if(d.mode==='u402-packet-send'){
    const addrCards=(d.cards||[]).filter(c=>c[2]==='addr').map(c=>c[0]);
    const eventCards=(d.cards||[]).filter(c=>c[2]==='event').map(c=>c[0]);
    const src=bySlot.get('src')||[],dst=bySlot.get('dst')||[];
    const tcp=bySlot.get('tcp')||[],ip=bySlot.get('ip')||[];
    const expSrc=expBySlot.get('src')?.[0],expDst=expBySlot.get('dst')?.[0];
    const step1Bad=malformed
      ||src.length!==1||src[0]!==expSrc||!noDup(src[0])
      ||dst.length!==1||dst[0]!==expDst||!noDup(dst[0])
      ||addrCards.some(id=>(cardCounts.get(id)||0)>1||tcp.includes(id)||ip.includes(id))
      ||eventCards.some(id=>src.includes(id)||dst.includes(id));
    const step2Bad=malformed
      ||eventCards.some(id=>cardCounts.get(id)!==1||src.includes(id)||dst.includes(id)||!(bySlot.get(expSlotOfCard.get(id))||[]).includes(id))
      ||addrCards.some(id=>tcp.includes(id)||ip.includes(id))
      ||tcp.length+ip.length!==eventCards.length;
    stepResults=[!step1Bad,!step2Bad];
    stepFeedback=[step1Bad?'SEND_ADDR':'',step2Bad?'SEND_TCPIP':''];
    if(step1Bad)allCodes.push('SEND_ADDR');
    if(step2Bad)allCodes.push('SEND_TCPIP');
  }else if(d.mode==='u402-packet-recv'){
    const cardIds=(d.cards||[]).map(c=>c[0]);
    const seqSlots=['s1','s2','s3','s4','s5'];
    const reject=bySlot.get('reject')||[];
    const expAccepted=new Set(seqSlots.flatMap(sid=>expBySlot.get(sid)||[]));
    const countBad=cardIds.some(id=>cardCounts.get(id)!==1);
    const addrBad=malformed||countBad
      ||seqSlots.some(sid=>{const list=bySlot.get(sid)||[];return list.length>1||list.some(cid=>!expAccepted.has(cid));})
      ||reject.some(cid=>expAccepted.has(cid));
    const seqBad=seqSlots.some(sid=>{
      const list=bySlot.get(sid)||[];
      return list.length!==1||(expAccepted.has(list[0])&&list[0]!==expBySlot.get(sid)?.[0]);
    });
    if(addrBad)allCodes.push('RECV_ADDR');
    if(seqBad)allCodes.push('RECV_SEQ');
    if(malformed&&!allCodes.length)allCodes.push('RECV_ADDR');
  }else if(d.mode==='u402-ip-classify'){
    const v6InvalidIds=(d.cards||[]).map(c=>c[0]).filter(id=>['v6','invalid'].includes(expSlotOfCard.get(id)));
    const v4Ids=(d.cards||[]).map(c=>c[0]).filter(id=>['v4_priv','v4_pub'].includes(expSlotOfCard.get(id)));
    const v6Box=bySlot.get('v6')||[],invBox=bySlot.get('invalid')||[];
    const fmtBad=malformed
      ||v6InvalidIds.some(id=>cardCounts.get(id)!==1||!(bySlot.get(expSlotOfCard.get(id))||[]).includes(id))
      ||v4Ids.some(id=>v6Box.includes(id)||invBox.includes(id));
    const scopeBad=v4Ids.some(id=>cardCounts.get(id)!==1||!(bySlot.get(expSlotOfCard.get(id))||[]).includes(id));
    if(fmtBad)allCodes.push('IP_FORMAT');
    if(scopeBad)allCodes.push('IP_SCOPE');
  }else if(d.mode==='u402-nat'){
    const addrIds=(d.cards||[]).filter(c=>c[2]==='addr').map(c=>c[0]);
    const replyIds=(d.cards||[]).filter(c=>c[2]==='reply').map(c=>c[0]);
    const devSlots=(d.slots||[]).filter(s=>s[3]===2).map(s=>s[0]);
    const out=bySlot.get('out_src')||[],nat=bySlot.get('nat_entry')||[];
    const expOut=expBySlot.get('out_src')?.[0],expNat=expBySlot.get('nat_entry')?.[0];
    const addrInDev=devSlots.some(sid=>(bySlot.get(sid)||[]).some(cid=>addrIds.includes(cid)));
    const replyInStep1=[...out,...nat].some(cid=>replyIds.includes(cid));
    const outBad=malformed||out.length!==1||out[0]!==expOut||!noDup(expOut)||addrInDev||out.some(cid=>replyIds.includes(cid));
    const natBad=malformed||nat.length!==1||nat[0]!==expNat||!noDup(expNat)||nat.some(cid=>replyIds.includes(cid));
    const s1Codes=[];
    if(outBad)s1Codes.push('NAT_OUTBOUND_SRC');
    if(natBad)s1Codes.push('NAT_TABLE_ENTRY');
    if(!s1Codes.length&&(addrIds.some(id=>(cardCounts.get(id)||0)>1)||replyInStep1))s1Codes.push('NAT_OUTBOUND_SRC');
    const s2Bad=malformed||addrInDev||replyInStep1||replyIds.some(id=>cardCounts.get(id)!==1||!(bySlot.get(expSlotOfCard.get(id))||[]).includes(id));
    const step1Code=sortOrder(s1Codes),step2Code=s2Bad?'NAT_REPLY':'';
    stepResults=[!step1Code,!step2Code];
    stepFeedback=[step1Code,step2Code];
    allCodes.push(...s1Codes);
    if(s2Bad)allCodes.push('NAT_REPLY');
  }else if(d.mode==='u402-url-parts'){
    const pieceIds=(d.cards||[]).filter(c=>c[2]==='piece').map(c=>c[0]);
    const segIds=(d.cards||[]).filter(c=>c[2]==='segment').map(c=>c[0]);
    const step2Slots=(d.slots||[]).filter(s=>s[3]===2).map(s=>s[0]);
    const pdIds=pieceIds.filter(id=>['proto','domain'].includes(expSlotOfCard.get(id)));
    const pqIds=pieceIds.filter(id=>['path','query'].includes(expSlotOfCard.get(id)));
    const proto=bySlot.get('proto')||[],domain=bySlot.get('domain')||[],path=bySlot.get('path')||[],query=bySlot.get('query')||[];
    const diffPlaced=step2Slots.flatMap(sid=>bySlot.get(sid)||[]);
    const pdBad=malformed||pdIds.some(id=>cardCounts.get(id)!==1||!(bySlot.get(expSlotOfCard.get(id))||[]).includes(id))
      ||[...proto,...domain].some(cid=>segIds.includes(cid)||!pdIds.includes(cid))
      ||pdIds.some(id=>diffPlaced.includes(id));
    const pqBad=malformed||pqIds.some(id=>cardCounts.get(id)!==1||!(bySlot.get(expSlotOfCard.get(id))||[]).includes(id))
      ||[...path,...query].some(cid=>segIds.includes(cid)||!pqIds.includes(cid))
      ||pqIds.some(id=>diffPlaced.includes(id));
    const s1Codes=[];
    if(pdBad)s1Codes.push('URL_SPLIT_PROTO_DOMAIN');
    if(pqBad)s1Codes.push('URL_SPLIT_PATH_QUERY');
    const step2Bad=malformed
      ||step2Slots.some(sid=>{const list=bySlot.get(sid)||[];return list.length!==1||list[0]!==expBySlot.get(sid)?.[0]||!noDup(list[0]);})
      ||segIds.some(id=>[...proto,...domain,...path,...query].includes(id))
      ||pieceIds.some(id=>diffPlaced.includes(id));
    const step1Code=sortOrder(s1Codes),step2Code=step2Bad?'URL_DIFF_PART':'';
    stepResults=[!step1Code,!step2Code];
    stepFeedback=[step1Code,step2Code];
    allCodes.push(...s1Codes);
    if(step2Bad)allCodes.push('URL_DIFF_PART');
  }else if(d.mode==='u402-domain-build'){
    const slotBad=sid=>{const list=bySlot.get(sid)||[];return malformed||list.length!==1||list[0]!==expBySlot.get(sid)?.[0]||!noDup(list[0]);};
    if(slotBad('host'))allCodes.push('DOMAIN_HOST');
    if(slotBad('org'))allCodes.push('DOMAIN_ORG');
    if(slotBad('cat')||slotBad('region'))allCodes.push('DOMAIN_CAT_REGION');
  }else if(d.mode==='u402-dns-single'){
    const urlPartIds=(d.cards||[]).filter(c=>c[2]==='url_part').map(c=>c[0]);
    const ipIds=(d.cards||[]).filter(c=>c[2]==='ip').map(c=>c[0]);
    const qList=bySlot.get('query_name')||[],ipList=bySlot.get('target_ip')||[];
    const expQ=expBySlot.get('query_name')?.[0],expIp=expBySlot.get('target_ip')?.[0];
    const step1Bad=malformed||qList.length!==1||qList[0]!==expQ||!noDup(expQ)||urlPartIds.some(id=>ipList.includes(id));
    const step2Bad=malformed||ipList.length!==1||ipList[0]!==expIp||!noDup(expIp)||ipIds.some(id=>qList.includes(id));
    const pickedResolver=ipList.some(cid=>cardsMap.get(cid)?.[1]===d.resolverIp);
    const step1Code=step1Bad?'DNS_QUERY_PART':'';
    const step2Code=step2Bad?(pickedResolver?'DNS_SERVER_IP':'DNS_RECORD_MISMATCH'):'';
    stepResults=[!step1Bad,!step2Bad];
    stepFeedback=[step1Code,step2Code];
    if(step1Code)allCodes.push(step1Code);
    if(step2Code)allCodes.push(step2Code);
  }else if(d.mode==='u402-dns-double'){
    const s1List=bySlot.get('step1_ip')||[],s2List=bySlot.get('step2_ip')||[];
    const expS1=expBySlot.get('step1_ip')?.[0],expS2=expBySlot.get('step2_ip')?.[0];
    const step1Bad=malformed||s1List.length!==1||s1List[0]!==expS1||!noDup(expS1);
    const step2Bad=malformed||s2List.length!==1||s2List[0]!==expS2||!noDup(expS2);
    const step1Code=step1Bad?(s1List.some(cid=>cardsMap.get(cid)?.[1]===d.resolverIp)?'DNS_SERVER_IP':'DNS_STEP1_URL'):'';
    const step2Code=step2Bad?(s2List.some(cid=>cardsMap.get(cid)?.[1]===d.resolverIp)?'DNS_SERVER_IP':'DNS_STEP2_MAIL'):'';
    stepResults=[!step1Bad,!step2Bad];
    stepFeedback=[step1Code,step2Code];
    if(step1Code)allCodes.push(step1Code);
    if(step2Code)allCodes.push(step2Code);
  }

  const feedback=sortOrder(allCodes);
  const allPlaced=[...bySlot.entries()].flatMap(([sid,cids])=>cids.map(cid=>[cid,sid]));
  const norm=xs=>[...xs].map(p=>`${p[0]}\0${p[1]}`).sort();
  const exactMatch=!malformed
    &&ps.length===expPs.length
    &&new Set(ps.map(p=>p[0])).size===ps.length
    &&JSON.stringify(norm(allPlaced))===JSON.stringify(norm(expPs))
    &&feedback==='';
  return {correct:exactMatch,feedback,stepResults,stepFeedback};
}

export function renderU402(q,host,api={}){
  const spec=adaptU402Question(q,api.adapters);
  return mountU402Board(host,spec,api);
}
