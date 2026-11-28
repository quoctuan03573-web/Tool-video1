import {afterEach,expect,it,vi} from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
// @ts-expect-error Node helper
import {googleDocExport,importDocument,verifyDocumentImageMap} from '../scripts/import-document.mjs';
const roots:string[]=[];
function fixture(){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'doc-source-tool-test-'));roots.push(root);
  const source=path.join(root,'sample.docx');
  const result=spawnSync('python',['-c',`
import zipfile,sys,json,base64
data=json.loads(sys.stdin.buffer.read().decode('utf-8'))
with zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED) as z:
 for name,text in data.items():z.writestr(name,base64.b64decode(text[7:]) if text.startswith('base64:') else text)
`,source],{input:JSON.stringify({
    'word/document.xml':'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body><w:p><w:r><w:t>Cảnh 1: So sánh</w:t></w:r></w:p><w:p><w:r><w:t>Giữ đúng số 0,7 và chữ Việt.</w:t><w:drawing><a:blip r:embed="rId1"/></w:drawing></w:r></w:p><w:p><w:r><w:t>Cảnh 2: Kết luận</w:t></w:r></w:p><w:p><w:r><w:drawing><a:blip r:embed="rId1"/></w:drawing><w:t>Ảnh dùng lại có chủ đích.</w:t></w:r></w:p></w:body></w:document>',
    'word/_rels/document.xml.rels':'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/picture.png"/></Relationships>',
    'word/media/picture.png':'base64:iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aC4sAAAAASUVORK5CYII='
  }),encoding:'utf8'});
  if(result.status!==0)throw Error(result.stderr);
  return {root,source};
}
afterEach(()=>{vi.unstubAllGlobals();for(const root of roots.splice(0))fs.rmSync(root,{recursive:true,force:true});});
it('recognizes Docs document IDs and rejects non-Docs/sign-in/published links',()=>{
  expect(googleDocExport('https://docs.google.com/document/d/abcdefghijk123/edit').url).toContain('format=docx');
  expect(googleDocExport('https://docs.google.com/document/u/0/d/abcdefghijk123/edit?tab=t.1').requestedTab).toBe('t.1');
  for(const url of ['https://example.com/document/d/abcdefghijk123/edit','https://docs.google.com/document/d/e/published/pub','http://docs.google.com/document/d/abcdefghijk123/edit'])expect(()=>googleDocExport(url)).toThrow();
});
it('imports Unicode, inline order, tiny images and reused placements into only the video folder',async()=>{
  const {root,source}=fixture();const report=await importDocument(root,source,'sample-video');
  expect(report.status).toBe('ready');expect(report.images).toBe(1);expect(report.placements).toBe(2);
  const base=path.join(root,'videos/sample-video'),doc=JSON.parse(fs.readFileSync(path.join(base,'source-document.json'),'utf8'));
  expect(doc.blocks[1].parts.map((p:any)=>p.type)).toEqual(['text','image']);
  expect(doc.blocks[3].parts.map((p:any)=>p.type)).toEqual(['image','text']);
  expect(doc.imageOccurrences.map((p:any)=>p.sceneHint)).toEqual([1,2]);
  expect(doc.blocks[1].text).toBe('Giữ đúng số 0,7 và chữ Việt.');
  expect(fs.existsSync(path.join(base,'public',doc.assets[0].src))).toBe(true);
  expect(fs.existsSync(path.join(root,'public'))).toBe(false);
  await expect(importDocument(root,source,'sample-video')).rejects.toThrow('already imported');
});
it('blocks render verification until every placement is mapped to a real scene or justified omission',async()=>{
  const {root,source}=fixture();await importDocument(root,source,'sample-video');const base=path.join(root,'videos/sample-video');
  const write=(maps:any[])=>fs.writeFileSync(path.join(base,'spec.json'),JSON.stringify({scenes:[{id:'scene-1'}],documentImageMap:maps}));
  write([]);expect(()=>verifyDocumentImageMap(root,'sample-video')).toThrow('no scene mapping');
  const maps=[{occurrenceId:'placement-001',sceneId:'scene-1',usage:'used',reason:'First supplied illustration'},{occurrenceId:'placement-002',sceneId:null,usage:'omitted',reason:'Explicit duplicate placement for this fixture'}];
  write(maps);expect(()=>verifyDocumentImageMap(root,'sample-video')).not.toThrow();
  write([{...maps[0],sceneId:'unknown'},maps[1]]);expect(()=>verifyDocumentImageMap(root,'sample-video')).toThrow('Unknown scene');
});
it('reports missing image relationships instead of silently claiming a complete import',async()=>{
  const {root,source}=fixture();
  const changed=spawnSync('python',['-c',"import zipfile,sys; p=sys.argv[1]; z=zipfile.ZipFile(p); d={n:z.read(n) for n in z.namelist() if n!='word/media/picture.png'}; z.close(); z=zipfile.ZipFile(p,'w'); [z.writestr(n,b) for n,b in d.items()]; z.close()",source],{encoding:'utf8'});expect(changed.status).toBe(0);
  const report=await importDocument(root,source,'sample-video');expect(report.status).toBe('needs-review');expect(report.warnings.length).toBeGreaterThan(0);
  expect(()=>verifyDocumentImageMap(root,'sample-video')).toThrow('needs review');
});
it('does not mistake login HTML or permission denial for a document',async()=>{
  const {root}=fixture();vi.stubGlobal('fetch',vi.fn(async()=>new Response('<html>Sign in</html>',{status:200})));
  await expect(importDocument(root,'https://docs.google.com/document/d/abcdefghijk123/edit','restricted-video')).rejects.toThrow('HTML/login');
  expect(fs.existsSync(path.join(root,'videos/restricted-video/source-document.json'))).toBe(false);
});
it('tests the URL/export path with fixture bytes and flags selected-tab ambiguity',async()=>{
  const {root,source}=fixture();vi.stubGlobal('fetch',vi.fn(async()=>new Response(fs.readFileSync(source),{status:200})));
  const report=await importDocument(root,'https://docs.google.com/document/d/abcdefghijk123/edit?tab=t.1','tab-video');
  expect(report.images).toBe(1);expect(report.status).toBe('needs-review');expect(report.warnings.join(' ')).toContain('tab');
});
it('reports permission denial and does not follow sign-in redirects',async()=>{
  const {root}=fixture();const url='https://docs.google.com/document/d/abcdefghijk123/edit';
  vi.stubGlobal('fetch',vi.fn(async()=>new Response('',{status:403})));
  await expect(importDocument(root,url,'denied-video')).rejects.toThrow('HTTP 403');
  const redirected=vi.fn(async()=>new Response('',{status:302,headers:{location:'https://accounts.google.com/signin'}}));
  vi.stubGlobal('fetch',redirected);
  await expect(importDocument(root,url,'login-video')).rejects.toThrow('sign-in');
  expect(redirected).toHaveBeenCalledTimes(1);
});
it('rejects ZIP traversal without extracting files outside the video folder',async()=>{
  const {root,source}=fixture();
  const changed=spawnSync('python',['-c',"import zipfile,sys; z=zipfile.ZipFile(sys.argv[1],'a'); z.writestr('../escape.txt','never extract'); z.close()",source],{encoding:'utf8'});
  expect(changed.status).toBe(0);
  await expect(importDocument(root,source,'unsafe-video')).rejects.toThrow('Unsafe ZIP');
  expect(fs.existsSync(path.join(root,'escape.txt'))).toBe(false);
  expect(fs.existsSync(path.join(root,'videos/unsafe-video/source-document.json'))).toBe(false);
});
