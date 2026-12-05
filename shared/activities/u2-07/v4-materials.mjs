import {GROUP_MATERIALS} from './materials.mjs?v=5fc3df686206b94cdec3cd13e84cf2783466272a85f1ccbddb4c268d73e3ec83';
export const V4='u207-v4-1';
export const V4_ROLES=[{value:'source',label:'需求與原稿員'},{value:'check',label:'處理與核對員'}];
export const V4_TOPICS=[
 ['問卷報告改數字','把問卷結果報告 PDF 轉為可編輯稿，名額改成 18；時間、地點要與原稿一致。'],
 ['受訪錄音轉逐字稿','把受訪口述轉為展板逐字稿；核對方向有沒有辨識錯誤。'],
 ['問卷結論做語音導覽','把問卷成果展的東門指引製成語音導覽；比較原文與朗讀稿。'],
 ['原始資料無損傳夥伴','把問卷展覽的工作資料以字典壓縮傳給夥伴，確認能完整還原，再比較總量。'],
 ['統計圖印海報／投影','問卷統計圖要印海報，也要投影。這次交付必須保留細線與小字、可完整還原圖像細節；比較 PNG 和 JPEG。'],
 ['全部成果 ZIP 交展場','把問卷報告、圖像與說明 ZIP 打包交展場；解包後核對檔案版本。']
];
export function v4Sources(groupId,role){
 const n=Number(groupId.slice(1)),t=GROUP_MATERIALS['T'+n];
 const sources=structuredClone(n===5?t.sources.filter(s=>s.id==='G-T5-poster'):t.sources);
 for(const source of sources){
  if(n===1)source.fields.title='問卷結果報告：成果展參加名額';
  if(n===2&&source.type!=='tool')source.text=source.text.replace('舞台開始前','受訪者說：成果展開始前');
  if(n===4)for(const key of ['text','dictionary'])if(source[key])source[key]=source[key].replaceAll('入口引導','問卷資料');
  if(n===6)for(const file of source.files)file.name=file.name.replace('公告.pdf','問卷報告.pdf').replace('圖示.png','統計圖.png');
 }
 if(n===5){const s=structuredClone(sources[0]);s.variants=s.variants.filter(p=>role==='source'?p.endsWith('.png'):p.endsWith('.jpg'));return [s];}
 return sources.filter((_,i)=>role==='source'?i===0:i>0);
}
const labels={editedFieldId:'修改的欄位',value:'修改後數值',errorSpanId:'差異位置',correctionCode:'校正結果',textId:'來源文字',audioId:'朗讀片段',directionCode:'轉換方向',restoredTextId:'還原文字',sizeRelationCode:'字典＋代號串與原文大小',imageId:'交付圖檔',detailRef:'觀察位置',purposeCode:'圖像用途',packageId:'解包清單',replaceFileId:'應更換的檔案'};
export const fieldLabel=k=>labels[k]||k;
export const V4_LABELS={capacity:'名額',time:'時間',place:'地點',direction:'方向',south:'南邊',north:'北邊',unchanged:'不修改',
 'editable-conversion':'轉成可編輯稿後核對','rename-only':'只改副檔名','skip-other-fields':'不核對其他欄位',
 'speech-to-text':'語音轉文字','text-to-speech':'文字轉語音','skip-source-check':'未核對口述來源','read-fluency-only':'只看文句流暢',
 'skip-text-check':'未核對原文','arbitrary-audio':'隨便選朗讀片段',lossless:'可完整還原的無損壓縮',lossy:'會捨棄內容的壓縮',
 'ignore-dictionary':'沒有計入字典','size-means-restoration':'只以大小判斷能否還原',smaller:'較小',equal:'相同',larger:'較大',
 'lossless-raster-transparent':'無損點陣圖，保留細節','lossy-size-tradeoff':'以部分細節交換較小檔案','smallest-only':'只挑最小檔案','extension-only':'只看副檔名',
 focus:'指定區域',edge:'邊緣','small-text':'小字',background:'背景','transparent-icon':'透明圖示','distant-poster':'海報／投影','smallest-file':'只求最小檔案',
 'lossless-archive':'ZIP 可完整還原原檔','auto-correct-archive':'ZIP 自動校正舊稿','count-only':'只核對檔數','zip-auto-updates':'以為 ZIP 會自動更新版本',
 notice:'報告公告',icon:'圖像',readme:'說明',none:'不用更換'};
