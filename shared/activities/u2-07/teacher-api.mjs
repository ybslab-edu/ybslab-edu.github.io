import {LESSONS} from './teacher-model.mjs?v=362be91826100234e31d63980c6f57cc35df571aceb2f2353a23719f9ba2f3db';

export function createTeacherApi({workerOrigin, getToken, fetcher = globalThis.fetch, timeoutMs = 20000}) {
  const origin = new URL(workerOrigin);
  if (origin.origin !== workerOrigin || origin.protocol !== 'https:' || !origin.hostname.endsWith('.workers.dev')
    || origin.username || origin.password || origin.port || typeof getToken !== 'function') throw Error('invalid_teacher_api');
  async function request(lessonId, body, {signal} = {}) {
    if (!Object.values(LESSONS).includes(lessonId)) throw Error('invalid_lesson');
    const token = await getToken();
    if (!token) throw Object.assign(new Error('login_required'), {code:'login_required'});
    const deadline=AbortSignal.timeout(timeoutMs), requestSignal=signal ? AbortSignal.any([signal,deadline]) : deadline;
    const response = await fetcher(`${workerOrigin}/u207/teacher/lessons/${lessonId}`, {
      method:body === undefined ? 'GET' : 'POST', credentials:'omit', cache:'no-store', redirect:'error', signal:requestSignal,
      headers:{Authorization:`Bearer ${token}`, ...(body === undefined ? {} : {'Content-Type':'application/json'})},
      ...(body === undefined ? {} : {body:JSON.stringify(body)})
    });
    let value;
    try{value=await response.json();}
    catch{throw Object.assign(new Error('invalid_response'),{status:response.status,
      code:response.status===401?'login_required':response.status===403?'owner_required':'temporarily_unavailable'});}
    if (!response.ok) throw Object.assign(new Error('teacher_request_failed'),
      {status:response.status, code:response.status === 401 && value.error !== 'reauth_required' ? 'login_required' : value.error});
    if (response.headers.get('cache-control') !== 'no-store' || !Object.hasOwn(value,'lesson'))
      throw Object.assign(new Error('invalid_response'),{code:'temporarily_unavailable'});
    return value;
  }
  return Object.freeze({get:(lessonId,options) => request(lessonId,undefined,options),
    save:(lessonId,body,options) => request(lessonId,body,options)});
}

// W7 supplies the existing owner class-view reader. Preserve its authorization and shard fallback.
export function createTeacherRosterLoader({readClassView}) {
  return async ({classKeys,cls,signal}) => {
    const rows = [];
    for (const classKey of classKeys) {
      const snapshots = await readClassView(classKey,{signal});
      for (const snapshot of Array.isArray(snapshots) ? snapshots : [snapshots]) {
        // Actual owner /class-view response: members, not the progress page's people.
        // A bare c922 may resolve only one shard. Refuse a silently incomplete roster.
        const siblingKeys=(snapshot.classOptions || []).map(o=>o.classKey).filter(k=>new RegExp(`^c${cls}(?:_[12])?$`).test(k));
        if(siblingKeys.some(k=>k!==snapshot.classKey && !classKeys.includes(k)))
          throw Object.assign(new Error('roster_shards_incomplete'),{code:'roster_shards_incomplete'});
        if(!Array.isArray(snapshot.members))throw Object.assign(new Error('invalid_roster'),{code:'invalid_roster'});
        for (const r of snapshot.members.filter(r=>r.active===true)) rows.push({subject:r.subject, classKey:snapshot.classKey, cls:r.cls,
          seat:r.seat, active:true});
      }
    }
    const {checkedRoster} = await import('./teacher-model.mjs?v=362be91826100234e31d63980c6f57cc35df571aceb2f2353a23719f9ba2f3db');
    return checkedRoster(rows,cls);
  };
}
