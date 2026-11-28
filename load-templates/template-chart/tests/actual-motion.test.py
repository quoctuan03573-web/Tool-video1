import json,subprocess,sys
from pathlib import Path
from PIL import Image,ImageDraw
root=Path.cwd();base=Path(sys.argv[1]).resolve()/'frame-regression'
if not base.is_relative_to(root/'videos'):raise SystemExit('Test output must stay within a video folder')
for mode in ['static-declared-motion','subtitle-only','tiny-color','content-change','looping']:
 b=base/mode;qa=b/'.work/qa/chart';qa.mkdir(parents=True,exist_ok=True);(b/'config').mkdir(exist_ok=True);(b/'public').mkdir(exist_ok=True)
 samples=[]
 for i in range(6):
  im=Image.new('RGB',(216,384),'#FFFDF8');d=ImageDraw.Draw(im)
  x=(20+i*22) if mode=='content-change' else 20+(i%2)*22 if mode=='looping' else 20
  d.rectangle((x,100,x+30,170),fill=(12+i if mode=='tiny-color' else 12,12,12))
  if mode=='subtitle-only':d.text((20,320),'caption '+str(i),fill='black')
  im.save(qa/(str(i)+'.png'));samples.append(dict(scene='test',time=i,file=str(i)+'.png'))
 (qa/'report.json').write_text(json.dumps(dict(results=samples)))
 (b/'config/chart-resolved.json').write_text(json.dumps(dict(scenes=[dict(id='test',start=0,duration=6,visuals=[dict(actions=[dict(at=i,duration=1,purpose='declared') for i in range(6)])]) ])))
 (b/'public/timeline.json').write_text(json.dumps(dict(captions=[dict(words=[dict(word='spoken',start=i*.4) for i in range(15)])])))
 p=subprocess.run([sys.executable,'-B','scripts/template-chart-frame-motion.py',str(b)],capture_output=True,text=True)
 expected=mode=='content-change';assert (p.returncode==0)==expected,(mode,p.stdout,p.stderr)
 print(mode+': expected '+('PASS' if expected else 'REJECT'))
