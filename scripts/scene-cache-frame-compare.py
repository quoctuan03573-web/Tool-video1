"""Decode actual OFF/cold/warm scene assets at boundaries and motion midpoints."""
from pathlib import Path
import json,subprocess,sys
from PIL import Image,ImageChops,ImageStat
ROOT=Path(__file__).resolve().parents[1];kind=sys.argv[1];base=ROOT/'videos'/('2026-11-21-phase4b-'+kind);work=base/'.work/frame-comparison';work.mkdir(parents=True,exist_ok=True)
runs=json.loads((base/'.work/benchmark-runs.json').read_text(encoding='utf-8'));lookup={r['testCase']:r for r in runs};results=[]
def frame(relative,index,label,scene):
 p=work/(label+'-'+scene+'-'+str(index)+'.png')
 subprocess.run(['ffmpeg','-v','error','-i',str(base/relative),'-vf',f'select=eq(n\\,{index})','-frames:v','1','-y',str(p)],check=True,capture_output=True)
 return Image.open(p).convert('RGB')
for scene in lookup['A_OFF']['assets']:
 for n in [0,3,15,21,24,47]:
  off=frame(lookup['A_OFF']['assets'][scene],n,'off',scene)
  for case in ['B_COLD','C_WARM']:
   on=frame(lookup[case]['assets'][scene],n,case.lower(),scene);assert off.size==on.size;d=ImageChops.difference(off,on);mean=sum(ImageStat.Stat(d).mean)/3
   results.append(dict(template=kind,scene=scene,frame=n,case=case,pixelIdentical=not d.getbbox(),meanAbsoluteRgbError=mean,scope='Decoded actual h264 scene clips; no CapCut app render claim'))
output={'template':kind,'comparisons':len(results),'pixelIdenticalFrames':sum(r['pixelIdentical'] for r in results),'maxMeanRgbError':max(r['meanAbsoluteRgbError'] for r in results),'semanticReviewRequired':any(not r['pixelIdentical'] for r in results),'results':results}
(base/'.work/frame-comparison.json').write_text(json.dumps(output,indent=2));print(json.dumps({k:v for k,v in output.items() if k!='results'}))
