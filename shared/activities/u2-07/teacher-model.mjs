import {groupPlan, GROUP_MATERIALS, SOURCE_LOCATIONS} from './materials.mjs?v=40ca0c386fcb108c5dfa174861c2a11d6ed4a7c1221590b32c514d396f1cc01c';

export const PHASES = ['setup', 'group', 'gallery', 'check', 'closed'];
export const PHASE_LABELS = {setup:'課前設定', group:'組內互學', gallery:'展示與回饋', check:'個人檢核', closed:'課堂結束'};
export const LESSONS = {922:'u207v3-922-20261207-p5', 920:'u207v3-920-20261214-p7'};
export const clone = value => structuredClone(value);
const requireThat = (ok, code) => { if (!ok) throw Object.assign(new Error(code), {code}); };
const stable = value => JSON.stringify(value && typeof value === 'object'
  ? Array.isArray(value) ? value.map(v => JSON.parse(stable(v)))
    : Object.fromEntries(Object.keys(value).sort().map(k => [k, JSON.parse(stable(value[k]))])) : value);
const same = (a,b) => stable(a) === stable(b);
const materialId = (topic,count) => topic === 'T5' ? `G-T5-${count === 6 ? 'six' : 'poster'}` : `G-${topic}`;
const fields = ['cls','classKeys','members','groups','opensAt','closesAt','phase'];
export function settingsFromLesson(lesson) {
  return {...Object.fromEntries(fields.map(k => [k,clone(lesson[k])])), expectedAssignmentVersion:lesson.assignmentVersion};
}
// Input is an owner-authorized roster projection, never a pasted list or a student claim.
export function checkedRoster(rows, cls) {
  requireThat([922,920].includes(cls) && Array.isArray(rows) && rows.length > 0 && rows.length <= 60, 'invalid_roster');
  const subjects = new Set(), seats = new Set();
  return rows.map(r => {
    requireThat(r?.cls === cls && /^[\w-]{1,128}$/.test(r.subject) && /^[\w-]{1,40}$/.test(r.classKey)
      && Number.isInteger(r.seat) && r.seat >= 1 && r.seat <= 60 && r.active === true, 'invalid_roster');
    requireThat(!subjects.has(r.subject) && !seats.has(r.seat), 'roster_conflict');
    subjects.add(r.subject); seats.add(r.seat);
    return {subject:r.subject, classKey:r.classKey, cls, seat:r.seat, active:true};
  }).sort((a,b) => a.seat-b.seat);
}
export function createSettings({cls, roster, count = 6, opensAt = '', closesAt = ''}) {
  roster = checkedRoster(roster, cls);
  requireThat([6,7,8].includes(count) && (cls !== 922 || count === 6) && roster.length >= count, 'invalid_group_count');
  const members = {}, groups = {}, plan = groupPlan(count);
  let offset = 0;
  plan.forEach((p,i) => {
    // 25 / 6 -> 4,4,4,4,4,5. Teacher still confirms each seat against the physical zones.
    const size = Math.floor(roster.length/count) + (i >= count-roster.length%count ? 1 : 0);
    const people = roster.slice(offset, offset+size); offset += size;
    people.forEach(r => { members[r.subject] = {classKey:r.classKey, groupId:`g${i+1}`, active:true}; });
    groups[`g${i+1}`] = {topicId:p.topicId, materialId:materialId(p.topicId,count),
      publisherSubject:people[0].subject, reviewTargetGroupId:`g${p.reviewGroupNumber}`};
  });
  return {expectedAssignmentVersion:0, cls, classKeys:[...new Set(roster.map(r => r.classKey))], members, groups, opensAt, closesAt, phase:'setup'};
}
export function validateSettings(next, {snapshot = null, roster = []} = {}) {
  const old = snapshot?.lesson, count = Object.keys(next.groups || {}).length;
  requireThat([922,920].includes(next.cls) && [6,7,8].includes(count) && (next.cls !== 922 || count === 6), 'invalid_group_count');
  requireThat(Number.isSafeInteger(next.expectedAssignmentVersion) && next.expectedAssignmentVersion === (old?.assignmentVersion ?? 0), 'assignment_changed');
  requireThat(PHASES.includes(next.phase) && (!old ? next.phase === 'setup'
    : next.phase === old.phase || next.phase === 'closed' || PHASES.indexOf(next.phase) === PHASES.indexOf(old.phase)+1), 'phase_order');
  const open = Date.parse(next.opensAt), close = Date.parse(next.closesAt);
  requireThat(Number.isFinite(open) && Number.isFinite(close) && close > open && close-open <= 3600000
    && [next.opensAt,next.closesAt].every(v => /T.*(?:Z|[+-]\d\d:\d\d)$/.test(v)), 'invalid_window');
  requireThat(Array.isArray(next.classKeys) && next.classKeys.length > 0 && new Set(next.classKeys).size === next.classKeys.length, 'invalid_class_keys');
  const assignmentChanged = !old || !same([old.members,old.groups,old.classKeys],[next.members,next.groups,next.classKeys]);
  const subjects = Object.keys(next.members || {});
  requireThat(subjects.length >= count && subjects.length <= 60, 'invalid_members');
  const known = assignmentChanged ? checkedRoster(roster,next.cls) : roster;
  for (const [s,m] of Object.entries(next.members)) {
    requireThat(next.groups[m.groupId] && next.classKeys.includes(m.classKey) && typeof m.active === 'boolean', 'invalid_members');
    if (assignmentChanged) requireThat(known.some(r => r.subject === s && r.classKey === m.classKey), 'roster_mismatch');
  }
  requireThat(next.classKeys.every(k => Object.values(next.members).some(m => m.classKey === k)), 'unused_class_key');
  if (assignmentChanged) requireThat(known.every(r => next.members[r.subject]), 'roster_mismatch');
  for (let i=1; i<=count; i++) {
    const g = next.groups[`g${i}`], before = old?.groups[`g${i}`];
    requireThat(g && g.topicId === `T${i}` && g.materialId === materialId(g.topicId,count)
      && next.members[g.publisherSubject]?.groupId === `g${i}` && next.members[g.publisherSubject].active
      && g.reviewTargetGroupId !== `g${i}` && next.groups[g.reviewTargetGroupId], 'invalid_groups');
    if (!old || old.phase === 'setup') continue;
    requireThat(count === Object.keys(old.groups).length && before?.topicId === g.topicId && before.materialId === g.materialId, 'settings_frozen');
    const published = snapshot.groups.find(d => d.groupId === `g${i}`);
    const own = members => Object.fromEntries(Object.entries(members).filter(([,m]) => m.groupId === `g${i}`));
    requireThat(same(own(old.members),own(next.members)) || old.phase === 'group' && !published, 'published_members_frozen');
    requireThat(before.publisherSubject === g.publisherSubject || old.phase === 'group' && !published, 'publisher_frozen');
    requireThat(before.reviewTargetGroupId === g.reviewTargetGroupId || old.phase === 'gallery' && !published?.review, 'review_target_frozen');
    if (before.reviewTargetGroupId !== g.reviewTargetGroupId)
      requireThat(snapshot.groups.some(d => d.groupId === g.reviewTargetGroupId && d.artifact), 'target_unpublished');
  }
  if (old) {
    requireThat(next.cls === old.cls, 'roster_mismatch');
    if (old.phase !== 'setup') requireThat(same([old.classKeys,old.opensAt,old.closesAt],[next.classKeys,next.opensAt,next.closesAt]), 'settings_frozen');
    if (assignmentChanged) for (const s of Object.keys(old.members))
      requireThat(same(old.members[s],next.members[s]) || !snapshot.eNotes?.[s], 'note_membership_frozen');
  }
  return next;
}

