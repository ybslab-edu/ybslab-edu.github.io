import {GROUP_MATERIALS} from './materials.mjs?v=82adaaadcb8a916791da20f42ca419b85cb55d0ae6b99e18b9ebefdefdc2ee56';
export const V4_REASON_HELP='寫一句理由，說明你們在哪張卡、哪裡看到什麼。可參考「我們選…，因為在…看到…」，不照句型也可以送出。不要貼網址或輸入 <、>。';
export const V4='u207-v4-1';
export const V4_ROLES=[{value:'source',label:'A 卡資料員'},{value:'check',label:'B 卡核對員'}];
// Public candidates and format only; grading is private to the Worker.
export const V4_GROUP_SCHEMA='u207-v4-group-v2';
const choices=(prefix,labels)=>labels.map((label,i)=>({value:`${prefix}${i+1}`,label}));
export const V4_GROUP_MATERIALS={
 g1:{artifactSchema:V4_GROUP_SCHEMA,
  question:"PDF 是常用的文件格式；這題模擬把它轉成能修改的文件。不用編輯文件，請選出修改方法。先依 A 卡更新名額，再比較兩張卡。B 卡還有哪一欄不同？應改成什麼？",
  answerOptions:choices('G1-A',["名額改成 18；地點由「西側入口」改回「東側入口」。", "名額改成 18；地點由「南側入口」改回「東側入口」。", "名額改成 18；地點由「西側入口」改成「北側入口」。", "名額維持 12；地點由「西側入口」改回「東側入口」。"]),
  locationLabel:"找到差異的資料位置",locationOptions:choices('G1-L',["A 卡原稿與 B 卡草稿的「地點」欄。", "A 卡原稿與 B 卡草稿的「時間」欄。", "A 卡原稿與 B 卡草稿的「名額」欄。"]),
  reasonFormat:'我們選＿＿，因為在＿＿看到＿＿',reasonMaxLength:160},
 g2:{artifactSchema:V4_GROUP_SCHEMA,
  question:"語音辨識是把說話聲音轉成文字。請比較 A 卡說話內容和 B 卡電腦寫出的草稿。哪裡不同？應把什麼改成什麼？",
  answerOptions:choices('G2-A',["「北邊服務台」改成「南邊服務台」。", "「東邊服務台」改成「南邊服務台」。", "「北邊服務台」改成「東邊服務台」。", "B 卡草稿不用修改。"]),
  locationLabel:"找到差異的資料位置",locationOptions:choices('G2-L',["A、B 卡中「服務台」前的方向字。", "A、B 卡中「領取」後的物品。", "A、B 卡開頭的活動名稱。"]),
  reasonFormat:'我們選＿＿，因為在＿＿看到＿＿',reasonMaxLength:160},
 g3:{artifactSchema:V4_GROUP_SCHEMA,
  question:"這裡只讀朗讀稿，不用播放聲音。B 卡哪份稿子和 A 卡原文相同？另一份的入口方向應改成什麼？",
  answerOptions:choices('G3-A',["選朗讀稿甲；朗讀稿乙的「西側入口」應改成「東側入口」。", "選朗讀稿乙；朗讀稿甲的「西側入口」應改成「東側入口」。", "選朗讀稿乙；朗讀稿甲的「東側入口」應改成「西側入口」。", "選朗讀稿甲；朗讀稿乙的「東側入口」應改成「西側入口」。"]),
  locationLabel:"找到差異的資料位置",locationOptions:choices('G3-L',["A、B 卡中 gate（入口）前的 east／west（東／西）。", "A、B 卡開頭的 Please（請）。", "A、B 卡的 use（使用）。"]),
  reasonFormat:'我們選＿＿，因為在＿＿看到＿＿',reasonMaxLength:160},
 g4:{artifactSchema:V4_GROUP_SCHEMA,
  question:"這裡的「字典」是代號對照表。把代號換回文字，叫做「還原」；連在一起的代號叫做「代號串」。請用 A 卡對照表，把 B 卡的代號換回文字。每個字都和原文相同嗎？對照表和代號合計幾格？比原文少幾格？",
  answerOptions:choices('G4-A',["文字：逐字相同；原文：24 格；對照表＋代號：12 格；少 12 格。", "文字：不同，只換回 20 格；原文：24 格；對照表＋代號：11 格；少 13 格。", "文字：逐字相同；原文：18 格；對照表＋代號：11 格；少 7 格。", "文字：逐字相同；原文：24 格；對照表＋代號：6 格；少 18 格。"]),
  locationLabel:"比較的資料位置",locationOptions:choices('G4-L',["原文和換回的文字；原文與「對照表＋代號」的格數。", "原文和還沒換回文字的 AAAAAA 外觀。", "只比較原文和代號的格數，不算對照表。"]),
  reasonFormat:'我們選＿＿，因為在＿＿看到＿＿',reasonMaxLength:160},
 g5:{artifactSchema:V4_GROUP_SCHEMA,
  question:"bytes（位元組）是檔案大小單位；數字越大，占的空間越多。先和組員確認 A 卡的交圖要求。你們應交哪個檔案？它比 B 卡最小的檔案多幾 bytes？再比較選定圖片與 B 卡最小圖，指出右下角的一處差異。可以用計算機。",
  answerOptions:choices('G5-A',["交 PNG 原圖 g-poster.png；比 B 卡最小檔多 14,818 bytes。", "交 PNG 原圖 g-poster.png；比 B 卡最小檔多 6,916 bytes。", "交 JPEG 較清晰版（j82）g-poster-j82.jpg；比 B 卡最小檔多 7,902 bytes。", "交 JPEG 較小版（j14）g-poster-j14.jpg；比 B 卡最小檔多 0 bytes。"]),
  locationLabel:"找到差異的資料位置",locationOptions:choices('G5-L',["右下①「GATE A（A 入口）／16:20」小字的邊緣。", "右下②白框底部三條細線的邊緣。", "左上③大片背景的顏色。"]),
  reasonFormat:'我們選＿＿，因為在＿＿看到＿＿',reasonMaxLength:160},
 g6:{artifactSchema:V4_GROUP_SCHEMA,
  question:"ZIP 壓縮檔可以把多個檔案裝在一起，像一個包裹；解壓縮（解包）就是把裡面的檔案取出。本頁只看清單，不用下載或操作檔案。版本是檔案修改的次序；v2 表示第 2 版。檔名最後的 .pdf、.png、.txt 叫「副檔名」，常用來辨認檔案格式（儲存資料的方式）。請比較 A 卡應交的檔案，和 B 卡打開 ZIP 後的檔案。哪個檔案需要更換？它的版本和集合時間，分別要從什麼改成什麼？",
  answerOptions:choices('G6-A',["更換 問卷報告.pdf：第 2 版改成第 3 版；集合 15:00 → 15:30。", "更換 問卷報告.pdf：第 1 版改成第 3 版；集合 14:30 → 15:30。", "更換 問卷報告.pdf：第 2 版改成第 4 版；集合 15:00 → 16:00。", "三個檔案都不用更換。"]),
  locationLabel:"找到差異的資料位置",locationOptions:choices('G6-L',["兩份清單的 問卷報告.pdf／版本與集合時間。", "兩份清單的 問卷報告.pdf／名額。", "兩份清單的 統計圖.png／版本。", "兩份清單的 說明.txt／集合方式。"]),
  reasonFormat:'我們選＿＿，因為在＿＿看到＿＿',reasonMaxLength:160},
};
export const V4_TOPICS=['修改轉換後的公告','檢查電腦聽寫的文字','檢查文字變聲音的內容','用代號壓縮並換回文字','依用途選圖片','打開 ZIP 後檢查檔案'].map((title,i)=>[title,V4_GROUP_MATERIALS['g'+(i+1)].question]);

