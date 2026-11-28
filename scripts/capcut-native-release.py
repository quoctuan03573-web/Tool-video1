"""Final full QA and export after validation-only adapter changes; keeps verified clips."""
from pathlib import Path
import json,os,shutil,subprocess,sys,time
ROOT=Path(__file__).resolve().parents[1];kind=sys.argv[1]
if kind not in ('synthetic','template-chart'):raise ValueError('Unexpected template')
slugs=[f'phase3b-{kind}-{m}' for m in ('legacy','hybrid','native-preferred')]
if kind=='template-chart':slugs.append('phase3b-stress-chart')
for slug in slugs:
    base=(ROOT/'videos'/slug).resolve();work=base/'.work';start=time.perf_counter()
    with (work/'final-full-qa.log').open('w',encoding='utf-8') as log:
        result=subprocess.run(['node',f'scripts/{kind}-verify.mjs',slug,'--concurrency','2'],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT)
    if result.returncode:print(json.dumps({'slug':slug,'failed':'fullQA'}),flush=True);sys.exit(1)
    qa_seconds=time.perf_counter()-start
    previous=work/f'previous-draft-{time.time_ns()}';previous.mkdir()
    link=ROOT/'videos/CapCut Drafts'/slug
    if link.exists():
        if not link.is_junction() or link.resolve()!=base:raise ValueError('Unexpected discovery entry')
        os.rmdir(link)
    for name in ('draft_content.json','draft_meta_info.json'):
        if (base/name).exists():shutil.move(str(base/name),str(previous/name))
    start=time.perf_counter()
    with (work/'final-export.log').open('w',encoding='utf-8') as log:
        result=subprocess.run([sys.executable,'-B','scripts/capcut-draft.py',slug,'--silent-demo'],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT)
    if result.returncode:print(json.dumps({'slug':slug,'failed':'export'}),flush=True);sys.exit(1)
    evidence={'slug':slug,'fullQaSeconds':qa_seconds,'draftGenerationSeconds':time.perf_counter()-start,'status':'exported','clipReuse':'Renderer/plate pixel logic unchanged; final changes validate scene timing and do not alter clips'}
    (work/'final-release.json').write_text(json.dumps(evidence,indent=2));print(json.dumps(evidence),flush=True)
