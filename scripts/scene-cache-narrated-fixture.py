"""Reuse a previously verified take unchanged; no TTS/STT calls or fabricated approval."""
from pathlib import Path
import json,shutil
ROOT=Path(__file__).resolve().parents[1];source=ROOT/'videos/2026-11-21-phase4a-bakery-gemini';base=ROOT/'videos/2026-11-21-phase4b-narrated'
if base.exists():raise ValueError('Preserve existing narrated cache test')
for directory in ('src','script','config','public','public/illustrations','.work'): (base/directory).mkdir(parents=True,exist_ok=True)
for rel in ('src/ChartRoot.tsx','src/visuals/index.tsx','script/script.json','public/voice.mp3','public/timeline.json','public/timeline.raw.json','public/timeline.caption-check.json','config/chart-plan.json','config/chart-resolved.json','config/chart-preparation.json','config/chart-subtitles.json','config/source-facts.json','config/capcut.json','template.txt','audio.txt','voice.json'):
    p=source/rel
    if p.exists():(base/rel).parent.mkdir(parents=True,exist_ok=True);shutil.copy2(p,base/rel)
for p in (source/'public/illustrations').iterdir():
    if p.is_file():shutil.copy2(p,base/'public/illustrations'/p.name)
p=base/'config/capcut.json';config=json.loads(p.read_text(encoding='utf-8'));config['sceneAssetCache']={'mode':'on'};p.write_text(json.dumps(config,indent=2),encoding='utf-8')
(base/'context.txt').write_text('Phase4B cache regression. The verified Phase4A script, voice, raw STT, captions and timing are copied unchanged; no new approval was invented. Default LEGACY CapCut output, no background audio.',encoding='utf-8')
print(base)
