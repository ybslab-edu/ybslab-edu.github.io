import {createBrowserClient} from './fullrev-client.mjs?v=40ca0c386fcb108c5dfa174861c2a11d6ed4a7c1221590b32c514d396f1cc01c';
import {mountU207TeacherPage} from '../shared/activities/u2-07/teacher-entry.mjs?v=40ca0c386fcb108c5dfa174861c2a11d6ed4a7c1221590b32c514d396f1cc01c';
import {createOwnerClassViewReader} from './u207-owner-roster.mjs?v=40ca0c386fcb108c5dfa174861c2a11d6ed4a7c1221590b32c514d396f1cc01c';
// Uses the existing owner login and cooperation authorization. No direct roster reads.
const login=document.createElement('section'),host=document.createElement('main');
login.className=host.className='u207-teacher';host.id='u207-teacher';
const title=document.createElement('h1');title.textContent='志工成果展・教師課堂';
const status=document.createElement('p');status.setAttribute('role','status');
const button=document.createElement('button');button.type='button';button.textContent='教師登入';
const logout=document.createElement('button');logout.type='button';logout.textContent='登出';logout.hidden=true;
login.append(title,status,button,logout);document.body.replaceChildren(login,host);
let client,ui,revision=0,mountedKey='';
try{
 client=await createBrowserClient(YBS_FULLREV_CONFIG);
 const problem=()=>{status.textContent='教師驗證或課堂讀取未完成，請重新登入。';};
 client.subscribe(state=>{
  logout.hidden=!state.profile;button.hidden=!!state.profile?.owner;
  // subscribe() notifies every listener synchronously; only rebuild on owner identity change, and mark before mounting to block re-entry.
  const key=state.profile?.owner?state.profile.uid:'';
  if(key&&key===mountedKey)return;
  mountedKey=key;const g=++revision;ui?.dispose();ui=null;host.replaceChildren();
  if(!state.profile?.owner){status.textContent='請以課程擁有者登入。';return;}
  status.textContent=location.origin==='https://ybs-lab.web.app'?'教師模式。請核對完整班級分片，逐筆確認分組。':'教師模式。分組名冊須在已核准的 Hosting 教師入口核對；本頁可讀課堂與投影，不會越過名冊來源限制。';
  if(location.origin!=='https://ybs-lab.web.app'){
   const link=document.createElement('a');link.href='https://ybs-lab.web.app/115-g9/u2-07/teacher/';link.textContent='開啟 Hosting 教師入口';status.append(' ',link);
  }
  mountU207TeacherPage({host,client,workerOrigin:YBS_FULLREV_CONFIG.workerOrigin,
   readClassView:createOwnerClassViewReader({client,origin:location.origin})
  }).then(value=>{if(g!==revision)value.dispose();else ui=value;}).catch(error=>{if(g===revision)mountedKey='';problem(error);});
 });
 button.onclick=()=>client.login('owner').catch(problem);
 logout.onclick=()=>client.logout().catch(problem);
 window.addEventListener('pagehide',()=>{revision++;mountedKey='';ui?.dispose();ui=null;host.replaceChildren();});
 await client.restore();
}catch{status.textContent='正式設定尚未備妥，教師入口暫不讀取資料。';}
