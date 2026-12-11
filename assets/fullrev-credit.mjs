// Keep this pure contract identical in ClassScore and YBS; filter validity before selection.
export const creditTime = r => r?.completedAt == null ? NaN : r.completedAt instanceof Date ? r.completedAt.getTime()
  : typeof r.completedAt?.toMillis === 'function' ? r.completedAt.toMillis()
  : typeof r.completedAt === 'number' ? r.completedAt : Date.parse(r.completedAt);
// Compare the per-round award before first-pass tie breaking for the releases
// opened by the final legacy rule. Other activities keep their existing policy.
export const creditBonus = r => {
  if (r.source === 'worker-guest-approved' && !Object.hasOwn(r, 'xpPolicySnapshot')) return 0;
  const opened = creditTime({completedAt:r.xpPolicySnapshot?.openedAt}), completed = creditTime(r);
  if (!Number.isFinite(opened) || r.provider === 'anonymous' && r.source !== 'worker-guest-approved') return -1;
  return completed >= opened && completed <= opened + 7 * 86400000 ? 5 : 0;
};
export function preferCredit(next, old) {
  if (!old) return true;
  if ([8,9].includes(next.activity)) {
    const difference = creditBonus(next) - creditBonus(old);
    if (difference) return difference > 0;
  }
  // Equal XP uses the earliest completion, so progress and completion ranks
  // share the same credited time. Source and approval ID only break time ties.
  const a = creditTime(next), b = creditTime(old);
  // Preserve undated historical credit without inventing a completion rank.
  if (Number.isFinite(b) && (!Number.isFinite(a) || a < b)) return true;
  if (!Object.is(a, b)) return false;
  const guest = r => r.source === 'worker-guest-approved';
  if (guest(next) !== guest(old)) return !guest(next);
  if (guest(next)) return String(next.approvalId) < String(old.approvalId);
  return next.source === 'legacy-unverified';
}
export function selectCredits(records) {
  const selected = new Map();
  for (const r of records) {
    const key = JSON.stringify([r.subject, r.activity, r.round]);
    if (preferCredit(r, selected.get(key))) selected.set(key, r);
  }
  return [...selected.values()];
}
