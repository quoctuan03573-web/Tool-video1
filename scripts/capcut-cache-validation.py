"""Additional cache/publish guards around the existing pyCapCut exporter, not an exporter."""
from contextlib import contextmanager
import hashlib,json,os,shutil,time,subprocess
from pathlib import Path
from uuid import uuid4

def read(p):return json.loads(p.read_text(encoding='utf-8-sig'))
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def atomic(p,data):
    p.parent.mkdir(parents=True,exist_ok=True);tmp=p.with_name(p.name+'.'+uuid4().hex+'.tmp');tmp.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8');os.replace(tmp,p)
def local(base,rel):
    p=base/rel
    if not p.resolve().is_relative_to(base) or any(a.is_symlink() or a.is_junction() for a in [p,*p.parents] if a!=base and a.is_relative_to(base)):raise ValueError('Nonlocal cache path')
    return p

@contextmanager
def project_lock(base,timeout=600):
    key=hashlib.sha256(('project:'+str(base).lower()).encode()).hexdigest();lock=local(base,'.work/scene-cache/locks/'+key);lock.parent.mkdir(parents=True,exist_ok=True);token=uuid4().hex;start=time.monotonic()
    while True:
        try:lock.mkdir();atomic(lock/'owner.json',dict(pid=os.getpid(),token=token,createdAt=time.time()));break
        except FileExistsError:
            try:
                owner=read(lock/'owner.json')
                # Windows: os.kill(pid,0) can terminate a process on some runtimes.
                # Query only process existence via the Win32 API instead.
                if os.name=='nt':
                    import ctypes
                    handle=ctypes.windll.kernel32.OpenProcess(0x1000,False,int(owner['pid']))
                    alive=bool(handle)
                    if handle:ctypes.windll.kernel32.CloseHandle(handle)
                else:
                    try:os.kill(int(owner['pid']),0);alive=True
                    except ProcessLookupError:alive=False
                if not alive:os.rename(lock,lock.with_name(lock.name+'.abandoned-'+uuid4().hex));continue
            except (OSError,ValueError,KeyError):pass
            if time.monotonic()-start>timeout:raise TimeoutError('Live project cache lock was not stolen')
            time.sleep(.1)
    try:yield
    finally:
        if (lock/'owner.json').exists() and read(lock/'owner.json').get('token')==token:(lock/'owner.json').unlink();lock.rmdir()

def verify_asset_ledger(base,config):
    options=config.get('sceneAssetCache',{})
    if not options.get('runtimeActive'):return
    ledger=read(local(base,options.get('manifest','.work/scene-cache/project-assets.json')))
    source_plan=next((local(base,rel) for rel in ('config/chart-resolved.json','config/plan-resolved.json','config/pilot-plan.json') if (base/rel).is_file()), local(base,'config/chart-resolved.json'))
    if ledger.get('status')!='VERIFIED' or ledger.get('sourceFileSha256')!=sha(source_plan):raise ValueError('Stale scene cache ledger')
    layout=read(local(base,'config/chart-layout.json'))
    if ledger.get('qaFingerprint')!=layout.get('fingerprint'):raise ValueError('Cache ledger lacks current full QA')
    # Recompute current pixel keys in the same authoritative dependency module.
    # A fresh layout pass alone cannot bless an old clip after a source edit.
    root=Path(__file__).resolve().parents[1]
    code="""import fs from 'node:fs';import path from 'node:path';import {sceneDependencies} from './scripts/scene-asset-cache.mjs';const base=process.argv[1],read=p=>JSON.parse(fs.readFileSync(path.join(base,p),'utf8'));const planRel=['config/chart-resolved.json','config/plan-resolved.json','config/pilot-plan.json'].find(r=>fs.existsSync(path.join(base,r)))??'config/chart-resolved.json';const plan=read(planRel),config=read('config/capcut.json'),ledger=read('.work/scene-cache/project-assets.json'),memo=new Map();for(const a of ledger.assets){const job=config.sceneAssetCache.jobs.find(j=>j.inputProps.sceneId===a.sceneId);if(!job)throw Error('Missing job provenance');const d=sceneDependencies({project:process.cwd(),base,plan,sceneId:a.sceneId,job,memo});if(d.key!==a.key||d.qaRuleHash!==a.verification.qaRuleHash)throw Error('Stale verified scene asset '+a.sceneId);}console.log('Current scene dependencies verified');"""
    checked=subprocess.run(['node','--input-type=module','-e',code,str(base)],cwd=root,capture_output=True,text=True)
    if checked.returncode:raise ValueError('Current scene dependencies differ from cached pixels: '+checked.stderr[-1200:])
    scene_ids=[s['id'] for s in layout['plan']['scenes']]
    for a in ledger['assets']:
        if a['sceneId'] not in scene_ids or config['scenes'][scene_ids.index(a['sceneId'])]['media']!=a['media']:raise ValueError('Cached scene media mismatch')
        p=local(base,a['media'])
        if not p.is_file() or not p.is_relative_to(base/'public') or sha(p)!=a['sha256'] or a.get('verification',{}).get('passed') is not True:raise ValueError('Unverified or corrupt materialized scene asset')