export function v4Sources(groupId,role){
 const n=Number(groupId.slice(1)),t=GROUP_MATERIALS['T'+n];
 const sources=structuredClone(n===5?t.sources.filter(s=>s.id==='G-T5-poster'):t.sources);
 if(n===1){
  for(const s of sources)s.fields.title='問卷結果報告：成果展參加名額';
  sources[0].cardTitle='A 卡｜需求與 PDF 原稿';sources[0].note='名額改成 18。時間和地點請照原稿。';
  sources[1].cardTitle='B 卡｜轉成可編輯稿後的草稿';
 }
 if(n===2){
  sources.splice(2);for(const s of sources)s.text=s.text.replace('舞台開始前','成果展開始前');
  sources[0].cardTitle='A 卡｜受訪者說話的內容（文字版）';sources[1].cardTitle='B 卡｜電腦把說話轉成文字的草稿';
  sources[1].note='這裡只讀文字，不用開麥克風。';
 }
 if(n===3){
  sources.splice(2);sources[0].cardTitle='A 卡｜要轉成聲音的文字';sources[0].note='這段文字是導覽要說的內容。';
  sources[1].cardTitle='B 卡｜電腦朗讀的兩份稿子';sources[1].note='請讀每份朗讀稿和中文對照，再和原文比較。這裡只有文字稿，不用播放聲音。';
 }
 if(n===4){
  sources[0].text=sources[0].text.replaceAll('入口引導','問卷資料');
  sources[0].dictionary=sources[1].dictionary.replace('入口引導','問卷資料');
  sources[0].cardTitle='A 卡｜原文與代號對照表（字典）';
  sources[1]={id:'G-T4-dictionary',type:'text',text:sources[1].body,cardTitle:'B 卡｜收到的一串代號'};
  for(const s of sources)s.note='這題把每個中文字、代號和等號各算 1 格；換行不算。本題的 1 格就是 1 單位。先數原文，再數「對照表＋代號」共有幾格。這是練習計數的方法，與電腦實際占用的空間不同。';
 }
 if(n===5){
  const s=sources[0];s.variants=s.variants.filter(p=>role==='source'?p.endsWith('.png'):p.endsWith('.jpg'));
  s.cardTitle=role==='source'?'A 卡｜交圖要求與原圖':'B 卡｜兩張 JPEG 壓縮後的圖片';
  s.note=(role==='source'?'這張統計圖要印成海報，也要投影。你交的圖片必須保留原圖所有細節。右下角小字和細線都要保留。這次不限制檔案大小。':'')+'觀察區① GATE A（A 入口）、16:20 小字；②右下白框底部的三條細線；③左上大片背景。可以用計算機。';
  return [s];
 }
 if(n===6){
  for(const s of sources)for(const f of s.files)f.name=f.name.replace('公告.pdf','問卷報告.pdf').replace('圖示.png','統計圖.png');
  sources[0].cardTitle='A 卡｜應交清單';sources[1].cardTitle='B 卡｜打開成果.zip 後的檔案清單（模擬）';
 }
 return sources.filter((_,i)=>role==='source'?i===0:i>0);
}
// Format and safe text only; no semantic grading in the browser.
export function validateV4Reason(value){
 const reason=typeof value==='string'?value.trim():value;
 if(typeof reason!=='string'||!reason||[...reason].length>160||/[<>\u0000-\u001f\u007f]|(?:[a-z][a-z0-9+.-]*:\/\/|www\.|(?:https?|mailto|data|javascript):)/iu.test(reason))throw Object.assign(Error('invalid_reason'),{code:'invalid_reason'});
 const match=/^我們選(.+?)，因為在(.+?)看到(.+?)(?:[。．.]?)$/u.exec(reason);
 if(!match||match.slice(1).some(s=>!s.replace(/[\s_＿。．.]/gu,'')))throw Object.assign(Error('invalid_reason'),{code:'invalid_reason'});
 return reason;
}
// 12/7：理由不限句型。未照句型時，把已選的答案與位置套進伺服器要求的句型，原文接在「看到：」之後。
export function composeV4Reason(value,answerLabel,locationLabel){
 const raw=typeof value==='string'?value.replace(/\s+/gu,' ').trim():'';
 try{return validateV4Reason(raw);}catch{}
 if(!raw.replace(/[\s_＿。．.]/gu,'')||!answerLabel||!locationLabel)throw Object.assign(Error('invalid_reason'),{code:'invalid_reason'});
 return validateV4Reason(`我們選${answerLabel}，因為在${locationLabel}看到：${raw}`);
}
export function v4ArtifactLines(gid,a){
 if(a?.artifactSchema===V4_GROUP_SCHEMA){
  const m=V4_GROUP_MATERIALS[gid],find=(options,id)=>options?.find(o=>o.value===id)?.label||'舊版內容，請重新確認';
  return [`答案：${find(m?.answerOptions,a.answerId)}`,`${m?.locationLabel||'找到差異的資料位置'}：${find(m?.locationOptions,a.locationId)}`,`一句理由：${a.reasonText}`];
 }
 return ['這是舊版答案。請按「更新小組狀態」讀取新題，再和組員重新送出。',...Object.entries(a?.result||{}).map(([k,v])=>`${fieldLabel(k)}：${V4_LABELS[v]||(typeof v==='number'?v:'舊版內容，請重新確認')}`),`一句理由：${a?.reasonText||''}`];
}
const labels={editedFieldId:'修改的欄位',value:'修改後的內容',errorSpanId:'找到差異的資料位置',correctionCode:'修正結果',textId:'原文',audioId:'朗讀稿',directionCode:'從什麼轉成什麼',restoredTextId:'換回的文字',sizeRelationCode:'對照表加代號與原文占的格數',imageId:'要交的圖片',detailRef:'觀察位置',purposeCode:'圖片用途',packageId:'打開 ZIP 後的檔案',replaceFileId:'要更換的檔案'};
export const fieldLabel=k=>labels[k]||'舊版內容，請重新確認';
export const V4_LABELS={capacity:'名額',time:'時間',place:'地點',direction:'方向',south:'南邊',north:'北邊',unchanged:'不修改',
 'editable-conversion':'轉成可編輯稿後核對','rename-only':'只改檔名結尾','skip-other-fields':'不核對其他欄位',
 'speech-to-text':'語音轉文字','text-to-speech':'文字轉語音','skip-source-check':'沒有和說話內容比較','read-fluency-only':'只看句子讀起來順不順',
 'skip-text-check':'未核對原文','arbitrary-audio':'隨便選朗讀稿',lossless:'可完整還原的無損壓縮',lossy:'會捨棄內容的壓縮',
 'ignore-dictionary':'沒有計入字典','size-means-restoration':'只看大小就判斷能否換回原內容',smaller:'較小',equal:'相同',larger:'較大',
 'lossless-raster-transparent':'由小色點組成的圖片，完整保留細節','lossy-size-tradeoff':'少掉部分細節，讓檔案較小','smallest-only':'只挑最小檔案','extension-only':'只看副檔名',
 focus:'指定區域',edge:'邊緣','small-text':'小字',background:'背景','transparent-icon':'透明圖示','distant-poster':'海報／投影','smallest-file':'只求最小檔案',
 'lossless-archive':'ZIP 可完整還原原檔','auto-correct-archive':'以為 ZIP 會自動修正舊稿','count-only':'只核對檔數','zip-auto-updates':'以為 ZIP 會自動更新版本',
 notice:'報告公告',icon:'圖像',readme:'說明',none:'不用更換'};
