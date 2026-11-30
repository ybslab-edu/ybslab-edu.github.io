import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {BASELINE} from '../../tools/export-dualsite.mjs';

export const oldRepo=process.env.YBS_OLD_SOURCE||'/home/teacher/projects/ybs-old';
const available=spawnSync('git',['-C',oldRepo,'cat-file','-e',BASELINE+'^{commit}'],{stdio:'ignore'}).status===0;
const reason='Old-site repository or pinned commit '+BASELINE+' unavailable at YBS_OLD_SOURCE: '+oldRepo;
export function oldSourceTest(name,fn){
 test(name,{skip:!available&&process.env.YBS_REQUIRE_OLD_SOURCE!=='1'?reason:false},t=>{
  assert.ok(available,reason);
  return fn(t);
 });
}
