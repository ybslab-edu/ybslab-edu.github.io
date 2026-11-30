// The browser suite supplies behavioral evidence; hashes alone never imply parity.
import {readFile,readdir,lstat,mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {spawnSync} from 'node:child_process';
import {join,resolve,relative} from 'node:path';
import {pathToFileURL} from 'node:url';
import {exportDualsite,root,publicFiles,localFiles,sha} from './export-dualsite.mjs';
export async function verifyExport(output,{oldRepo=process.env.YBS_OLD_SOURCE}={}){
 const regenerated=await mkdtemp(join(tmpdir(),'dualsite-verify-'));
 const {output:_,...expected}=await exportDualsite({output:join(regenerated,'export'),oldRepo}),actual=JSON.parse(await readFile(join(output,'manifest.json'),'utf8'));
 if(JSON.stringify(actual)!==JSON.stringify(expected))throw Error('dualsite_canonical_drift');
 const artifacts=[];
 async function all(dir){for(const entry of await readdir(dir)){const path=join(dir,entry),stat=await lstat(path);if(stat.isSymbolicLink())throw Error('dualsite_symlink');if(stat.isDirectory())await all(path);else artifacts.push(relative(output,path));}}
 await all(output);
 if(JSON.stringify(artifacts.sort())!==JSON.stringify([...Object.keys(expected.generated),'manifest.json'].sort()))throw Error('dualsite_public_allowlist');
 for(const [path,hash] of Object.entries(expected.generated))if(sha(await readFile(join(output,path)))!==hash)throw Error('dualsite_generated_drift:'+path);
 for(const site of ['old','new'])for(const path of [...publicFiles,...(site==='old'?localFiles:[])]){
  if(sha(await readFile(join(output,site,path)))!==expected.files[path])throw Error('dualsite_generated_drift:'+site+'/'+path);
 }
 const found=[];
 async function walk(dir){for(const entry of await readdir(dir)){const path=join(dir,entry),stat=await lstat(path);if(stat.isSymbolicLink())throw Error('dualsite_symlink');if(stat.isDirectory())await walk(path);else found.push(relative(join(output,'new'),path));}}
 await walk(join(output,'new'));
 const allowed=[...publicFiles,'115-g9/u2-06/index.html'].sort();
 if(JSON.stringify(found.sort())!==JSON.stringify(allowed))throw Error('dualsite_public_allowlist');
 for(const path of publicFiles){
  const text=await readFile(join(output,'new',path),'utf8');
  if(/generator-check|dualsite-u206-local|Q\.solution|function (?:generate|solution|check)\(/.test(text))throw Error('dualsite_private_code:'+path);
 }
 const notice=await readFile(join(output,'new/115-g9/u2-06/index.html'),'utf8');
 if(!notice.includes('此活動請先使用舊站')||/<script/i.test(notice))throw Error('dualsite_notice_required');
 return {status:'passed',canonicalDigest:expected.canonicalDigest,publicFiles:allowed.length,behavior:'requires dualsite-u206-parity.browser.test.mjs'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 if(process.argv.length!==3)throw Error('usage: node tools/dualsite-parity-gate.mjs EXPORT_DIRECTORY');
 const verified=await verifyExport(resolve(process.argv[2]));
 const result=spawnSync(process.execPath,['--test','--test-concurrency=1','--test-reporter=tap','tests/dualsite-u206-parity.test.mjs','tests/dualsite-u206-parity.browser.test.mjs'],{cwd:root,stdio:'inherit'});
 if(result.status!==0)throw Error('dualsite_behavioral_parity_failed');
 console.log(JSON.stringify({...verified,behavior:'passed'}));
}
