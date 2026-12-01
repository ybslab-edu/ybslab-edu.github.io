// Release-only allowlist: never publish the repository root.
import {readFile,writeFile,mkdir,copyFile,readdir,lstat} from 'node:fs/promises';
import {resolve,join,dirname,relative} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {activitiesJSON} from './activities-json.mjs';
import {buildBatches,PUBLIC_ACTIVITY_ASSETS} from './build-fullrev-batch1.mjs';
import {MANAGED_ACTIVITIES,BATCH8} from '../assets/fullrev-activities.mjs';
import {readAcceptedHits,scanPrivateAnswerFiles} from './scan-private-answers.mjs';
import {publicAnswerRemainder} from './public-answer-allowlist.mjs';
import {checkConfig} from '../assets/fullrev-client.mjs';
import {fullrevCsp,assertFullrevCsp} from './fullrev-csp.mjs';
import {versionResources,releaseResources} from './release-resources.mjs';
import {publicFiles as u206PublicFiles} from './export-dualsite.mjs';
import {scanU206Public} from './scan-u206-public.mjs';
import {SheetModel as u206PrivateModel} from '../shared/activities/u2-06/generator-check.mjs';
const root=fileURLToPath(new URL('..',import.meta.url));
// Only Console changes this after the reviewed policy cutover and the teacher's OPEN.
export const U206_SHARED_ENABLED=false;
export const OLD_SITE_NOTICES=new Set(U206_SHARED_ENABLED?[]:['115-g9:8']);
const u206ReleaseFiles=u206PublicFiles.filter(path=>path.startsWith('shared/'));
let u206ScanCache;
const assets=[...PUBLIC_ACTIVITY_ASSETS,'activities.js','activities.json','curriculum.js','fullrev-config.js'];
// Preserve the existing DF flow; only byte-identical public content is exempt from answer scanning.
const legacyDFSources={
 '115-df/index.html':'115-df/index.html','115-df/a/index.html':'115-df/a/index.html','115-df/teacher/index.html':'115-df/teacher/index.html',
 'assets/legacy-df/login.js':'assets/login.js','assets/teacher.js':'assets/teacher.js','assets/lock.js':'assets/lock.js','assets/df-teacher-cloud.js':'assets/df-teacher-cloud.js'
};
const legacyDFHashes={
 "115-df/a/index.html": "1d209b8e1302e8c6a1eb567218a12090da84d1e02e483b4eede520429f157cb4",
 "115-df/index.html": "dda49c53adcf8913f8acf37766080302f9f2a456cfd56e26de8f30d6180615a4",
 "115-df/teacher/index.html": "77142454e9e5548112e45116d504819717c248bcf28ad1a74ad799a2497635b5",
 "assets/legacy-df/login.js": "c45cd6a0ba7db67312f0fee3519f22956bbf86e76e38d6783bd5ed4d24f89882",
 "assets/teacher.js": "c18c458e687f884db51984a9b4ef32829af251eabe4623a07fb0b62055cb5108",
 "assets/lock.js": "1de7d0d8ed42804600019a026cc50093c89e6cff858af5e1a3a5afefad0bf828",
 "assets/df-teacher-cloud.js": "f0773cb1fb757491e2ccf0a9dd129c2d21a019ae97e8856be767998d11e8a217"
};
const legacyDFConfig="const YBS_FULLREV_CONFIG=Object.freeze({enabled:false});\n";
export const legacyDFTypography=s=>s.replace(/font-size\s*:\s*([^;{}'"\n]+)/g,(_,size)=>`font-size:max(17px,${size.trim()})`);
const legacyDFPage=(s)=>legacyDFTypography(s).replace('</head>','<style>:root{--text-min:17px}body .ybs-login label,body .ybs-password-toggle,body .ybs-logout-pending,body .ybs-logout-pending span{font-size:17px!important}body :where(button,input,select,textarea,small){font-size:max(17px,1em)!important}</style></head>').replace(/((?:\.\.\/)*assets\/)fullrev-config\.js(?:\?[^" ]*)?/g,'/assets/legacy-df/config.js').replace(/((?:\.\.\/)*assets\/)login\.js(?:\?[^" ]*)?/g,'/assets/legacy-df/login.js');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
async function earlyOpenSource(source=root){
 const value=(await readFile(join(source,'assets/lock.js'),'utf8')).match(/^const OPEN = \{[\s\S]*?^\};/m)?.[0];
 if(!value)throw Error('release_early_open_missing');
 return value+'\n';
}
const copiedPages=['index.html','404.html','map/index.html','about/index.html','115-g9/index.html'];
const mountedPages={'115-g9/me/index.html':'mountGrowth','115-g9/teacher/index.html':'mountTeacher','115-g9/teacher/report/index.html':'mountTeacher'};
const extraPages=Object.keys(legacyDFSources).concat('assets/legacy-df/config.js');
export const releasePaths=()=>[...assets.map(a=>'assets/'+a),...u206ReleaseFiles,...copiedPages,...Object.keys(mountedPages),...extraPages,...new Set([...MANAGED_ACTIVITIES,...BATCH8].filter(a=>a.course!=='115-df').map(a=>a.file)),...Array.from({length:30},(_,i)=>`115-g9/w${String(i+1).padStart(2,'0')}/index.html`),'.nojekyll'].sort();
const csp=(html,config)=>html.replace(/(http-equiv="Content-Security-Policy" content=")([^"]+)(")/,(_,a,value,z)=>a+fullrevCsp(value,config)+z);
const shell=(policy,title,body)=>`<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${policy}"><title>${title}｜YBS Lab</title><link rel="icon" href="/assets/favicon.svg"><link rel="stylesheet" href="/assets/shell.css"></head><body>${body}</body></html>`;
const scripts=['curriculum.js','activities.js','fullrev-config.js','login.js','vendor/xlsx-0.20.3.full.min.js'].map(a=>`<script src="/assets/${a}"></script>`).join('');
const pinned=new Set([...Object.keys(legacyDFSources),'assets/legacy-df/config.js']);
// Sort public object keys before serialization; paths, bytes and config alone determine the ID.
const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value;
function releaseConfig(config){
 checkConfig(config);
 if(config.studentGoogleLogin!==undefined&&typeof config.studentGoogleLogin!=='boolean')throw Error('release_student_google_config_invalid');
 if(config.answerTickets!==undefined&&typeof config.answerTickets!=='boolean')throw Error('release_answer_tickets_config_invalid');
 if(config.courses!==undefined&&JSON.stringify(config.courses)!==JSON.stringify(['115-g9']))throw Error('release_courses_invalid');
 if(/REPLACE_WITH_/i.test(JSON.stringify(config)))throw Error('release_placeholders_forbidden');
 if(Object.keys(config).some(k=>!['enabled','studentGoogleLogin','answerTickets','courses','firebase','workerOrigin','readModelModule'].includes(k))
  ||Object.keys(config.firebase).some(k=>!['projectId','apiKey','messagingSenderId'].includes(k))
  ||typeof config.firebase.apiKey!=='string'||!/^[A-Za-z0-9_-]{8,256}$/.test(config.firebase.apiKey)
  ||config.firebase.messagingSenderId!==undefined&&typeof config.firebase.messagingSenderId!=='string'
  ||config.readModelModule!=='/assets/fullrev-read-model.mjs')throw Error('release_read_model_or_public_config_invalid');
}
// Only direct module tests may supply list bytes; the CLI always reads the pinned list.
export async function scanRelease({output,workerSource},testAcceptedHits){
 if(!workerSource)throw Error('worker_source_required_for_release_scan');
 const acceptedHits=testAcceptedHits===undefined?await readAcceptedHits():testAcceptedHits;
 const found=[],text=[];output=resolve(output);
 async function walk(dir){for(const e of await readdir(dir,{withFileTypes:true})){
  const p=join(dir,e.name),s=await lstat(p);if(s.isSymbolicLink()||!s.isFile()&&!s.isDirectory())throw Error('release_nonregular_file');
  if(s.isDirectory()){if(!releasePaths().some(path=>path.startsWith(relative(output,p).split('\\').join('/')+'/')))throw Error('release_allowlist_mismatch');await walk(p);}else{const path=relative(output,p).split('\\').join('/');found.push(path);text.push({path,bytes:await readFile(p)});}
 }}await walk(output);
 const expected=releasePaths();if(JSON.stringify(found.sort())!==JSON.stringify(expected))throw Error('release_allowlist_mismatch');
 const configText=text.find(t=>t.path==='assets/fullrev-config.js')?.bytes.toString('utf8'),earlyOpen=await earlyOpenSource();
 const cfg=configText?.startsWith(earlyOpen)&&configText.slice(earlyOpen.length).match(/^const YBS_FULLREV_CONFIG=Object\.freeze\(([^\n]+)\);\n$/);
 if(!cfg)throw Error('release_config_missing');const config=JSON.parse(cfg[1]);
 const releaseId=config.readModelModule?.match(/^\/assets\/fullrev-read-model\.mjs\?v=([a-f0-9]{64})$/)?.[1];
 if(!releaseId)throw Error('release_id_missing');
 releaseConfig({...config,readModelModule:'/assets/fullrev-read-model.mjs'});
 for(const file of text){
  if(file.path.endsWith('.html')&&!Object.hasOwn(legacyDFSources,file.path))assertFullrevCsp(file.bytes.toString('utf8'),config);
  if(Object.hasOwn(legacyDFSources,file.path)){
   // Pinned compatibility files are not a directory-wide exemption: any byte change fails.
   const original=await readFile(join(root,legacyDFSources[file.path]));
   if(digest(original)!==legacyDFHashes[file.path]||!file.bytes.equals(Buffer.from(file.path.endsWith('.html')?legacyDFPage(original.toString('utf8')):original)))throw Error('release_legacy_df_changed');
  }
  if(file.path==='assets/legacy-df/config.js'&&file.bytes.toString('utf8')!==legacyDFConfig)throw Error('release_legacy_df_config');
 }
 // F1's public projection contains complete choices, empty control arrays and wire
 // limits, which the legacy bank-literal scanner cannot distinguish from answers.
 // Require exact canonical bytes AND F1's criterion/derived-value scan, with no
 // path-only exemption or accepted-hit addition. Release glue stays in both scans.
 for(const path of u206PublicFiles){
  const canonical=versionResources(path,await readFile(join(root,path),'utf8'),releaseId,pinned);
  if(text.find(f=>f.path===path)?.bytes.toString('utf8')!==canonical)throw Error('release_u206_canonical_drift:'+path);
 }
 const u206Key=digest(Buffer.from(text.filter(f=>u206PublicFiles.includes(f.path)).map(f=>f.bytes.toString('utf8')).join('\n')));
 if(u206ScanCache?.key!==u206Key){
  const instances=Array.from({length:4},(_,round)=>Array.from({length:32},(_,k)=>u206PrivateModel.generate(round,7001+k))).flat();
  const result=await scanU206Public(output,instances,u206PrivateModel,{paths:u206PublicFiles});
  if(result.leaks||result.instances!==128||result.files!==u206PublicFiles.length||!result.calls)throw Error('release_u206_public_leak');
  u206ScanCache={key:u206Key,result};
 }
 const u206Public=u206ScanCache.result;
 // Other exemptions are pinned bytes already public at gh-pages 3f132ee.
 const checked=text.map(file=>({...file,bytes:publicAnswerRemainder(file.path,file.bytes)}));
 const scanned=checked.map(file=>u206PublicFiles.includes(file.path)?{...file,bytes:Buffer.alloc(0)}:file);
 const all=checked.map(t=>t.bytes.toString('utf8')).join('\n');
 for(const {path,bytes} of checked){
  const legacy=Object.hasOwn(legacyDFSources,path);
  // 瀏覽器固定時鐘只能存在 tests；拒絕測試控制碼混入正式腳本或 HTML。
  if(/\b(?:setFixedTime|__YBS_TEST_CLOCK__|clock\.(?:install|setSystemTime))\b|\bDate\.now\s*=(?!=)|\b(?:window|globalThis)\.Date\s*=(?!=)/.test(bytes.toString('utf8')))throw Error('release_test_clock:'+path);
  if(/WARMUP_BANK|firstOption|checkWarmup|teacher-reference\//.test(bytes.toString('utf8')))throw Error('release_public_answer_code:'+path);
  if(!legacy&&/(?:legacy-df\/|sourceMappingURL|sourceURL=|class-score-86020|ybs-pilot|TEACHER_HASH|TEACHER\.remember|teacher\.js|lock\.js|pr6-batch\d|BEGIN PRIVATE KEY|soundBest|minimumBytes|checkRecordingAnswer|volunteer-questions|volunteerAnswer|volunteerCheck|volunteer-sheet-(?:sim|generator)|u206-sheet-v2\.mjs|u206-generator-v|\b(?:deriveSheet|sheetSolution|replaySheet|validSheetCase|configureSheet|flowOrder|titleOrder)\b|q(?:One|Two|Three|Four)Expected|qCheck|"budget"\s*:)/.test(bytes.toString('utf8')))throw Error('release_forbidden_content:'+path);
  if(!legacy&&/(?:^|\/)(?:tools|tests|fixtures|workers|backups?|\.git)(?:\/|$)|\.(?:map|bak|zip|pdf)$|(?:teacher|lock)\.js$/.test(path))throw Error('release_forbidden_path');
 }
 let cases=0;const answers=[];
 for(const bankFile of [...Array.from({length:8},(_,i)=>`pr6-batch${i+1}.mjs`),'u206-sheet-v2.mjs']){
  const file=resolve(workerSource,'src/formal/banks',bankFile);
  const {default:banks}=await import(pathToFileURL(file).href);
  if(!banks||!Object.keys(banks).length)throw Error('release_bank_missing');
  for(const [key,bundle] of Object.entries(banks)){
   if(key.startsWith('115-df:'))continue;
   if(all.includes(key)||all.includes(key.split(':')[1]))throw Error('release_private_version');
   for(const bank of Object.values(bundle.rounds))for(const c of bank.cases||[]){
    cases++;answers.push(c.answer);if([c,...(Object.keys(c.facts||{}).length?[c.facts]:[])].some(value=>all.includes(JSON.stringify(value))||all.includes(JSON.stringify(value,null,2))))throw Error('release_private_case');
    if(typeof c.facts?.image==='string'&&c.facts.image&&all.includes(c.facts.image))throw Error('release_private_image');

   }
  }
 }
 for(const name of ['pr6-batch5-materials.mjs','pr6-batch7-materials.mjs']){
  const {default:materials}=await import(pathToFileURL(resolve(workerSource,'src/formal/banks',name)).href);
  function scan(value){if(typeof value==='string'&&value.length>100){
   if(all.includes(value))throw Error('release_private_material');
   if(/^(?:H4sI|data:[^,]+;base64,)/.test(value)){const data=Buffer.from(value.replace(/^data:[^,]+;base64,/,''),'base64');
    if(data.length>64&&checked.some(file=>file.bytes.includes(data)))throw Error('release_private_binary_material');}
  }
   if(value&&typeof value==='object')for(const v of Object.values(value))scan(v);}
  scan(materials);
 }
 if(!cases)throw Error('release_cases_missing');
 let answerScan;
 try{answerScan=scanPrivateAnswerFiles(scanned,answers,acceptedHits);}
 catch(error){if(error.scan)error.scan={files:found.length,privateCases:cases,releaseId,...error.scan};throw error;}
 const sha256=createHash('sha256');for(const f of text.sort((a,b)=>a.path.localeCompare(b.path))){sha256.update(f.path+'\0');sha256.update(f.bytes);}
 const resources=releaseResources(text,{releaseId,readModelModule:config.readModelModule,pinned});
 return {files:found.length,privateCases:cases,...answerScan,u206Public,sha256:sha256.digest('hex'),releaseId,resources};
}
export async function buildSite({output,config,workerSource,source=root,u206Shared=U206_SHARED_ENABLED},testAcceptedHits){
 releaseConfig(config);
 if(typeof u206Shared!=='boolean')throw Error('release_u206_flag_invalid');
 if(u206Shared&&config.answerTickets!==true)throw Error('release_u206_answer_tickets_required');
 // Validate mandatory private-source dependency before writing anything.
 if(!workerSource)throw Error('worker_source_required_for_release_scan');
 // Keep the public contract's object fields before answerTickets so the existing
 // answer-label scanner never mistakes a following config object for an answer.
 const publicConfig={...config,courses:['115-g9']};
 config=Object.fromEntries(['enabled','firebase','workerOrigin','readModelModule','courses','studentGoogleLogin','answerTickets']
  .filter(key=>Object.hasOwn(publicConfig,key)).map(key=>[key,canonical(publicConfig[key])]));
 const result=await buildBatches({output,config,source,courses:['115-g9']});
 for(const file of u206ReleaseFiles){await mkdir(dirname(join(output,file)),{recursive:true});await copyFile(join(source,file),join(output,file));}
 if(result.rounds!==121||result.activities!==30)throw Error('release_coverage_incomplete');
 // 新外框不載入舊遮罩與通行碼；僅帶入同一份公開 OPEN 清單。
 const configPath=join(output,'assets/fullrev-config.js');
 await writeFile(configPath,await earlyOpenSource(source)+await readFile(configPath,'utf8'));
 const login=await readFile(join(source,'assets/login.js'),'utf8');
 await writeFile(join(output,'assets/login.js'),`// Fullrev only. Missing configuration stops; there is no legacy client.\nconst YBS=ybsFullrevFacade(typeof YBS_FULLREV_CONFIG==='undefined'?null:YBS_FULLREV_CONFIG);\n`+login.slice(login.indexOf('function ybsFullrevFacade(config)')));
 await copyFile(join(source,'assets/fullrev-read-model.mjs'),join(output,'assets/fullrev-read-model.mjs'));
 for(const page of releasePaths().filter(p=>/^115-g9\/w[0-9]+\/index.html$/.test(p)))await write(page,csp(await readFile(join(output,page),'utf8'),config));
 for(const page of copiedPages)await write(page,csp(await readFile(join(source,page),'utf8'),config));
 const policy=(await readFile(join(output,'115-g9/u1-01/index.html'),'utf8')).match(/http-equiv="Content-Security-Policy" content="([^"]+)"/)[1];
 for(const a of MANAGED_ACTIVITIES.filter(a=>(a.course||'115-g9')==='115-g9'&&a.activity===8)){
  if(u206Shared){
   await write(a.file,shell(policy,a.title,scripts+`<script>YBS.mountActivity({week:8,course:'115-g9',title:${JSON.stringify(a.title)},sharedU206:true});</script>`).replace('<link rel="stylesheet" href="/assets/shell.css">','').replace('</head>','<link rel="stylesheet" href="/assets/fullrev-shell.css"><link rel="stylesheet" href="/shared/activity-shell.css"><link rel="stylesheet" href="/shared/activities/u2-06/activity.css"></head>'));
   continue;
  }
  const href='/ybs-old/'+a.file.replace(/index\.html$/,'');
  await write(a.file,shell(policy,a.title,`<div class="wrap"><header class="top"><div class="header-bar"><a class="header-back" href="/map/">回學習地圖</a></div><h1>${a.title}</h1></header><main class="panel" aria-labelledby="notice-title"><h2 id="notice-title">這週的 u2-06 請到舊站完成</h2><p>請按下方按鈕，到舊站繼續作答。</p><div class="btns"><a class="btn primary" href="${href}">前往舊站 u2-06</a></div></main></div>`));
 }
 for(const [page,mount] of Object.entries(mountedPages))await write(page,shell(policy,mount==='mountGrowth'?'我的成長紀錄':'教師紀錄與匯出',scripts+`<script>YBS.${mount}();</script>`));
 for(const [dest,src] of Object.entries(legacyDFSources)){
  const bytes=await readFile(join(source,src));if(digest(bytes)!==legacyDFHashes[dest])throw Error('release_legacy_df_source_changed');
  await write(dest,dest.endsWith('.html')?legacyDFPage(bytes.toString('utf8')):bytes);
 }
 await write('assets/legacy-df/config.js',legacyDFConfig);
 await write('assets/activities.json',activitiesJSON(await readFile(join(source,'assets/activities.js'),'utf8')));
 await write('.nojekyll','');
 // Hash the allowlisted frontend before version injection to avoid a circular hash.
 // Private banks, output paths, timestamps and Git metadata never enter this digest.
 const releaseHash=createHash('sha256');
 for(const path of releasePaths()){
  const bytes=await readFile(join(output,path));
  releaseHash.update(path+'\0'+bytes.length+'\0');releaseHash.update(bytes);
 }
 const releaseId=releaseHash.digest('hex');
 for(const path of releasePaths().filter(p=>/\.(?:html|m?js|css)$/.test(p)))await write(path,versionResources(path,await readFile(join(output,path),'utf8'),releaseId,pinned));
 return {...result,releaseId,scan:await scanRelease({output,workerSource},testAcceptedHits)};
 async function write(file,value){await mkdir(dirname(join(output,file)),{recursive:true});await writeFile(join(output,file),value);}
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const [mode,...args]=process.argv.slice(2),parsed={};
 // dry-run writes only a local allowlisted build; it performs no Git or network operations.
 if(!['build','dry-run','scan'].includes(mode)||args.length%2)throw Error('usage: build|dry-run|scan --out PATH --worker-source PATH [--config PATH] [--source PATH]');
 for(let i=0;i<args.length;i+=2){if(!['--out','--worker-source','--config','--source'].includes(args[i])||parsed[args[i]]||!args[i+1])throw Error('invalid_arguments');parsed[args[i]]=args[i+1];}
 if(!parsed['--out'])throw Error('output_required');
 const options={output:parsed['--out'],workerSource:parsed['--worker-source'],source:parsed['--source']||root};
 try{console.log(JSON.stringify(mode==='scan'?await scanRelease(options):await buildSite({...options,config:JSON.parse(await readFile(parsed['--config'],'utf8'))}),null,2));}
 catch(error){
  // Keep both scanner reports in redirected scan.json even when release fails.
  if(!error.scan)throw error;
  console.log(JSON.stringify(error.scan,null,2));process.exitCode=1;
 }
}
