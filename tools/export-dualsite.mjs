// Offline overlay export. No checkout, network, publication or changes to either repo.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile,lstat} from 'node:fs/promises';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
export const root=fileURLToPath(new URL('..',import.meta.url));
export const BASELINE='a38519a';
export const publicFiles=['shared/activity-flow.mjs','shared/activity-shell.mjs','shared/activity-shell.css',...['model.mjs','view.mjs','presentation.mjs','submission.mjs','preview.mjs','activity.css'].map(p=>'shared/activities/u2-06/'+p),'assets/dualsite-u206-worker.mjs'];
export const localFiles=['shared/activities/u2-06/generator-check.mjs','assets/dualsite-u206-local.mjs'];
export const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export function baselineFile(repo,path){return execFileSync('git',['-C',repo,'show',BASELINE+':'+path],{maxBuffer:4*1024*1024});}
export async function canonicalManifest(){
 const files=Object.fromEntries(await Promise.all([...publicFiles,...localFiles,'tools/export-dualsite.mjs'].sort().map(async path=>[path,sha(await readFile(join(root,path)))])));
 return {schema:1,baseline:BASELINE,files,canonicalDigest:sha(JSON.stringify(files))};
}
export async function exportDualsite({output,oldRepo='/home/teacher/projects/ybs-old'}){
 output=resolve(output);
 // A fresh output tree prevents stale private files from surviving in a public candidate.
 try{await lstat(output);throw Error('dualsite_output_must_be_new');}catch(error){if(error.code!=='ENOENT')throw error;}
 const manifest={...await canonicalManifest(),generated:{}},put=async(path,bytes)=>{await mkdir(dirname(join(output,path)),{recursive:true});await writeFile(join(output,path),bytes);manifest.generated[path]=sha(bytes);};
 for(const site of ['old','new'])for(const path of [...publicFiles,...(site==='old'?localFiles:[])])await put(site+'/'+path,await readFile(join(root,path)));
 const oldHTML=baselineFile(oldRepo,'115-g9/u2-06/index.html').toString();
 const oldShell=baselineFile(oldRepo,'assets/shell.js').toString();
 // Replace only the extracted teaching functions. The old identity/upload shell is preserved.
 let shell=oldShell;
 const sections=[['const shellHintNext','// 成長紀錄只採用'],['const shellCreateRoundFlow','// 保存既有進度']];
 for(const [start,end] of sections)shell=shell.slice(0,shell.indexOf(start))+shell.slice(shell.indexOf(end,shell.indexOf(start)));
 // A module has no document.currentScript; keep the original same-directory XP load.
 shell=shell.replace("document.currentScript?.src","import.meta.url");
 const teaching=oldShell.slice(oldShell.indexOf('  <section class="sec" id="task-instructions">'),oldShell.indexOf('  <div class="tbar"'));
 shell=shell.replace(teaching,'${teachingHTML}');
 const header=oldShell.slice(oldShell.indexOf('    <div class="activity-week"'),oldShell.indexOf('  </header></div>'));
 shell=shell.replace(header,'${learningHeaderHTML(cfg,esc)}');
 shell="import {teachingHTML,learningHeaderHTML} from '../shared/activity-shell.mjs';\nimport {shellCreateHints,shellCreateRoundFlow,shellCreateJudging} from '../shared/activity-flow.mjs';\n"+shell+'\nexport {SHELL};\n';
 await put('old/assets/dualsite-u206-shell.mjs',shell);
 const html=oldHTML.slice(0,oldHTML.indexOf('<script>'))+'<script type="module">\nimport {SHELL} from "../../assets/dualsite-u206-shell.mjs";\nimport {localConfig} from "../../assets/dualsite-u206-local.mjs";\nwindow.APP=SHELL(localConfig());\n</script>\n</body>\n</html>\n';
 await put('old/115-g9/u2-06/index.html',html.replace(/<script src="[^"\n]*\/shell\.js[^"\n]*"><\/script>\n/,'').replace('href="../../assets/shell.css?v=20261116fb"','href="../../shared/activity-shell.css"').replace('href="activity.css?v=20261127sheet3"','href="../../shared/activities/u2-06/activity.css"'));
 // Old candidate is an overlay for O1; no teacher/login/config bytes are vendored.
 // F1 never activates a new question or removes the independent notice setting.
 await put('new/115-g9/u2-06/index.html','<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>志工回覆整理所｜YBS Lab</title><link rel="stylesheet" href="../../shared/activity-shell.css"><link rel="stylesheet" href="../../shared/activities/u2-06/activity.css"><main class="wrap"><h1>志工回覆整理所</h1><p role="status">此活動請先使用舊站。</p><a href="/ybs-old/115-g9/u2-06/">前往舊站活動</a></main></html>\n');
 for(const path of ['115-g9/u2-06/index.html','115-g9/u2-06/activity.css','assets/shell.js','assets/shell.css'])await put('baseline/'+path,baselineFile(oldRepo,path));
 await writeFile(join(output,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');return {...manifest,output};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const args=process.argv.slice(2);if(args.length!==2||args[0]!=='--output')throw Error('usage: node tools/export-dualsite.mjs --output NEW_DIRECTORY');
 console.log(JSON.stringify(await exportDualsite({output:args[1]})));
}
