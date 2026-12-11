import {SOURCE_LOCATIONS,DICTIONARY_MODEL} from './materials.mjs?v=e65b5f786fb6ec5da1337c153a5ccb3e6e8f312df3fc737b52f9d6b7bf001910';
import {encodeSubmission,encodePersonalSubmission,validatePersonalInstance} from './submission.mjs?v=e65b5f786fb6ec5da1337c153a5ccb3e6e8f312df3fc737b52f9d6b7bf001910';
// Keep the old isolated scaffold loadable until W7 updates the explicit export allowlist.
const materialURL=path=>((url)=>{url.searchParams.set('v','e65b5f786fb6ec5da1337c153a5ccb3e6e8f312df3fc737b52f9d6b7bf001910');return url.href;})(new URL(path,import.meta.url));
// Display names only: submitted option values and source references remain unchanged.
const displayNames={
 'g-east':'東門朗讀','g-west':'西門朗讀','p-red':'紅色指示牌朗讀','p-blue':'藍色指示牌朗讀',
 'q-left':'舞台處左轉朗讀','q-right':'舞台處右轉朗讀',
 'g-icon.png':'PNG 透明圖示','g-icon-j82.jpg':'JPEG 圖示・較清晰','g-icon-j14.jpg':'JPEG 圖示・較小',
 'g-poster.png':'PNG 原圖','g-poster-j82.jpg':'JPEG 較清晰版（j82）','g-poster-j14.jpg':'JPEG 較小版（j14）'
};
export function displayName(value){
 const v=String(value??'');
 if(displayNames[v])return displayNames[v];
 const source=SOURCE_LOCATIONS.find(s=>s.id===v);if(source)return source.label;
 if(v.endsWith('-body-only'))return '保留代號串';
 if(/^G-T[1-8]$/.test(v))return '來源素材包';
 if(/^[pqgh]-.*\.(png|jpg)$/.test(v))return (v.endsWith('.png')?'PNG 原圖':v.includes('j82')?'JPEG 較清晰版（j82）':'JPEG 較小版（j14）');
 return v.replace(/JPEG 較(?:清晰|小)版（j(?:82|14)）|(?:[pqgh]-(?:icon|poster)(?:-j(?:82|14))?\.(?:png|jpg))|(?:JPEG\s+)?\bj(?:82|14)\b|g-east|g-west|p-red|p-blue|q-left|q-right/g,id=>
  id.startsWith('JPEG 較')?id:displayNames[id]??(id.endsWith('.png')?'PNG 原圖':id.includes('j82')?'JPEG 較清晰版（j82）':'JPEG 較小版（j14）'));
}
export function taiwanTime(value){
 const date=new Date(value);return Number.isFinite(date.getTime())?new Intl.DateTimeFormat('zh-TW',{timeZone:'Asia/Taipei',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(date):'時間待確認';
}
export async function mountStudentActivity(options){return (await import('./student-flow.mjs?v=e65b5f786fb6ec5da1337c153a5ccb3e6e8f312df3fc737b52f9d6b7bf001910')).mountStudentActivity(options);}
export function node(tag,text){const el=document.createElement(tag);if(text!=null)el.textContent=String(text);return el;}
export function button(text,action){const b=node('button',text);b.type='button';if(/^(預覽成果|發布一次|送出檢核|下一份資料|存下我的短記|送出回饋|預覽短記)/.test(text))b.className='u207-primary';b.onclick=action;return b;}
export function select(label,options){
 const wrap=node('label',label),field=node('select');field.setAttribute('aria-label',label);
 field.append(new Option('請選擇',''));
 options.forEach(o=>field.append(new Option(displayName(typeof o==='string'?o:o.label),typeof o==='string'?o:o.value)));
 wrap.append(field);return {wrap,field};
}
const names={capacity:'名額',time:'時間',place:'地點',title:'標題',original:'原文',dictionary:'代號對照表（字典）',body:'一串代號',
 required:'應交清單',unpacked:'打開壓縮檔後的檔案',name:'檔案',version:'版本',text:'內容',format:'資料形式',fields:'公告各欄',restored:'換回的文字',translation:'中文對照',unit:'怎麼計數',files:'檔案清單',archive:'壓縮檔'};
function readable(parent,value){
 if(value==null)return;
 if(typeof value!=='object'){parent.append(node('p',value));return;}
 if(Array.isArray(value)){value.forEach(v=>{const item=node('div');item.className='u207-source-item';readable(item,v);parent.append(item);});return;}
 const dl=node('dl');for(const [key,v] of Object.entries(value)){if(['simulation','format','type'].includes(key))continue;dl.append(node('dt',names[key]??key));const dd=node('dd');readable(dd,v);dl.append(dd);}parent.append(dl);
}
export function renderSource(parent,source,manifest){
 const box=node('article');box.className='u207-source';
 const kind=source.type??(source.variants?'image-comparison':source.clips?'fixed-audio':source.fields?'document':source.dictionary?'dictionary':source.required||source.files?'file-list':'text');
 box.classList.add('source-'+kind);
 if(source.id)box.dataset.sourceRef=source.id;
 const title=source.id?displayName(source.id).split('／').at(-1):source.format??({document:'原始公告',transcript:'口述逐字稿','recognition-draft':'辨識草稿',dictionary:'字典與代號串','file-list':'交付檔案','image-comparison':'同區圖像比較','fixed-audio':'朗讀稿',text:'原始文字'})[kind]??'來源資料';
 const head=node('div');head.className='source-heading';
 head.append(node('span',kind==='document'?'文件':kind==='transcript'?'口述':kind==='recognition-draft'?'辨識':kind==='file-list'?'檔案':kind==='fixed-audio'?'朗讀稿':kind==='image-comparison'?'圖像':'來源'),node('h4',title));box.append(head);if(head.firstElementChild.textContent===title)head.firstElementChild.remove();
 if(kind==='image-comparison'||source.variants){
  box.append(node('p','比較同一區域的小字、細線與邊緣，再看檔案大小。換背景可幫助你看清楚圖片邊緣。'));
  const grid=node('div');grid.className='u207-media-grid';
  for(const path of source.variants){
   const file=manifest?.files?.find(f=>f.path===path);if(!file||file.kind!=='image')continue;
   const fig=node('figure');fig.className='u207-figure';
   fig.append(node('figcaption',displayName(path.split('/').at(-1))+' · 圖片尺寸：480×320 像素；檔案大小：'+file.bytes.toLocaleString()+' bytes'));
   const backdrop=node('div');backdrop.className='u207-checker';
   const img=node('img');img.src=materialURL(path);img.alt=file.alt;img.width=480;img.height=320;backdrop.append(img);fig.append(backdrop);
   const detail=node('details');detail.append(node('summary','放大圖片右下角'));
   const crop=node('div');crop.className='u207-crop u207-checker';
   const zoom=node('img');zoom.src=img.src;zoom.alt=file.alt+'（右下觀察區放大）';crop.append(zoom);detail.append(crop);fig.append(detail);grid.append(fig);
  }
  const background=select('圖片背景',[{value:'棋盤',label:'灰白格'},'深色','淺色']);background.field.value='棋盤';
  background.field.onchange=()=>box.dataset.background=background.field.value;box.append(background.wrap,grid);
 }else if(kind==='fixed-audio'||source.clips){
  box.append(node('p','請讀每份朗讀稿和中文對照，再和原文比較。這裡只有文字稿，不用播放聲音。'));
  for(const id of source.clips){const file=manifest?.files?.find(f=>f.id===id&&f.kind==='audio');if(!file)continue;
   const clip=node('div');clip.className='u207-reading-script';clip.dataset.clipId=id;clip.append(node('h5',displayName(id)),node('p',file.text),node('p',file.translation));
   box.append(clip);}
 }else if(kind==='document'){
  const paper=node('div');paper.className='u207-paper';

  if(source.fields?.title)paper.append(node('h5',source.fields.title));
  readable(paper,Object.fromEntries(Object.entries(source.fields??{}).filter(([k])=>k!=='title')));box.append(paper);
 }else if(['transcript','recognition-draft','text','tool'].includes(kind)&&source.text){
  box.append(node('blockquote',source.text));if(source.translation)box.append(node('p',source.translation));
 }else{
  const value=Object.fromEntries(Object.entries(source).filter(([k])=>!['id','type','manifest'].includes(k)));readable(box,value);
 }
 if(kind==='dictionary'&&source.unit!==DICTIONARY_MODEL)box.append(node('p',DICTIONARY_MODEL));
 parent.append(box);return box;
}
export function view(instance,el,api){
 if(instance?.cards)return personalView(instance,el,api);
 el.innerHTML='<section class="u207-placeholder"><h3>佔位關卡（純示範）</h3><p data-changed="sample">示範資料組 '+instance.sample+'</p><label><input type="checkbox"> 我已確認這是管線示範，沒有正式題目</label></section>';
 const field=el.querySelector('input');field.onchange=()=>api.changed();
 const get=()=>({acknowledged:field.checked});
 return {get,ready:()=>true,fill(value={acknowledged:true}){field.checked=value.acknowledged===true;},
 draft:get,restoreDraft(value){field.checked=value?.acknowledged===true;},
 submission:token=>encodeSubmission(get(),token),dispose(){field.onchange=null;}};
}
export function personalView(instance,el,api={}){
 validatePersonalInstance(instance);el.replaceChildren();const fields=new Map(),summaries=new Map();
 const dataBadge=node('p',`第 ${instance.sample??1}／2 份資料`);dataBadge.className='u207-data-badge';el.append(dataBadge);
 for(const [index,card] of instance.cards.entries()){
  const section=node('section');section.className='u207-card u207-personal-card topic-'+({document:'T1',speech:'T2',voice:'T3',restore:'T4',image:'T5',archive:'T6'}[card.field]??'T1');section.append(node('span',`任務 ${index+1 < 10?'0':''}${index+1}`),node('h3',card.title),node('p',card.clips?'請讀每份朗讀稿和中文對照，再和原文比較。這裡只有文字稿，不用播放聲音。':card.request));
  if(card.type==='image-comparison')renderSource(section,card.source,api.manifest);
  else renderSource(section,typeof card.source==='object'?card.source:{type:card.field==='speech'?'transcript':'text',text:card.source},api.manifest);
  if(card.draft)renderSource(section,typeof card.draft==='object'?{...card.draft,type:'document'}:{type:'recognition-draft',text:card.draft},api.manifest);
  if(card.translation)section.append(node('p',card.translation));
  if(card.clips)renderSource(section,{type:'fixed-audio',clips:card.clips},api.manifest);
  const answer=select(card.title+'：我的結果',card.options),selected=node('p','尚未選擇答案。');selected.className='u207-selection';selected.setAttribute('aria-live','polite');
  fields.set(card.field,answer.field);summaries.set(card.field,()=>selected.textContent=displayName(card.options.find(o=>o.value===answer.field.value)?.label??'尚未選擇答案。'));
  answer.field.onchange=()=>{summaries.get(card.field)();api.changed?.();};section.append(answer.wrap,selected);el.append(section);
 }
 const get=()=>Object.fromEntries([...fields].map(([key,f])=>[key,f.value]));
 return {get,draft:get,ready:()=>[...fields.values()].every(f=>f.value!==''),
  restoreDraft(value){let restored=false;for(const [key,f] of fields){f.value=instance.cards.find(c=>c.field===key).options.some(o=>o.value===value?.[key])?value[key]:'';summaries.get(key)();if(f.value)restored=true;}return restored;},
  submission:token=>encodePersonalSubmission(instance,get(),token),
  dispose(){for(const f of fields.values())f.onchange=null;}};
}
