import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {behaviorRegistry,discoverBehaviors} from '../src/motion/behaviors.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),id=process.argv[2];
if(!id)console.log(JSON.stringify(discoverBehaviors()));
else{
 const entry=behaviorRegistry[id];if(!entry)throw Error('Unknown behavior; choose Creative/Adaptive without discarding the idea');
 const guide=id==='filter-reflow'?fs.readFileSync(path.join(root,'docs/gen-video/filter-reflow.md'),'utf8'):fs.readFileSync(path.join(root,'docs/gen-video/motion-behaviors.md'),'utf8').replaceAll('\r\n','\n').split('## '+id+'\n')[1]?.split('\n## ')[0];
 if(!guide)throw Error('Missing selected behavior guide');
 console.log(JSON.stringify({...entry,guide},null,2));
}
