"""Change real fixture SVG rendering, verify invalidation/pixels, restore original source."""
from pathlib import Path
import json,subprocess,sys,time
from PIL import Image,ImageChops,ImageStat
ROOT=Path(__file__).resolve().parents[1];kind=sys.argv[1]
if kind not in ('synthetic','template-chart'):raise ValueError('template')
slug='2026-11-21-phase4b-native-'+kind;base=ROOT/'videos'/slug;work=base/'.work/actual-renderer-regression';work.mkdir(parents=True,exist_ok=True);source=base/'src/visuals/index.tsx';original=source.read_bytes();(work/'original-index.tsx').write_bytes(original)
read=lambda p:json.loads(p.read_text(encoding='utf-8'))
def run(args,label):
 start=time.perf_counter()
 with (work/(label+'.log')).open('w',encoding='utf-8') as out:p=subprocess.run(args,cwd=ROOT,stdout=out,stderr=subprocess.STDOUT)
 if p.returncode:raise RuntimeError(label)
 return time.perf_counter()-start
def get_asset():return next(a for a in read(base/'.work/scene-cache/project-assets.json')['assets'] if a['sceneId']=='sensor-filter')
before=get_asset();modified=original.replace(b'r="9"',b'r="13"')
if modified==original:raise ValueError('Expected dedicated fixture circle primitive')
try:
 source.write_bytes(modified);duration=run(['node','scripts/capcut-render.mjs',slug,'--cache','on'],'changed-renderer');run([sys.executable,'-B','scripts/capcut-draft.py',slug,'--silent-demo','--update'],'changed-export');after=get_asset();summary=read(base/'.work/scene-cache/summary.json')
 for label,asset in [('before',before),('after',after)]:run(['ffmpeg','-v','error','-i',str(base/asset['media']),'-vf','select=eq(n\\,60)','-frames:v','1','-y',str(work/(label+'.png'))],label+'-decode')
 a=Image.open(work/'before.png').convert('RGB');b=Image.open(work/'after.png').convert('RGB');difference=ImageChops.difference(a,b);mean=sum(ImageStat.Stat(difference).mean)/3
 if not difference.getbbox() or before['sha256']==after['sha256']:raise ValueError('Actual SVG source edit did not change decoded pixels')
 result=dict(template=kind,mutation='Dedicated fixture moving-dot radius 9 ->13; production template/design/narration unchanged',renderPipelineSeconds=duration,renderedScenes=summary['renderedScenes'],reusedScenes=summary['reusedScenes'],oldChecksum=before['sha256'],newChecksum=after['sha256'],decodedFrame=60,meanAbsoluteRgbError=mean,pixelChangeObserved=True,guiStatus='NOT_RUN_USER_DISABLED')
 (work/'result.json').write_text(json.dumps(result,indent=2));print(json.dumps(result),flush=True)
finally:source.write_bytes(original)
run(['node','scripts/capcut-render.mjs',slug,'--cache','on'],'restore-original-renderer');run([sys.executable,'-B','scripts/capcut-draft.py',slug,'--silent-demo','--update'],'restored-export')
(work/'restored-summary.json').write_text(json.dumps(read(base/'.work/scene-cache/summary.json'),indent=2))
