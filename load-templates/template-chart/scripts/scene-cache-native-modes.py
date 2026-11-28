from pathlib import Path
import json,subprocess,sys,time
ROOT=Path(__file__).resolve().parents[1];kind=sys.argv[1]
if kind not in ('synthetic','template-chart'):raise ValueError('template')
slug='2026-11-21-phase4b-native-'+kind;base=ROOT/'videos'/slug;work=base/'.work';rows=[]
read=lambda p:json.loads(p.read_text(encoding='utf-8'))
def run(args,name):
 start=time.perf_counter()
 with (work/(name+'.log')).open('w',encoding='utf-8') as out:p=subprocess.run(args,cwd=ROOT,stdout=out,stderr=subprocess.STDOUT)
 if p.returncode:raise RuntimeError(name)
 return time.perf_counter()-start
for mode in ['NATIVE_PREFERRED','HYBRID','LEGACY']:
 config=read(base/'config/capcut.json');config['exportStrategy']=mode;(base/'config/capcut.json').write_text(json.dumps(config,indent=2))
 elapsed=run(['node','scripts/capcut-render.mjs',slug,'--cache','on'],'modes-'+mode+'-render')
 args=[sys.executable,'-B','scripts/capcut-draft.py',slug,'--silent-demo']
 if (base/'draft_content.json').exists():args+=['--update']
 export=run(args,'modes-'+mode+'-export');d=read(base/'draft_content.json');summary=read(work/'scene-cache/summary.json')
 rows.append(dict(template=kind,mode=mode,renderPipelineSeconds=elapsed,draftSeconds=export,layers=len(d['tracks']),nativeKeyframes=sum(len(k['keyframe_list']) for t in d['tracks'] for s in t['segments'] for k in s.get('common_keyframes',[])),nativeTexts=len(d['materials'].get('texts',[])),cacheHits=summary['hits'],rendered=summary['renderedScenes'],guiStatus='NOT_RUN_USER_DISABLED'))
 (work/'three-mode-results.json').write_text(json.dumps(rows,indent=2));print(json.dumps(rows[-1]),flush=True)
 if mode=='NATIVE_PREFERRED':
  run(['node','scripts/capcut-render.mjs',slug,'--cache','on'],'modes-preferred-warm')
  (work/'preferred-warm-summary.json').write_text(json.dumps(read(work/'scene-cache/summary.json'),indent=2))
  run([sys.executable,'-B','scripts/capcut-draft.py',slug,'--silent-demo','--update'],'modes-preferred-warm-export')
config=read(base/'config/capcut.json');config['exportStrategy']='NATIVE_PREFERRED';(base/'config/capcut.json').write_text(json.dumps(config,indent=2))
run(['node','scripts/capcut-render.mjs',slug,'--cache','on'],'delivery-preferred-render')
run([sys.executable,'-B','scripts/capcut-draft.py',slug,'--silent-demo','--update'],'delivery-preferred-export')
(work/'delivery-preferred-summary.json').write_text(json.dumps(read(work/'scene-cache/summary.json'),indent=2))
