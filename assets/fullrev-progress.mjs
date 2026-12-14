import {preferCredit} from './fullrev-credit.mjs?v=a0159e250da153dbb0d270698e4fa387504d36cb7872e779d589f644fc87c733';
// PR3 不開放 list；本模組只消費受控服務已核對的最小投影，不讀私有 gate。
export const fail = code => Object.assign(new Error(code), {code});
export const int = (n, min = 0) => Number.isSafeInteger(n) && n >= min && n <= 1e9;
export const id = value => typeof value === 'string' && /^[\w-]{1,128}$/.test(value);
// v4 分組補登的 sid 是課堂來源識別，只用於活動 9 的成果投影；作答票仍用原 session 驗證。
const resultSid = (r,course) => id(r.sid) || course === '115-g9' && r.activity === 9 && r.unit === 2 && typeof r.sid === 'string'
  && /^u207-v4:u207v3-[1-9]\d{2}-\d{8}-p[1-8]$/.test(r.sid);
export const time = value => {
  if (typeof value?.toMillis === 'function') return value.toMillis();
  return typeof value === 'string' ? Date.parse(value) : NaN;
};
export function versions(value) {
  return value && int(value.gateVersion, 1) && int(value.classGateVersion, 1);
}
export const sameVersions = (a,b) => versions(a) && versions(b)
  && a.gateVersion === b.gateVersion && a.classGateVersion === b.classGateVersion;

// 摘要是 owner 專用最小投影；不補造 packed summary 沒有的歷史帳號欄位。
export function validBatchPeople(snapshot){
 if(snapshot.batchVersion!==1||snapshot.authorization?.owner!==true||!id(snapshot.authorization.uid)
   ||snapshot.authorization.provider!=='google.com'||!Array.isArray(snapshot.people)||snapshot.people.length>30)return false;
 const subjects=new Set(),seats=new Set();
 for(const p of snapshot.people){
  const seat=JSON.stringify([p.cls,p.seat]);
  if(!id(p.subject)||subjects.has(p.subject)||seats.has(seat)||!int(p.cls,100)||p.cls>999||!int(p.seat,1)||p.seat>60
   ||p.studentId!==null&&!id(p.studentId)||!['google.com','password','anonymous'].includes(p.provider))return false;
  subjects.add(p.subject);seats.add(seat);
 }
 return true;
}

// 未知控制資料不能變成空集合／0 分；先過濾再去重，避免舊 epoch 佔住新完成。
export function effectiveRecords(snapshot, {project,course,subject,activities}) {
  const unknown = reason => ({state:'unknown',reason,records:[],exclusions:[]});
  if (!snapshot || snapshot.schemaVersion !== 1 || snapshot.sourceProject !== project || snapshot.course !== course
      || snapshot.state !== 'confirmed' || snapshot.complete !== true || !versions(snapshot.controlVersions)
      || !Array.isArray(snapshot.records)) return unknown('control-unconfirmed');
  const selected = new Map(), validatedIds = new Map(), exclusions = [];
  const batch=snapshot.batchVersion===1;
  if(snapshot.batchVersion!==undefined&&!batch||batch&&!validBatchPeople(snapshot))return unknown('batch-invalid');
  const batchCounts=new Map(),batchKeys=new Set(),people=new Set(snapshot.people?.map(p=>p.subject));
  for (const r of snapshot.records) {
    if (!r || !id(r.subject) || subject && r.subject !== subject) return unknown('subject-mismatch');
    if(batch){
      const kind=r.source==='worker-guest-approved'?'guest':'formal',key=JSON.stringify([kind,r.subject,r.activity,r.round]),countKey=kind+':'+r.subject;
      const count=(batchCounts.get(countKey)||0)+1;
      if(!people.has(r.subject)||batchKeys.has(key)||count>121||!sameVersions(r.validity?.controlVersions,snapshot.controlVersions))return unknown('batch-invalid');
      batchKeys.add(key);batchCounts.set(countKey,count);
    }
    if (r.validity?.state === 'excluded') { exclusions.push({resultId:r.resultId,reason:r.validity.reason}); continue; }
    if (r.validity?.state !== 'effective' || !sameVersions(r.validity.controlVersions,snapshot.controlVersions)) return unknown('validity-unconfirmed');
    const a = activities.find(a => a.course === course && a.week === r.activity);
    const legacy = r.source === 'legacy-unverified';
    if (legacy) {
      if (course !== '115-g9' || r.schemaVersion !== 1 || !/^l_[a-f0-9]{64}$/.test(r.resultId)
          || r.displayPolicy !== 'migration-initial-epochs-v1' || r.provider !== 'password'
          || !a || !int(r.round) || r.round >= a.rounds.length || r.unit !== a.unit
          || r.unitEpoch !== 0 || r.roundEpoch !== 0
          || r.completedAt !== null && !Number.isFinite(time(r.completedAt))
          || !Number.isFinite(time(r.xpPolicySnapshot?.openedAt))) return unknown('legacy-invalid');
    } else if (r.source==='worker-guest-approved') {
      if(!id(r.approvalId)||!a||!int(r.round)||r.round>=a.rounds.length||!Number.isFinite(time(r.completedAt))
        || Object.hasOwn(r,'xpPolicySnapshot') && (!r.xpPolicySnapshot || !Number.isFinite(time(r.xpPolicySnapshot.openedAt))
          || !batch&&(!id(r.xpPolicySnapshot.classKey) || !['configVersion','gateVersion','classGateVersion'].every(k=>int(r.xpPolicySnapshot[k],1)))) )return unknown('guest-invalid');
    } else if (r.schemaVersion !== 1 || r.source !== 'worker-validated' || !id(r.resultId)
        || !batch&&(!id(r.uid)||!resultSid(r,course)||!id(r.classKeyAtPass)||!int(r.bindingVersion,1))
        || !(batch&&r.provider===undefined)&&!['google.com','password','anonymous'].includes(r.provider) || !a
        || !int(r.round) || r.round >= a.rounds.length || r.unit !== a.unit
        || !int(r.configVersion,1) || !int(r.unitEpoch) || !int(r.roundEpoch)
        || typeof r.contentVersion !== 'string' || !/^[^/]{1,64}$/.test(r.contentVersion)
        || !/^[a-f0-9]{64}$/.test(r.contentHash) || !id(r.graderVersion)
        || !Number.isFinite(time(r.completedAt)) || batch&&!Number.isFinite(time(r.xpPolicySnapshot?.openedAt))) return unknown('result-invalid');
    const key = JSON.stringify([r.subject,r.activity,r.round]);
    if (r.source==='worker-validated') {
      if (validatedIds.has(key) && validatedIds.get(key) !== r.resultId) return unknown('completion-collision');
      validatedIds.set(key,r.resultId);
    }
    const old = selected.get(key);
    // 同關有已採計（正式或老師已核可）與未核可匿名並存時，一律顯示已採計那筆；共用的 preferCredit 不動。
    const credited = x => x.provider !== 'anonymous' || x.source === 'worker-guest-approved';
    if (old && credited(old) !== credited(r) ? !credited(r) : !preferCredit(r,old)) continue;
    selected.set(key,{...r,...(r.source==='worker-guest-approved'?{provider:'anonymous'}:{}),course});
  }
  return {state:'confirmed',records:[...selected.values()],exclusions};
}

