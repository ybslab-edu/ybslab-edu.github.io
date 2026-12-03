import {validatePersonalInstance} from '../shared/activities/u2-07/submission.mjs?v=362be91826100234e31d63980c6f57cc35df571aceb2f2353a23719f9ba2f3db';
export function validateCoreQuestion(question,round=question?.data?.instance?.round){
 const d=question?.data;
 if(d?.mode!=='u207-core-v1'||d.schema!==1||![0,1].includes(round)||d.instance?.round!==round||
  ![0,1].includes(question.slot)||!/^[\w-]{22}$/.test(d.datasetToken||''))throw Error('u207_projection_required');
 return validatePersonalInstance(d.instance);
}
export function createFormalIdentity(client,context,person){
 const p=client.state().profile;
 const keys=['contentVersion','contentHash','graderVersion','configVersion'];
 if(!p?.uid||p.owner||keys.some(k=>context?.[k]==null)||context.contentVersion!=='u207-core-v1'||!/^[a-f0-9]{64}$/.test(context.contentHash)||typeof context.graderVersion!=='string'||!Number.isInteger(context.configVersion)||context.configVersion<1)throw Error('u207_identity_required');
 const cls=p.provider==='anonymous'?p.guest?.cls:person?.cls;
 if(!/^\d{3}$/.test(String(cls))||Number(cls)<100)throw Error('u207_roster_required');
 return {project:client.project,uid:p.uid,subject:context.subject,cls:String(cls),
  guest:p.provider==='anonymous',versions:Object.fromEntries(keys.map(k=>[k,context[k]]))};
}
