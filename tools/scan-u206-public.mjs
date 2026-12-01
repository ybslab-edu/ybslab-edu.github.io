import {readFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import vm from 'node:vm';
const copy=x=>JSON.parse(JSON.stringify(x));
const key=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.entries(x).sort(([a],[b])=>a.localeCompare(b))):x);
const values=v=>v&&typeof v==='object'?[v,...Object.values(v).flatMap(values)]:[v];
const useful=v=>typeof v==='string'&&v.length>0||Array.isArray(v)&&v.length>0||v&&typeof v==='object'&&!Array.isArray(v);
// Diagnostics intentionally contain counts and identifiers, never candidate values.
export async function scanU206Public(directory,instances,privateModel,{paths}={}){
 const files=[];async function walk(dir){for(const e of await readdir(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory())await walk(p);else if(!paths||paths.includes(p.slice(directory.length+1)))files.push(p);}}await walk(directory);
 const modelFile=files.find(p=>p.endsWith('/u2-06/model.mjs'));
 const {SheetModel:publicModel}=await import(pathToFileURL(modelFile).href+'?scan='+Date.now());
 const allowedOptions=new Set(),face=new Set(),targets=new Set();
 for(const i of instances){
  const question=copy(i);delete question.seed;delete question.version;
  for(const k of Object.keys(question))if(/Options$/.test(k)){allowedOptions.add(key(question[k]));delete question[k];}
  if(question.examples)question.examples=question.examples.map(({label})=>({label}));
  values(question).forEach(v=>face.add(key(v)));
  values(privateModel.solution(i)).filter(useful).forEach(v=>targets.add(key(v)));
 }
 for(const [name,v]of Object.entries(publicModel))if(/Options$/.test(name)&&Array.isArray(v))allowedOptions.add(key(v));
 for(const [name,value]of Object.entries(publicModel))if(/Options$/.test(name)&&typeof value==="function")for(const i of instances){const options=value(i);if(Array.isArray(options)&&options.length>1)allowedOptions.add(key(options));}
 const optionLeaves=new Set();for(const k of allowedOptions)values(JSON.parse(k)).forEach(v=>optionLeaves.add(key(v)));
 // Inline qSelect choices and literal HTML selects are complete UI options too.
 for(const file of files){const source=await readFile(file,'utf8');
  for(const line of source.split('\n').filter(line=>line.includes('qSelect('))){
   for(const match of line.matchAll(/\[(?:\s*(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')\s*,?)+\]/g)){
    let list;try{list=vm.runInNewContext(match[0],{}, {timeout:20});}catch{continue;}
    if(Array.isArray(list)&&list.length>1&&list.every(v=>typeof v==='string'))values(list).forEach(v=>optionLeaves.add(key(v)));
   }
  }
  for(const match of source.matchAll(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/gs)){
   let text;try{text=vm.runInNewContext(match[0],{}, {timeout:20});}catch{continue;}
   if(typeof text!=='string')continue;
   for(const select of text.matchAll(/<select\b[^>]*>([\s\S]*?)<\/select>/g)){
    const list=[...select[1].matchAll(/<option\b[^>]*value=["']([^"']*)["']/g)].map(m=>m[1]);
    if(list.filter(Boolean).length>1)list.forEach(v=>optionLeaves.add(key(v)));
   }
  }
 }
 let leaks=0,calls=0,callErrors=0,scanned=0,origin="",hits=[];
 const inspect=(v,derived=false,seen=new Set())=>{
  if(v===undefined||typeof v==='function'||typeof v==='symbol'||typeof v==='bigint')return;
  if(v&&typeof v==='object'){if(seen.has(v))return;seen.add(v);}
  const k=key(v);if(allowedOptions.has(k))return;
  if(!derived&&useful(v)&&targets.has(k)&&!face.has(k)){leaks++;hits.push(origin+":"+(Array.isArray(v)?"array":typeof v));}
  if(v&&typeof v==='object')Object.values(v).forEach(x=>inspect(x,derived,seen));
 };
 // Student operations compute from the supplied selections and values; these outputs
 // are deliberately allowed, as are face data and complete, unranked choices.
 const derived=new Set(['copy','ids','sameSet','same','dedup','filter','gaps','integers','marked','initial','applyFormat','exclude','restore','runDedup','invalidate','applyFilter','clearFilter','percentages','chartSnapshot','applyChartPreview','qEsc','examplePreview']);
 for(const file of files){
  scanned++;const source=await readFile(file,'utf8');origin=file.split('/').slice(-2).join('/');
  // Whole literal equality across every public file, including non-JavaScript assets.
  for(const match of source.matchAll(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`/gs)){
   if(match[0].includes('${'))continue;
   let v;try{v=vm.runInNewContext(match[0],{}, {timeout:20});}catch{continue;}
   if(typeof v==='string'&&targets.has(key(v))&&!face.has(key(v))&&!optionLeaves.has(key(v))){leaks++;hits.push(origin+":literal");}
  }
  if(!file.endsWith('.mjs'))continue;
  const exports=await import(pathToFileURL(file).href+'?scan='+Date.now());
  async function explore(value,name){
   origin=file.split("/").slice(-2).join("/")+":"+name;
   if(allowedOptions.has(key(value)))return;
   if(typeof value==='function'){
    for(const i of instances){
     const projected=copy(i);delete projected.seed;delete projected.version;
     if(projected.examples)projected.examples=projected.examples.map(({label})=>({label}));
     const state=privateModel.initial(projected),tuples=[[copy(projected)],[copy(projected),copy(state)],[copy(projected.rows),[0,1,2,3,4,5,6,7,8,9]],[copy(state)]];
     for(const args of tuples){calls++;try{
      // A student operation is exempt only if an independent reference computes
      // the same result and mutations from exactly these public input values.
      const referenceArgs=copy(args);let reference,referenceValid=false;
      if(derived.has(name)&&typeof privateModel[name]==='function')try{reference=privateModel[name](...referenceArgs);referenceValid=true;}catch{}
      const result=await value(...args),studentDerived=referenceValid&&key(result)===key(reference)&&key(args)===key(referenceArgs);
      inspect(result,studentDerived);inspect(args,studentDerived);
     }catch{callErrors++;}}
    }
   }else if(value&&typeof value==='object'){
    for(const [k,v]of Object.entries(value))await explore(v,k);
    inspect(Array.isArray(value)?value:Object.fromEntries(Object.entries(value).filter(([,v])=>typeof v!=='function')));
   }else inspect(value);
  }
  for(const [name,value]of Object.entries(exports))await explore(value,name);
 }
 return {leaks,calls,callErrors,files:scanned,instances:instances.length,hits:[...new Set(hits)]};
}
