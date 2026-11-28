import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {createHash} from 'node:crypto';
import {extractActualDomSnapshotsFromChromium} from './dom-layout-verify.mjs';
import {auditTitleObservation} from '../src/typography/title-quality.mjs';
export async function verifyVideoTitleQuality(projectRoot,base){
 const template=fs.readFileSync(path.join(base,'template.txt'),'utf8').trim().split('/').pop();
 const manifestPath=path.join(projectRoot,'config/template-capabilities',template+'.json');
 const manifest=fs.existsSync(manifestPath)?JSON.parse(fs.readFileSync(manifestPath)):{};
 if(!manifest.titleQualityPolicy?.enabled)return {status:'NOT_APPLICABLE',reason:'Existing template not migrated'};
 const spec=JSON.parse(fs.readFileSync(path.join(base,'spec.json')));
 const phases=spec.phases??spec.scenes??[{id:'Video',start:0,duration:spec.duration??5}];
 const plan={...spec,scenes:phases.map((p,i)=>({id:p.id??`title-${i}`,globalStart:p.start??0,duration:p.duration??p.end-p.start}))};
 const measured=await extractActualDomSnapshotsFromChromium({projectRoot,base,plan});
 const observations=measured.frames.flatMap(f=>f.titleObservations??[]),audits=observations.map(auditTitleObservation);
 const result={status:measured.ok&&observations.length>=phases.length&&audits.every(a=>a.status==='PASS')?'PASS':'FAIL',evidenceSource:'ACTUAL_DOM',fontAware:true,sampledFrames:measured.frames.length,observations,audits,extractorReason:measured.reason,sourceSha256:createHash('sha256').update(fs.readFileSync(path.join(base,'spec.json'))).digest('hex')};
 fs.mkdirSync(path.join(base,'.work'),{recursive:true});fs.writeFileSync(path.join(base,'.work/title-quality.json'),JSON.stringify(result,null,2));
 if(result.status!=='PASS')throw new Error('TITLE_QUALITY_PREFLIGHT_FAILED: see .work/title-quality.json');return result;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');const slug=process.argv[2];if(!/^[a-z0-9-]+$/.test(slug??''))throw new Error('Video slug required');const result=await verifyVideoTitleQuality(root,path.join(root,'videos',slug));console.log(JSON.stringify({status:result.status,sampledFrames:result.sampledFrames}));}
