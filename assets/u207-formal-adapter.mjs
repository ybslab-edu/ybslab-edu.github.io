import {validatePersonalInstance} from '../shared/activities/u2-07/submission.mjs?v=82adaaadcb8a916791da20f42ca419b85cb55d0ae6b99e18b9ebefdefdc2ee56';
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
