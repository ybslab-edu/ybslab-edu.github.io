// 教師自己的成長只作前端展示；不使用帳號、學生紀錄、儲存或 API。
export const TEACHER_XP = Object.freeze({teacher:true, level:'∞', title:'打雜的', totalXP:'∞',
  floor:'∞', next:null, remaining:0, progress:1});

export function teacherGrowth(activities, xp) {
  const records = activities.flatMap(a => a.rounds.map((_, round) => ({
    course:a.course, activity:a.week, round, at:a.openedAt
  })));
  return {...xp.calculate(activities, records), ...TEACHER_XP, state:'confirmed'};
}

export function renderTeacherXP($) {
  $('xp-header').hidden = $('xp-detail').hidden = false;
  $('xp-level').textContent = '∞ 級｜打雜的';
  $('xp-total').textContent = '∞ XP';
  $('xp-progress').hidden = false;
  $('xp-progress').value = 1;
  $('xp-progress').setAttribute('aria-label', '∞ 級｜打雜的・升級進度 100%');
  $('xp-next').textContent = '∞ 級｜打雜的・∞ XP';
}