def validate_draft(base,content,config,total):
    if abs(content['duration']-total)>1:raise ValueError('Final draft duration mismatch')
    materials={m['id']:m for entries in content['materials'].values() if isinstance(entries,list) for m in entries if isinstance(m,dict) and 'id' in m}
    for kind in ('videos','audios'):
        for m in content['materials'].get(kind,[]):
            if m.get('path'):
                p=Path(m['path'])
                if not p.is_file() or not p.resolve().is_relative_to(base/'public'):raise ValueError('Draft media must reference durable local public assets')
    segment_media=[]
    for track in content['tracks']:
        for seg in track['segments']:
            span=seg['target_timerange'];end=span['start']+span['duration']
            if span['start']<0 or span['duration']<=0 or end>total+round(1e6/content['fps']):raise ValueError('Segment outside final timeline')
            if seg['material_id'] not in materials:raise ValueError('Dangling material reference')
            for k in seg.get('common_keyframes',[]):
                for point in k['keyframe_list']:
                    if point['time_offset']<0 or point['time_offset']>span['duration']:raise ValueError('Native keyframe outside segment')
            m=materials[seg['material_id']]
            if m.get('path'):segment_media.append((Path(m['path']).resolve(),span['start'],end))
    for i,s in enumerate(config['scenes']):
        expected=local(base,s['media']).resolve();start=round(s['start']*1e6);end=round(config['scenes'][i+1]['start']*1e6) if i+1<len(config['scenes']) else total
        if not any(p==expected and abs(a-start)<=1 and abs(b-end)<=round(1e6/content['fps']) for p,a,b in segment_media):raise ValueError('Final scene boundary/media mismatch')
    return dict(status='passed',duration=total,tracks=len(content['tracks']),materials=len(materials),segments=sum(len(t['segments']) for t in content['tracks']))

def publish(staged,base,content,meta,update):
    state_file=local(base,'.work/scene-cache/published-draft.json');existing=base/'draft_content.json';old_content=read(existing) if existing.exists() else None
    if old_content:
        if not update:raise FileExistsError('Draft exists; explicit --update is required')
        if not state_file.exists():raise ValueError('Existing draft has no tool-owned publish provenance; user project was preserved')
        for name,h in read(state_file)['files'].items():
            p=local(base,name)
            if not p.exists():raise ValueError('Published draft file missing; refusing update')
            if name!='draft_meta_info.json' and sha(p)!=h:raise ValueError('Draft changed outside the tool; refusing to overwrite user edits')
        # CapCut's home index rewrites metadata without editing the timeline: names,
        # path separators and additional app fields. Preserve these, but protect identity.
        current_meta=read(base/'draft_meta_info.json')
        if (not isinstance(current_meta.get('draft_id'),str) or current_meta.get('draft_name') not in (base.name,base.name+' - CapCut') or Path(current_meta.get('draft_fold_path','')).resolve()!=(base.parent/'CapCut Drafts'/base.name).resolve() or current_meta.get('tm_duration')!=old_content['duration']):raise ValueError('Draft identity/name/timing metadata changed; refusing update')
        meta={**current_meta,**meta}
        # CapCut can assign a separate home-index ID while leaving content intact.
        # Keep both stable rather than inventing a new list entry on every update.
        content['id']=old_content['id'];meta['draft_id']=current_meta['draft_id'];meta['tm_draft_create']=current_meta.get('tm_draft_create',meta['tm_draft_create'])
    atomic(staged/'draft_content.json',content);atomic(staged/'draft_meta_info.json',meta)
    names=[p.name for p in staged.iterdir() if p.is_file()];names.sort(key=lambda n:n=='draft_content.json')
    history=local(base,'.work/capcut-history/'+str(time.time_ns()));history.mkdir(parents=True)
    old_names=[];new_names=[]
    for name in names:
        if (base/name).exists():shutil.copy2(base/name,history/name);old_names.append(name)
        else:new_names.append(name)
    try:
        for name in names:os.replace(staged/name,base/name)
        atomic(state_file,dict(schemaVersion=1,projectId=content['id'],files={name:sha(base/name) for name in names},publishedAt=time.time()))
    except Exception:
        for name in old_names:
            temp=base/(name+'.rollback-'+uuid4().hex);shutil.copy2(history/name,temp);os.replace(temp,base/name)
        for name in new_names:
            if (base/name).exists():(base/name).unlink()
        raise
    return history
