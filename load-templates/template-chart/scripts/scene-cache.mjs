// Compact cache controls; all artifacts remain scoped to one videos/<slug>.
import fs from 'node:fs';import path from 'node:path';import {configureVideoTemp} from './video-workspace.mjs';
import {SceneAssetCache,cacheOptions,atomicJson,sceneDependencies,digest,withCacheLock} from './scene-asset-cache.mjs';
const [slug,command='status',value]=process.argv.slice(2),root=process.cwd(),ws=configureVideoTemp(root,slug),base=ws.base;
await withCacheLock(base,digest('project:'+base.toLowerCase()),async()=>{
 const file=path.join(base,'config/capcut.json'),config=JSON.parse(fs.readFileSync(file,'utf8'));
 if(command==='mode'){cacheOptions(base,value);config.sceneAssetCache={...config.sceneAssetCache,mode:value};atomicJson(file,config);console.log(JSON.stringify({slug,mode:value}));return;}
 const cache=new SceneAssetCache(base,cacheOptions(base));
 if(command==='clear'||command==='cleanup'){console.log(JSON.stringify(await cache.cleanup({clear:command==='clear'})));return;}
 if(command==='verify'){const plan=JSON.parse(fs.readFileSync(path.join(base,'config/chart-resolved.json'),'utf8')),jobs=config.sceneAssetCache?.jobs??config.renders??[];console.log(JSON.stringify(jobs.map(job=>{const dep=sceneDependencies({project:root,base,plan,sceneId:job.inputProps.sceneId,job}),result=cache.inspect(dep);return {scene:job.inputProps.sceneId,valid:result.hit,reason:result.reason};})));return;}
 if(command!=='status')throw Error('Use status/mode on|off|refresh|verify/verify/cleanup/clear');console.log(JSON.stringify(cache.diskUsage()));
});
