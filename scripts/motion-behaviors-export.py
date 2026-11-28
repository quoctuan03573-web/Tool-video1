"""Measured comparison through existing guarded exporters; only owned phase4a demos."""
import json,os,shutil,subprocess,sys,time
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];kind=sys.argv[1]
if kind not in ('synthetic','template-chart'):raise ValueError('template')
base=(ROOT/'videos'/('2026-11-21-phase4a-'+kind)).resolve();work=base/'.work';slug=base.name
read=lambda p:json.loads(p.read_text(encoding='utf-8'))
def run(args,name):
 start=time.perf_counter()
 with (work/(name+'.log')).open('w',encoding='utf-8') as log:
  proc=subprocess.run(args,cwd=ROOT,stdout=log,stderr=subprocess.STDOUT)
 if proc.returncode:raise RuntimeError(name+' failed; inspect local log')
 return time.perf_counter()-start
rows=[]
for mode in (('NATIVE_PREFERRED',) if '--final' in sys.argv else ('LEGACY','HYBRID','NATIVE_PREFERRED')):
 config=read(base/'config/capcut.json');config['exportStrategy']=mode
 (base/'config/capcut.json').write_text(json.dumps(config,indent=2))
 prep=run(['node','scripts/capcut-native-prepare.mjs',slug],mode+'-prepare')
 config=read(base/'config/capcut.json');config['renders']=[job for job in config.get('renders',[]) if not (base/job['output']).exists()]
 (base/'config/capcut.json').write_text(json.dumps(config,indent=2))
 verify=run(['node',f'scripts/{kind}-verify.mjs',slug,'--concurrency','2'],mode+'-verify')
 render=run(['node','scripts/capcut-render.mjs',slug],mode+'-render')
 link=ROOT/'videos/CapCut Drafts'/slug
 archive=work/('mode-'+mode);archive.mkdir(exist_ok=True)
 if (base/'draft_content.json').exists():
  if not link.is_junction() or link.resolve()!=base:raise ValueError('Unexpected discovery entry')
  os.rmdir(link)
  for f in ('draft_content.json','draft_meta_info.json'):
   dest=work/('previous-'+mode+'-'+str(time.time_ns())+'-'+f);shutil.move(str(base/f),str(dest))
 export=run([sys.executable,'-B','scripts/capcut-draft.py',slug,'--silent-demo'],mode+'-export')
 for f in ('draft_content.json','draft_meta_info.json'):shutil.copy2(base/f,archive/f)
 draft=read(base/'draft_content.json');qa=read(work/'qa/chart/report.json')
 assets=[Path(x['path']) for key in ('videos','audios') for x in draft['materials'].get(key,[]) if x.get('path')]
 report={'template':kind,'mode':mode,'prepareSeconds':prep,'verifySeconds':verify,'renderSeconds':render,'exportSeconds':export,'layerCount':len(draft['tracks']),'nativeKeyframeCount':sum(len(k['keyframe_list']) for t in draft['tracks'] for s in t['segments'] for k in s.get('common_keyframes',[])),'editableTextCount':len(draft['materials'].get('texts',[])),'intermediateAssetCount':sum(p.suffix=='.mp4' for p in assets),'draftBytes':sum((base/f).stat().st_size for f in ('draft_content.json','draft_meta_info.json')),'missingAssets':sum(not p.exists() for p in assets),'allAssetsLocal':all(p.resolve().is_relative_to(base) for p in assets),'qaFrames':qa['rendered'],'qaFailedFrames':qa['failed'],'gui':'NOT_RUN_USER_DISABLED','visualFidelity':'headless QA only; no new GUI acceptance'}
 assert not report['missingAssets'] and report['allAssetsLocal'] and not report['qaFailedFrames']
 rows.append(report);(work/('final-export-benchmark.json' if '--final' in sys.argv else 'export-benchmark.json')).write_text(json.dumps(rows,indent=2));print(json.dumps(report),flush=True)
