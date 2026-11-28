import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {initializeVideo,videoWorkspace} from './video-workspace.mjs';

export function googleDocExport(value){
  const url=new URL(value);
  if(url.protocol!=='https:'||url.hostname!=='docs.google.com'||url.username||url.password)throw Error('Expected a Google Docs HTTPS document link');
  const match=/^\/document\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]{10,})\//.exec(url.pathname+'/');
  if(!match)throw Error('Unsupported document URL. Use a normal Google Docs link or export a local .docx file.');
  const exportUrl=new URL(`https://docs.google.com/document/d/${match[1]}/export`);exportUrl.searchParams.set('format','docx');
  return {url:exportUrl.href,documentId:match[1],requestedTab:url.searchParams.get('tab')||new URLSearchParams(url.hash.slice(1)).get('tab')};
}
async function download(url){
  for(let i=0;i<6;i++){
    const u=new URL(url);
    if(u.protocol!=='https:'||u.username||u.password||!(u.hostname==='docs.google.com'||u.hostname==='drive.google.com'||u.hostname.endsWith('.googleusercontent.com')||u.hostname==='docs.googleusercontent.com'))throw Error('Document export requires sign-in or redirected to an unsupported host. Use an authorized DOCX export.');
    const response=await fetch(u,{redirect:'manual',signal:AbortSignal.timeout(30000)});
    if([301,302,303,307,308].includes(response.status)){url=new URL(response.headers.get('location'),u).href;continue;}
    if(!response.ok)throw Error(`Document export HTTP ${response.status}. Check access and download permission, or provide a local .docx. No login is bypassed.`);
    if(Number(response.headers.get('content-length'))>50*1024*1024)throw Error('Document exceeds 50 MB');
    const chunks=[];let size=0;
    for await(const chunk of response.body){size+=chunk.length;if(size>50*1024*1024)throw Error('Document exceeds 50 MB');chunks.push(chunk);}
    const bytes=Buffer.concat(chunks);
    if(bytes[0]!==0x50||bytes[1]!==0x4b)throw Error('Google returned HTML/login instead of DOCX. Check access/download rights or use a local .docx.');
    return bytes;
  }
  throw Error('Too many export redirects');
}
export function verifyDocumentImageMap(root,slug){
  const ws=videoWorkspace(root,slug),manifestPath=path.join(ws.base,'source-document.json');
  if(!fs.existsSync(manifestPath))return;
  const doc=JSON.parse(fs.readFileSync(manifestPath,'utf8'));
  if(doc.status!=='ready')throw Error('Document import needs review: resolve source-document.json warnings before rendering.');
  if(!doc.imageOccurrences.length)return;
  const spec=JSON.parse(fs.readFileSync(path.join(ws.base,'spec.json'),'utf8'));
  const maps=spec.documentImageMap;
  if(!Array.isArray(maps))throw Error('spec.json requires documentImageMap for every imported image placement; do not silently drop document images.');
  const sceneIds=new Set((spec.scenes??[]).map(s=>s.id));const seen=new Set();
  for(const m of maps){
    if(seen.has(m.occurrenceId)||!doc.imageOccurrences.some(o=>o.id===m.occurrenceId)||!m.reason?.trim())throw Error('Invalid/duplicate document image mapping');
    seen.add(m.occurrenceId);
    if(m.usage==='used'){
      if(!sceneIds.has(m.sceneId))throw Error(`Unknown scene for document image ${m.occurrenceId}`);
      const occurrence=doc.imageOccurrences.find(o=>o.id===m.occurrenceId),asset=doc.assets.find(a=>a.id===occurrence.assetId);
      if(!asset||!asset.src.startsWith('document-images/')||asset.src.includes('..')||!fs.existsSync(path.join(ws.publicDir,asset.src)))throw Error('Missing imported image asset');
    }else if(m.usage!=='omitted'||m.sceneId!==null)throw Error('Omitted image placements require usage=omitted, sceneId=null and an explicit reason');
  }
  if(seen.size!==doc.imageOccurrences.length)throw Error('Some document images have no scene mapping or omission reason');
}
export async function importDocument(root,input,slug){
  const ws=initializeVideo(root,slug);
  const manifestPath=path.join(ws.base,'source-document.json');
  if(fs.existsSync(manifestPath))throw Error('Document already imported; use its frozen local copy or a new video folder.');
  const destination=path.join(ws.base,'source-document.docx');
  const imageDir=path.join(ws.publicDir,'document-images');
  for(const file of [destination,imageDir,manifestPath,path.join(ws.base,'source-context.txt')]){
    if(fs.lstatSync(file,{throwIfNoEntry:false}))throw Error(`Import destination already exists: ${file}. Review prior/failed import rather than overwrite it.`);
  }
  let source={kind:'docx-file'};let bytes;
  if(/^https?:/i.test(input)){
    const parsed=googleDocExport(input);source={kind:'google-doc',url:input,documentId:parsed.documentId,requestedTab:parsed.requestedTab};bytes=await download(parsed.url);
  }else{
    const local=path.resolve(root,input);if(path.extname(local).toLowerCase()!=='.docx')throw Error('Local input must be .docx');
    if(fs.statSync(local).size>50*1024*1024)throw Error('Document exceeds 50 MB');bytes=fs.readFileSync(local);
  }
  const tool=path.join(path.dirname(fileURLToPath(import.meta.url)),'docx-source.py');
  const candidates=process.platform==='win32'?[['python',[]],['py',['-3']]]:[['python3',[]],['python',[]]];
  const python=candidates.find(([cmd,args])=>spawnSync(cmd,[...args,'--version'],{encoding:'utf8'}).status===0);
  if(!python)throw Error('Python 3 is required for DOCX text/image import; no extra Python packages are needed.');
  fs.writeFileSync(destination,bytes,{flag:'wx'});
  const parsed=spawnSync(python[0],[...python[1],tool,destination,imageDir],{encoding:'utf8',maxBuffer:20*1024*1024,timeout:60000,env:{...process.env,PYTHONUTF8:'1',PYTHONDONTWRITEBYTECODE:'1'}});
  if(parsed.status!==0)throw Error(`DOCX import failed: ${parsed.stderr||parsed.error?.message||'invalid document'}. The source was preserved for review.`);
  const document={...JSON.parse(parsed.stdout),source};
  if(source.requestedTab){document.warnings.push('Google Docs tab selection is not verified by this export. Verify that the imported text/images match the intended tab.');document.status='needs-review';}
  fs.writeFileSync(manifestPath,JSON.stringify(document,null,2),{flag:'wx'});
  const context=document.blocks.map(b=>`[${b.id} | ${b.sectionId}${b.sceneHint?' | Cảnh '+b.sceneHint:''}]\n${b.parts.map(p=>p.type==='text'?p.text:`\n[Ảnh ${p.occurrenceId}: ${document.assets.find(a=>a.id===p.assetId).src}]\n`).join('')}`).join('\n\n');
  fs.writeFileSync(path.join(ws.base,'source-context.txt'),context,{flag:'wx'});
  return {status:document.status,blocks:document.blocks.length,images:document.assets.length,placements:document.imageOccurrences.length,warnings:document.warnings};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  try{
    const [input,slug]=process.argv.slice(2),root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
    if(input==='--verify'&&slug){verifyDocumentImageMap(root,slug);console.log('Document image mappings verified');}
    else {if(!input||!slug)throw Error('Usage: node scripts/import-document.mjs <Google-Docs-link|file.docx> <slug> OR --verify <slug>');console.log(JSON.stringify(await importDocument(root,input,slug),null,2));}
  }catch(error){console.error(error.message);process.exitCode=1;}
}
