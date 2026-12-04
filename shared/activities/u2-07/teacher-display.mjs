import {GROUP_MATERIALS, SOURCE_LOCATIONS} from './materials.mjs?v=40ca0c386fcb108c5dfa174861c2a11d6ed4a7c1221590b32c514d396f1cc01c';

const WORDS = {
  capacity:'名額', time:'時間', place:'地點', direction:'方向差異', south:'南邊', north:'北邊', unchanged:'保持原文',
  'text-to-speech':'文字 → 語音', 'speech-to-text':'語音 → 文字', 'g-east':'東門朗讀', 'g-west':'西門朗讀',
  smaller:'含字典較小', equal:'含字典一樣大', larger:'含字典較大',
  'g-icon.png':'PNG 透明圖示', 'g-icon-j82.jpg':'JPEG 圖示・較清晰', 'g-icon-j14.jpg':'JPEG 圖示・較小',
  'g-poster.png':'PNG 海報', 'g-poster-j82.jpg':'JPEG 海報・較清晰', 'g-poster-j14.jpg':'JPEG 海報・較小',
  focus:'指定觀察區', edge:'角色邊緣', 'small-text':'小字與細線', background:'背景',
  'transparent-icon':'透明圖示', 'distant-poster':'遠觀海報', 'smallest-file':'最小檔案',
  notice:'公告.pdf', icon:'圖示.png', readme:'說明.txt', none:'不需更換',
  'editable-conversion':'轉成可編輯形式', 'rename-only':'只改副檔名', 'skip-other-fields':'略過其他欄位',
  'skip-source-check':'略過來源核對', 'read-fluency-only':'只看語句通順', 'skip-text-check':'略過原文核對',
  'arbitrary-audio':'任選音檔', lossless:'可以完整還原', lossy:'捨棄部分內容',
  'ignore-dictionary':'未計字典', 'size-means-restoration':'只用大小判斷還原',
  'lossless-raster-transparent':'無損點陣圖與透明背景', 'lossy-size-tradeoff':'有損細節與大小取捨',
  'smallest-only':'只看最小檔', 'extension-only':'只看副檔名', 'white-is-transparent':'把白底當透明',
  'lossless-archive':'無損打包與還原', 'auto-correct-archive':'假設打包會校正內容',
  'count-only':'只核對檔數', 'zip-auto-updates':'假設 ZIP 自動更新',
  evidence:'證據', question:'提問', suggestion:'建議'
};
export const sourceName = id => SOURCE_LOCATIONS.find(s => s.id === id)?.label || id;
const word = v => WORDS[v] || SOURCE_LOCATIONS.find(s => s.id === v)?.label || String(v ?? '');
export function resultText(card) {
  const r = card.artifact?.result;
  if (!r) return '等待這一組的發現';
  switch (card.topicId) {
    case 'T1': return `${word(r.editedFieldId)} → ${r.value}`;
    case 'T2': return `${word(r.errorSpanId)} → ${word(r.correctionCode)}`;
    case 'T3': return `${word(r.directionCode)}｜${word(r.audioId)}`;
    case 'T4': case 'T8': return `${String(r.restoredTextId).endsWith('-original')?'還原為原文':String(r.restoredTextId).endsWith('-body-only')?'保留代號串':word(r.restoredTextId)}｜${word(r.sizeRelationCode)}`;
    case 'T5': case 'T7': return `${word(r.imageId)}｜${word(r.purposeCode)}`;
    case 'T6': return `更換：${word(r.replaceFileId)}`;
    default: return '';
  }
}
export const claimText = a => word(a?.claimCode);
export const alternativeText = a => word(a?.alternativeCode);
export const reviewKind = kind => word(kind);

// Public G-source worked examples only. These never become student artifacts or count as submissions.
export function teacherExample(topicId,count) {
  const results = {
    T1:{editedFieldId:'capacity',value:18}, T2:{errorSpanId:'direction',correctionCode:'south'},
    T3:{textId:'G-T3-text',audioId:'g-east',directionCode:'text-to-speech'},
    T4:{restoredTextId:'G-T4-original',sizeRelationCode:'smaller'},
    T5:{imageId:count === 6 ? 'g-icon.png' : 'g-poster-j82.jpg',detailRef:count === 6 ? 'edge' : 'small-text',purposeCode:count === 6 ? 'transparent-icon' : 'distant-poster'},
    T6:{packageId:'G-T6-unpacked',replaceFileId:'notice'},
    T7:{imageId:'g-icon.png',detailRef:'background',purposeCode:'transparent-icon'},
    T8:{restoredTextId:'G-T8-original',sizeRelationCode:'larger'}
  };
  const descriptions = {
    T1:['editable-conversion','轉換後修改名額，時間與地點仍須逐欄核對。','rename-only'],
    T2:['speech-to-text','口述成文後仍要比對逐字稿，南邊不能誤寫成北邊。','read-fluency-only'],
    T3:['text-to-speech','東門原文對應東門朗讀，來源是文字，輸出是聲音。','skip-text-check'],
    T4:['lossless','原文 24 單位，字典 6 加代號串 6 共 12；完整還原與大小分開核對。','ignore-dictionary'],
    T5:count === 6 ? ['lossless-raster-transparent','透明圖示比較棋盤背景與邊緣；PNG 符合這次用途。','smallest-only']
      : ['lossy-size-tradeoff','遠觀海報可取捨細節與大小；壓縮後遺失的細節不能完整還原。','extension-only'],
    T6:['lossless-archive','解包仍有三檔，公告卻是舊版；應換成 v3、集合 15:30。','count-only'],
    T7:['lossless-raster-transparent','棋盤底可看見透明背景；白色矩形不是透明。','white-is-transparent'],
    T8:['lossless','原文 4 單位，字典 6 加代號 1 共 7；可以完整還原卻更大。','size-means-restoration']
  };
  const [claimCode,reasonText,alternativeCode] = descriptions[topicId];
  const topic = GROUP_MATERIALS[topicId];
  const evidenceRefs = topic.byGroupCount?.[count].sourceIds || topic.sources.filter(s => s.type !== 'tool').map(s => s.id).slice(0,2);
  return {result:results[topicId],claimCode,reasonText,alternativeCode,evidenceRefs};
}