// 學生只容錯單筆成果；身分、控制版、完整性仍須整份確認。教師採計保持嚴格。
const recordIssue=(r,reason)=>({...(int(r?.activity,1)?{activity:r.activity}:{}),
  ...(int(r?.round)?{round:r.round}:{}),...(id(r?.resultId)?{resultId:r.resultId}:{}),reason});
function collectStudentRecords(snapshot,options){
  const valid=[],ignoredRecords=[],formal=new Map();
  for(const r of snapshot.records){
    const checked=effectiveRecords({...snapshot,records:[r]},options);
    if(checked.state!=='confirmed'){ignoredRecords.push(recordIssue(r,checked.reason));continue;}
    if(r.source!=='worker-validated'||r.validity.state!=='effective'){valid.push(r);continue;}
    const key=JSON.stringify([r.subject,r.activity,r.round]),old=formal.get(key);
    if(!old){formal.set(key,r);continue;}
    // 沿用既有 XP／首次完成優先；完全同分同時才以 resultId 穩定決勝。
    const credited=x=>x.provider!=='anonymous';
    const preferred=credited(r)!==credited(old)?credited(r):preferCredit(r,old)||!preferCredit(old,r)&&r.resultId<old.resultId;
    if(old.resultId!==r.resultId)ignoredRecords.push(recordIssue(preferred?old:r,'completion-collision'));
    if(preferred)formal.set(key,r);
  }
  const winners=new Set([...valid,...formal.values()]);
  return {records:snapshot.records.filter(r=>winners.delete(r)),ignoredRecords};
}
// delta 會從原始快取重算；同一異常不可累加，也不能抹掉既有提醒。
// 以同位置／識別／原因的筆數取聯集，保留缺識別的多筆異常。
function mergeIgnoredRecords(previous,current){
  const records=[...(previous||[])],remaining=new Map();
  const key=r=>JSON.stringify([r.activity,r.round,r.resultId,r.reason]);
  for(const r of records)remaining.set(key(r),(remaining.get(key(r))||0)+1);
  for(const r of current){const k=key(r),count=remaining.get(k)||0;
    if(count)remaining.set(k,count-1);else records.push(r);
  }
  return records;
}
export function studentProgress(snapshot,options){
  const envelope=effectiveRecords({...snapshot,records:[]},options);
  if(envelope.state!=='confirmed')throw fail(envelope.reason);
  if(!Array.isArray(snapshot.records)||!id(options.subject)||snapshot.subject!==options.subject
    ||snapshot.batchVersion!==undefined)throw fail('subject-mismatch');
  const {records,ignoredRecords}=collectStudentRecords(snapshot,options);
  return {...snapshot,records,ignoredRecords:mergeIgnoredRecords(snapshot.ignoredRecords,ignoredRecords),
    ...(snapshot.guestRecords===undefined?{}:{guestRecords:records.filter(r=>r.source==='worker-guest-approved')})};
}
// 教師仍拒絕不完整成績；只把已讀投影的異常位置附在錯誤，不增查詢。
export function progressFailure(snapshot,options,reason){
  const envelope=effectiveRecords({...snapshot,records:[]},options);
  const ignoredRecords=envelope.state==='confirmed'&&Array.isArray(snapshot.records)
    ?collectStudentRecords(snapshot,options).ignoredRecords:[];
  return Object.assign(fail(reason),{ignoredRecords});
}
export const ignoredNotice=value=>value?.ignoredRecords?.length
  ?`有 ${value.ignoredRecords.length} 筆紀錄待老師確認，XP 可能暫時少算`:'';

