"""Actual OFF/cold/warm/edit/dependency/asset/renderer/corruption runs; dedicated fixtures."""
import json,subprocess,time,hashlib,sys,shutil
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];kind=sys.argv[1]
if kind not in ('synthetic','template-chart'):raise ValueError('template')
slug='2026-11-21-phase4b-'+kind;base=ROOT/'videos'/slug;work=base/'.work';results=[]
read=lambda p:json.loads(p.read_text(encoding='utf-8-sig'))
def put(p,d):p.write_text(json.dumps(d,ensure_ascii=False,indent=2),encoding='utf-8')
def run(args,log):
 start=time.perf_counter()
 with log.open('w',encoding='utf-8') as out:p=subprocess.run(args,cwd=ROOT,stdout=out,stderr=subprocess.STDOUT)
 if p.returncode:raise RuntimeError(str(log))
 return time.perf_counter()-start
if not (base/'config/chart-plan.json').exists():
 subprocess.run(['node','scripts/scene-cache-fixtures.mjs',kind],cwd=ROOT,check=True)
 raw=read(base/'config/chart-plan.json');scene=raw['scenes'][6];scene['visuals']=[dict(id='asset-scene',type='artwork',at=0,duration=.7,items=[],src='evidence/receiver.svg',alt='Hypothetical receiver diagram')];scene.pop('behaviors',None)
 for beat in scene['director']['beats']:beat['reveal']=['asset-scene']
 put(base/'config/chart-plan.json',raw);(base/'public/evidence').mkdir();(base/'public/evidence/receiver.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" width="936" height="700"><circle cx="468" cy="340" r="180" fill="#377F83"/><path d="M300 340 H636 M468 160 V520" stroke="#F6EFDF" stroke-width="18"/></svg>',encoding='utf-8')
elif '--resume' in sys.argv:
 if (work/'benchmark-runs.json').exists():results=read(work/'benchmark-runs.json')
else:raise ValueError('Refuse to overwrite benchmark fixture; use --resume for this dedicated test only')
for case,mode in [('A_OFF','off'),('B_COLD','on'),('C_WARM','on'),('D_ONE_SCENE','on'),('E_CROSS_SCENE','on'),('F_ASSET','on'),('G_RENDERER','on'),('H_CORRUPT','on')]:
 if any(r['testCase']==case for r in results):continue
 start=time.perf_counter();raw=read(base/'config/chart-plan.json')
 if case=='D_ONE_SCENE':raw['scenes'][3]['title']='Đối chiếu tín hiệu đã sửa'
 if case=='E_CROSS_SCENE':
  if kind=='synthetic':
   raw['scenes'][4]['visuals'][0].pop('carryFrom',None)
   raw['scenes'][4]['transition']={'kind':'paper-slide','duration':.2,'reason':'Actual incoming-transition dependency test without unsupported nested outgoing carry'}
  else:raw['scenes'][4]['visuals'][0]['carryFrom']=raw['scenes'][3]['visuals'][0]['id']
 if case=='F_ASSET':p=base/'public/evidence/receiver.svg';p.write_text(p.read_text(encoding='utf-8').replace('#377F83','#BC623D'),encoding='utf-8')
 if case=='G_RENDERER' and 'Dedicated test renderer revision 2' not in (base/'src/ChartRoot.tsx').read_text(encoding='utf-8'):
  p=base/'src/ChartRoot.tsx';p.write_text(p.read_text(encoding='utf-8')+'\n// Dedicated test renderer revision 2: invalidate the selected entry build.\n',encoding='utf-8')
 if case=='H_CORRUPT':
  ledger=read(work/'scene-cache/project-assets.json');key=next(a['key'] for a in ledger['assets'] if a['sceneId']=='scene-4');p=work/'scene-cache/entries'/key/'artifact.mp4';p.write_bytes(p.read_bytes()+b'isolated-corruption-test')
 put(base/'config/chart-plan.json',raw)
 run(['node','--input-type=module','-e',f"import fs from 'node:fs';import {{resolvePlan}} from './src/templates/creative/{kind}/timing.mjs';const b='videos/{slug}',raw=JSON.parse(fs.readFileSync(b+'/config/chart-plan.json'));fs.writeFileSync(b+'/config/chart-resolved.json',JSON.stringify(resolvePlan(raw,{{}}),null,2));"],work/(case+'-resolve.log'))
 render_wall=run(['node','scripts/capcut-render.mjs',slug,'--cache',mode],work/(case+'-render.log'))
 export_args=[sys.executable,'-B','scripts/capcut-draft.py',slug,'--silent-demo']
 if (base/'draft_content.json').exists():export_args.append('--update')
 export=run(export_args,work/(case+'-export.log'));cache=read(work/'scene-cache/summary.json');draft=read(base/'draft_content.json');ledger=read(work/'scene-cache/project-assets.json');qa=read(work/'qa/chart/report.json')
 content=base/'draft_content.json';native_keys=sum(len(k['keyframe_list']) for t in draft['tracks'] for s in t['segments'] for k in s.get('common_keyframes',[])); assets=[Path(x['path']) for entries in draft['materials'].values() if isinstance(entries,list) for x in entries if isinstance(x,dict) and x.get('path') and Path(x['path']).is_absolute()]
 entry=dict(template=kind,testCase=case,cacheMode=mode,totalExecutionSeconds=time.perf_counter()-start,renderPipelineSeconds=render_wall,sceneRenderSeconds=cache['sceneRenderSeconds'],assetPreparationSeconds=cache['assetPreparationSeconds']+cache['bundlePreparationSeconds'],qaSeconds=cache['qaSeconds'],clipQaSeconds=cache['clipQaSeconds'],capcutDraftSeconds=export,cacheLookupSeconds=cache['lookupSeconds'],fingerprintSeconds=cache['fingerprintSeconds'],hits=cache['hits'],misses=cache['misses'],invalidations=cache['invalidations'],integrityFailures=cache['integrityFailures'],renderedScenes=cache['renderedScenes'],reusedScenes=cache['reusedScenes'],assetBytesReused=cache['bytesReused'],qaReused=cache['qaReused'],diskUsage=cache['disk'],outputChecksums={a['sceneId']:a['sha256'] for a in ledger['assets']},assets={a['sceneId']:a['media'] for a in ledger['assets']},assetIntegrity=dict(missing=sum(not p.exists() for p in assets),allLocal=all(p.resolve().is_relative_to(base.resolve()/'public') for p in assets)),layerCount=len(draft['tracks']),nativeKeyframes=native_keys,nativeTexts=len(draft['materials'].get('texts',[])),qaFailedFrames=qa['failed'],qaFrames=qa['rendered'],sceneBoundaries=[s['target_timerange'] for t in draft['tracks'] if t['name']=='Scenes' for s in t['segments']],guiStatus='NOT_RUN_USER_DISABLED',actualModelTokens=None,measurementSource='Executed existing renderer, current full QA and original pyCapCut exporter with tool-owned atomic update; dedicated 10-scene fixture',missingMetrics=['CapCut GUI playback/editability/open time/RAM','billed model tokens'])
 assert not entry['assetIntegrity']['missing'] and entry['assetIntegrity']['allLocal'] and not entry['qaFailedFrames']
 results.append(entry);put(work/'benchmark-runs.json',results);print(json.dumps({k:entry[k] for k in ('template','testCase','totalExecutionSeconds','renderedScenes','reusedScenes','qaFailedFrames')}),flush=True)