// Construct a new object at every nesting level. Never pass teacher responses to the projector.
export function projectBoard({lesson,groups = []}, examples = {}) {
  if (!lesson) return [];
  return Object.entries(lesson.groups).map(([groupId,g]) => {
    const d = groups.find(d => d.groupId === groupId && d.topicId === g.topicId && d.materialId === g.materialId);
    const a = d?.artifact || examples[g.topicId];
    const keys = {T1:['editedFieldId','value'],T2:['errorSpanId','correctionCode'],T3:['textId','audioId','directionCode'],
      T4:['restoredTextId','sizeRelationCode'],T5:['imageId','detailRef','purposeCode'],T6:['packageId','replaceFileId'],
      T7:['imageId','detailRef','purposeCode'],T8:['restoredTextId','sizeRelationCode']}[g.topicId] || [];
    const scalar = v => typeof v === 'string' ? v.slice(0,160) : Number.isFinite(v) ? v : '';
    return {groupId, topicId:g.topicId, title:GROUP_MATERIALS[g.topicId]?.title || '',
      origin:d?.artifact ? 'student' : a ? 'teacher' : 'missing',
      artifact:a ? {result:Object.fromEntries(keys.map(k => [k,scalar(a.result?.[k])])),
        claimCode:scalar(a.claimCode), alternativeCode:scalar(a.alternativeCode), reasonText:scalar(a.reasonText),
        evidenceRefs:(a.evidenceRefs || []).filter(s => SOURCE_LOCATIONS.some(r => r.id === s)).slice(0,2)} : null,
      review:d?.review ? {targetGroupId:/^g[1-8]$/.test(d.review.targetGroupId) ? d.review.targetGroupId : '',
        kind:scalar(d.review.kind), evidenceRef:scalar(d.review.evidenceRef), text:scalar(d.review.text)} : null};
  });
}
export function missingWork(snapshot) {
  const ids = Object.keys(snapshot.lesson?.groups || {});
  return {artifacts:ids.filter(g => !snapshot.groups.some(d => d.groupId === g && d.artifact)),
    reviews:ids.filter(g => !snapshot.groups.some(d => d.groupId === g && d.review)),
    notes:Object.entries(snapshot.lesson?.members || {}).filter(([s,m]) => m.active && !snapshot.eNotes?.[s]).map(([s]) => s)};
}

