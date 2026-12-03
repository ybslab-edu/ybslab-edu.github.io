// The already approved ClassScore management reader. Its CORS remains unchanged.
export const OWNER_READER_ORIGIN='https://ybs-admin-formal.pyps89106.workers.dev';
export function createOwnerClassViewReader({client,origin,fetcher=globalThis.fetch}){
 return async(classKey,{signal}={})=>{
  if(origin!=='https://ybs-lab.web.app')throw Object.assign(Error('owner_hosting_required'),{code:'owner_hosting_required'});
  if(!/^c(?:922|920)_[12]$/.test(classKey))throw Object.assign(Error('explicit_shard_required'),{code:'explicit_shard_required'});
  const initial=client.state().profile;
  const current=()=>client.project==='ybs-lab'&&client.course==='115-g9'&&client.state().profile?.owner===true&&client.state().profile.uid===initial?.uid;
  if(!current())throw Object.assign(Error('owner_required'),{code:'owner_required'});
  const session=await client.session();
  if(!current()||session.app?.options?.projectId!=='ybs-lab'||session.auth.currentUser?.uid!==initial.uid)throw Object.assign(Error('owner_required'),{code:'owner_required'});
  const token=await session.auth.currentUser.getIdToken();
  if(!current())throw Object.assign(Error('owner_required'),{code:'owner_required'});
  const deadline=AbortSignal.timeout(20000);
  const response=await fetcher(OWNER_READER_ORIGIN+'/class-view',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
   signal:signal?AbortSignal.any([signal,deadline]):deadline,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
   body:JSON.stringify({course:'115-g9',classKey})});
  const value=await response.json();
  if(!current())throw Object.assign(Error('owner_required'),{code:'owner_required'});
  if(!response.ok)throw Object.assign(Error('roster_read_failed'),{status:response.status,code:value.error});
  if(response.headers.get('cache-control')!=='no-store'||value.classKey!==classKey||!Array.isArray(value.members)||!Array.isArray(value.classOptions))throw Error('invalid_roster');
  return {classKey,members:value.members.map(r=>({subject:r.subject,active:r.active,cls:r.cls,seat:r.seat})),
   classOptions:value.classOptions.map(r=>({classKey:r.classKey}))};
 };
}