export function growth(snapshot, options, xp) {
  let projection=snapshot;
  if(snapshot?.subject===options.subject&&id(options.subject)&&!snapshot.batchVersion&&!snapshot.people?.length){
    try{projection=studentProgress(snapshot,options);}catch(error){return {state:'unknown',reason:error.code,records:[],ignoredRecords:[],totalXP:null};}
  }
  const valid = {...effectiveRecords(projection,options),ignoredRecords:projection?.ignoredRecords||[]};
  if (valid.state !== 'confirmed') return {...valid,totalXP:null};
  return confirmedGrowth(valid,options,xp);
}
function confirmedGrowth(valid, options, xp, accountProjection = false) {
  // 只有已核可事件可計入匿名來源成果；匿名登入本身仍不能取得永久 XP。
  if (options.provider === 'anonymous' && !accountProjection || valid.records.some(r=>r.provider==='anonymous'&&r.source!=='worker-guest-approved')) {
    const pendingRecords=valid.records.filter(r=>r.provider==='anonymous'&&r.source!=='worker-guest-approved');
    const result=xp.calculate(options.activities,valid.records.filter(r=>r.provider!=='anonymous'||r.source==='worker-guest-approved'),{worker:true});
    for(const a of result.activities)for(const r of a.rounds)r.teacherPending=pendingRecords.some(p=>p.activity===a.activity&&p.round===a.rounds.indexOf(r));
    return {...valid,...result,ignoredRecords:valid.ignoredRecords||[],state:'unknown',reason:'guest-xp-policy-pending',totalXP:null,pendingRecords};
  }
  const result = xp.calculate(options.activities,valid.records,{worker:true});
  const uncertain = result.activities.some(a => a.rounds.some(r => r.onTimeState === 'unknown'));
  return {...valid,...result,ignoredRecords:valid.ignoredRecords||[],state:uncertain?'unknown':'confirmed',
    reason:uncertain?'xp-snapshot-missing':null,totalXP:uncertain?null:result.totalXP};
}

// 與學生使用相同有效集合及 XP 核心；unknown 不產生可下載成績檔。
export function exportRows(snapshot, options, xp) {
  if(snapshot?.ignoredRecords?.length)throw Object.assign(fail('export-unconfirmed'),{ignoredRecords:snapshot.ignoredRecords});
  const valid = effectiveRecords(snapshot,options);
  if (valid.state !== 'confirmed') throw progressFailure(snapshot,options,'export-unconfirmed');
  if (!Array.isArray(snapshot.people)) throw fail('roster-unconfirmed');
  const subjects = new Set();
  for (const person of snapshot.people) {
    if (!id(person.subject) || subjects.has(person.subject) || !int(person.cls,100) || person.cls > 999
        || !int(person.seat,1) || person.seat > 60) throw fail('roster-unconfirmed');
    subjects.add(person.subject);
  }
  // 整份投影只核對一次；先按主體分組，避免每位學生重掃全班紀錄。
  const bySubject = new Map();
  for (const record of valid.records) {
    if (!subjects.has(record.subject)) throw fail('roster-unconfirmed');
    if (!bySubject.has(record.subject)) bySubject.set(record.subject,[]);
    bySubject.get(record.subject).push(record);
  }
  const rows = [['班級','座號','活動','關卡','狀態','完成時間','XP','結果識別']];
  for (const person of snapshot.people) {
    const records = bySubject.get(person.subject) || [];
    const progress = confirmedGrowth({state:'confirmed',records,exclusions:[]},
      {...options,subject:person.subject,provider:person.provider},xp,true);
    if (progress.state !== 'confirmed' && progress.reason !== 'guest-xp-policy-pending') throw fail('xp-unconfirmed');
    for (const a of options.activities) for (let round=0;round<a.rounds.length;round++) {
      const record = records.find(r => r.activity === a.week && r.round === round);
      const detail = progress.activities?.find(v => v.activity === a.week)?.rounds[round];
      rows.push([person.cls,person.seat,a.title,a.rounds[round],record?(record.source==='legacy-unverified'?'舊紀錄過關（未驗證）':'已確認過關'):'尚未過關',
        record?.completedAt || '',progress.totalXP === null ? '待確認' : detail?.totalXP || 0,record?.resultId || record?.approvalId || '']);
    }
    rows.push([person.cls,person.seat,'合計','','','',progress.totalXP === null?'待確認':progress.totalXP,'']);
  }
  return rows;
}