export const TEACHER_ERRORS = {
  invalid_roster:'名冊資料不完整或班級不符，請重新讀取。', roster_conflict:'同班座號或身分重複，請先核對分片。',
  roster_shards_incomplete:'此班另有分片，請明確填入全部分片代碼後重新核對。',
  invalid_group_count:'922 固定六組；920 可選六至八組，每組至少一人。', invalid_window:'請填含時區且不超過 60 分鐘的課堂時間。',
  invalid_members:'每人須有一組，交付員須為本組在場成員。', invalid_groups:'請核對主題、交付員與不同組的回饋對象。',
  roster_mismatch:'設定與核對名冊不符，請重新讀取核對。', assignment_changed:'其他分頁已更改設定，請手動更新後重新確認。',
  phase_order:'階段只能逐步前進，或直接結束課堂。', settings_frozen:'互學開始後，班級、主題與時間不能更改。',
  published_members_frozen:'已發布組員不能更改。', publisher_frozen:'已發布後不能更換交付員。',
  review_target_frozen:'只能在展示階段更改尚未送出回饋的對象。', target_unpublished:'新回饋對象須已發布成果。',
  note_membership_frozen:'這位學生已交短記，原組別須保留。', owner_required:'教師權限已失效，請重新以課程擁有者登入。',
  reauth_required:'請重新驗證教師 Google 身分（十分鐘內）。', login_required:'請先登入教師帳號。',
  lesson_closed:'課堂已結束或逾時，僅可查看或結束課堂。', read_throttled:'請間隔至少 5 秒再手動更新。',
  tab_hidden:'請回到這個分頁再更新。', temporarily_unavailable:'暫時無法確認，保留當頁設定；請稍後手動重試。'
};
export const explainTeacherError = e => TEACHER_ERRORS[e?.code] || '無法完成操作，請手動更新核對設定與權限。';
