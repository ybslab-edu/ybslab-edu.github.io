// Produce a reviewable pairing record only; never publish, merge or change policy.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {verifyExport} from './dualsite-parity-gate.mjs';
export async function releasePlan(output,{oldRepo=process.env.YBS_OLD_SOURCE}={}){
 const gate=await verifyExport(output,{oldRepo});
 return {schema:1,canonicalDigest:gate.canonicalDigest,activity:8,baseline:'a38519a',
  candidates:{old:'old/',new:'new/'},noticeRequired:true,activation:false,
  required:['F1 independent review','old extraction behavioral parity','C1 Worker replay/support','C2 version credit/cutover','O1 baseline parity','F2 teacher side-by-side acceptance','existing release scanner/offline gate'],
  publication:'Console authorization and existing publisher only'};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 if(process.argv.length!==3)throw Error('usage: node tools/dualsite-release-plan.mjs EXPORT_DIRECTORY');
 console.log(JSON.stringify(await releasePlan(resolve(process.argv[2])),null,2));
}
