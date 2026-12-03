import {createTeacherApi,createTeacherRosterLoader} from './teacher-api.mjs?v=362be91826100234e31d63980c6f57cc35df571aceb2f2353a23719f9ba2f3db';
import {mountTeacherView} from './teacher-view.mjs?v=362be91826100234e31d63980c6f57cc35df571aceb2f2353a23719f9ba2f3db';

// W7 calls after its existing owner login. No token, UID or class roster enters URL/storage.
export async function mountU207TeacherPage({host,client,workerOrigin,readClassView,fetcher}) {
  const initial=client.state().profile;
  if(!initial?.owner || client.course!=='115-g9' || client.project!=='ybs-lab') throw Error('owner_required');
  const uid=initial.uid;
  let ui,disposed=false;
  function owner(){
    const profile=client.state().profile;
    if(disposed || !profile?.owner || profile.uid!==uid)throw Object.assign(new Error('owner_required'),{code:'owner_required'});
  }
  const api=createTeacherApi({workerOrigin,fetcher,getToken:async()=>{
    owner();const session=await client.session();owner();
    if(session.app?.options?.projectId!=='ybs-lab' || session.auth.currentUser?.uid!==uid)throw {code:'owner_required'};
    const token=await session.auth.currentUser.getIdToken();owner();return token;
  }});
  const roster=createTeacherRosterLoader({readClassView});
  ui=mountTeacherView(host,{api,loadRoster:async options=>{owner();const value=await roster(options);owner();return value;}});
  const unsubscribe=client.subscribe?.(()=>{
    try{owner();}catch{ui.clear();}
  });
  return {dispose(){disposed=true;unsubscribe?.();ui.dispose();}};
}
