"""Runs only dedicated phase3b test drafts. No GUI and no user project edits."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import time

ROOT=Path(__file__).resolve().parents[1]
kind=sys.argv[1]
if kind not in ('synthetic','template-chart'):raise ValueError('Expected a test template')
rows=[]
for mode in ('LEGACY','HYBRID','NATIVE_PREFERRED'):
    slug=f'phase3b-{kind}-{mode.lower().replace("_","-")}'
    base=(ROOT/'videos'/slug).resolve();work=base/'.work'
    if base.parent != (ROOT/'videos').resolve():raise ValueError('Unexpected test path')
    archive=work/f'previous-{time.time_ns()}';archive.mkdir(parents=True)
    if mode!='LEGACY':
        config_path=base/'config/capcut.json';config=json.loads(config_path.read_text(encoding='utf-8'));config.pop('nativeExport',None)
        config_path.write_text(json.dumps(config,ensure_ascii=False,indent=2),encoding='utf-8')
    link=ROOT/'videos/CapCut Drafts'/slug
    if link.exists():
        if not link.is_junction() or link.resolve()!=base:raise ValueError('Unexpected discovery entry')
        os.rmdir(link)
    for file in [base/'draft_content.json',base/'draft_meta_info.json',*(base/'public/rendered').glob('*.mp4')]:
        if file.exists():
            if not file.resolve().is_relative_to(base):raise ValueError('File outside test video')
            shutil.move(str(file),str(archive/file.name))
    timing={}
    steps=[('prepare',['node','scripts/capcut-native-prepare.mjs',slug]),('verify',['node',f'scripts/{kind}-verify.mjs',slug,'--concurrency','2']),('render',['node','scripts/capcut-render.mjs',slug]),('export',[sys.executable,'-B','scripts/capcut-draft.py',slug,'--silent-demo'])]
    for stage,cmd in steps:
        start=time.perf_counter()
        with (work/f'phase3b-{stage}.log').open('w',encoding='utf-8') as stream:
            result=subprocess.run(cmd,cwd=ROOT,stdout=stream,stderr=subprocess.STDOUT)
        timing[stage]=time.perf_counter()-start
        if result.returncode:
            content=(work/f'phase3b-{stage}.log').read_text(encoding='utf-8',errors='replace').splitlines()
            print(json.dumps({'slug':slug,'failedStage':stage,'tail':[s[:250] for s in content[-5:]]}),flush=True);sys.exit(1)
    draft=json.loads((base/'draft_content.json').read_text(encoding='utf-8'))
    native_path=work/'native-export-report.json'
    native=json.loads(native_path.read_text(encoding='utf-8')) if mode!='LEGACY' and native_path.exists() else None
    materials=draft['materials'];video_assets=materials.get('videos',[]);assets=[Path(m['path']) for m in video_assets if m.get('path')]
    texts=materials.get('texts',[])
    keyframes=sum(len(k['keyframe_list']) for track in draft['tracks'] for seg in track['segments'] for k in seg.get('common_keyframes',[]))
    size=lambda folder:sum(p.stat().st_size for p in folder.rglob('*') if p.is_file())
    raw=json.loads((base/'config/chart-plan.json').read_text(encoding='utf-8'))
    report={'template':kind,'testCase':'same six fictional sensors, original SVG and legacy next scene','exportMode':mode,'durationSeconds':draft['duration']/1e6,'fps':draft['fps'],
        'timingSeconds':timing,'draftBytes':(base/'draft_content.json').stat().st_size+(base/'draft_meta_info.json').stat().st_size,
        'assetBytes':size(base/'public'),'projectBytesExcludingWork':sum(size(base/p) for p in ('public','src','config'))+(base/'draft_content.json').stat().st_size+(base/'draft_meta_info.json').stat().st_size,
        'workBytes':size(work),'layerCount':len(draft['tracks']),'activeLayers':sum(bool(t['segments']) for t in draft['tracks']),
        'nativeKeyframes':keyframes,'editableTextCount':len(texts),'editableRowCount':native['nativeRows'] if native else 0,
        'intermediateClipCount':sum(a.suffix.lower()=='.mp4' for a in assets),'missingAssets':sum(not a.exists() for a in assets),'assetsAllLocal':all(a.resolve().is_relative_to(base) for a in assets),
        'fallbackCount':sum(d['mode']=='INTERMEDIATE' for d in native['decisions']) if native else 0,
        'fallbackReasons':[d for d in native['decisions'] if d['mode']=='INTERMEDIATE'] if native else [],
        'aiAuthoredMotionIntentBytes':len(json.dumps(raw['scenes'][0]['behaviors'],ensure_ascii=False,separators=(',',':')).encode()),
        'actualModelUsage':None,'capcutOpenSeconds':None,'capcutRamBytes':None,'capcutGui':'GUI_VALIDATION_NOT_AVAILABLE_USER_DISABLED','capcutVisualFidelity':None,
        'qaFailedFrames':json.loads((work/'qa/chart/report.json').read_text(encoding='utf-8'))['failed'],'errors':[],
        'measurementSource':'Executed existing full QA, render and real pyCapCut draft exporter; read actual material/keyframe lists and filesystem sizes. GUI disabled by user.',
        'missingMetrics':['CapCut GUI playback/fidelity/editing','CapCut open time/RAM','provider token usage']}
    rows.append(report);(work/'phase3b-measurement.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps({'slug':slug,'layers':report['layerCount'],'keyframes':keyframes,'nativeRows':report['editableRowCount'],'text':report['editableTextCount'],'qaFailures':report['qaFailedFrames']}),flush=True)
(ROOT/f'reports/synthetic-performance-phase3b/benchmark-{kind}.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf-8')
