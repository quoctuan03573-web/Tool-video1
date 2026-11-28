"""Optional Continuous Workspace hybrid adapter; shares the native caption engine."""
from pathlib import Path
import json, hashlib, importlib.util, subprocess, shutil, time, uuid

def export_workspace(root, slug):
    if not slug or any(c not in 'abcdefghijklmnopqrstuvwxyz0123456789-' for c in slug):
        raise ValueError('Invalid slug')
    base = root / 'videos' / slug
    read = lambda p: json.loads(p.read_text(encoding='utf-8-sig'))
    config = read(base / 'config/capcut.json')
    if not config.get('continuousWorkspace'):
        return False
    if config.get('exportStrategy','LEGACY')!='LEGACY':
        raise ValueError('Continuous mode supports verified hybrid visuals and native captions, not native object keyframes')
    import pycapcut as cc
    started = time.perf_counter()
    if (base / 'draft_content.json').exists() or (base / 'draft_meta_info.json').exists():
        raise FileExistsError('Never overwrite an existing continuous draft; use a new video slug')
    qa = read(base / '.work/continuous-qa.json')
    timeline = read(base / 'public/timeline.json')
    plan = read(base / 'config/chart-resolved.json')
    proof = read(base / '.work/continuous-audio-proof.json')
    for relative, expected in proof.items():
        if hashlib.sha256((base / relative).read_bytes()).hexdigest() != expected:
            raise ValueError('Audio/script/alignment changed after verification: ' + relative)
    javascript = '''import fs from 'node:fs';import path from 'node:path';import {continuousQaFingerprint} from './scripts/continuous-workspace-qa.mjs';import {registerContinuousEvidence} from './scripts/continuous-workspace-evidence.mjs';import {sceneDependencies,SceneAssetCache} from './scripts/scene-asset-cache.mjs';const root=process.cwd(),base=process.argv[1],plan=JSON.parse(fs.readFileSync(path.join(base,'config/chart-resolved.json'))),config=JSON.parse(fs.readFileSync(path.join(base,'config/capcut.json')));const qa=JSON.parse(fs.readFileSync(path.join(base,'.work/continuous-qa.json')));if(qa.status!=='PASS'||qa.fingerprint!==continuousQaFingerprint(root,base))throw Error('Fresh actual QA required');await registerContinuousEvidence(root,base,plan,qa);const cache=new SceneAssetCache(base,{mode:'verify'});for(const job of config.renders){const dep=sceneDependencies({project:root,base,plan,sceneId:job.inputProps.sceneId,job});if(!cache.inspect(dep).hit)throw Error('Current clip cache certificate required');}console.log('PASS');'''
    subprocess.run(['node', '--input-type=module', '-e', javascript, str(base)], cwd=root, check=True, capture_output=True)
    duration = round(timeline['duration'] * 1e6)
    staging = base / '.work' / ('continuous-export-' + uuid.uuid4().hex)
    staging.mkdir(parents=True)
    name = slug + ' - Continuous Canvas'
    draft = cc.DraftFolder(str(staging)).create_draft(name, plan['width'], plan['height'], fps=plan['fps'])
    draft.add_track(cc.TrackType.video, 'Continuous visual workspace')
    draft.add_track(cc.TrackType.audio, 'Approved main narration')
    draft.add_track(cc.TrackType.text, 'Captions')
    segments = []
    for index, scene in enumerate(config['scenes']):
        media = (base / scene['media']).resolve(strict=True)
        if not media.is_relative_to(base.resolve()):
            raise ValueError('Clip escapes video folder')
        start = round(scene['start'] * 1e6)
        end = round(config['scenes'][index + 1]['start'] * 1e6) if index + 1 < len(config['scenes']) else duration
        if end <= start:
            raise ValueError('Invalid clip timerange')
        draft.add_segment(cc.VideoSegment(str(media), cc.Timerange(start, end - start), volume=0), 'Continuous visual workspace')
        segments.append({'start': start, 'end': end, 'media': str(media)})
    narration = cc.AudioMaterial(str(base / 'public/voice.mp3'))
    narration.duration = max(narration.duration, duration)
    draft.add_segment(cc.AudioSegment(narration, cc.Timerange(0, duration), volume=1), 'Approved main narration')
    spec = importlib.util.spec_from_file_location('shared_motion_captions', root / 'scripts/capcut-motion-captions.py')
    captions = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(captions)
    native = captions.add_captions(cc, draft, base, config, timeline, duration)
    draft.save()
    folder = staging / name
    content = read(folder / 'draft_content.json')
    assert len(content['materials']['audios']) == 1
    assert all(s['volume'] == 0 for t in content['tracks'] if t['type'] == 'video' for s in t['segments'])
    discovery = root / 'videos/CapCut Drafts' / slug
    if discovery.exists() and discovery.resolve() != base.resolve():
        raise FileExistsError('Discovery entry points to another video')
    meta = read(folder / 'draft_meta_info.json')
    meta.update(draft_fold_path=discovery.as_posix(), draft_root_path=discovery.parent.as_posix(), tm_duration=duration)
    (folder / 'draft_meta_info.json').write_text(json.dumps(meta, ensure_ascii=False), encoding='utf-8')
    for file in folder.iterdir():
        if file.name != 'draft_content.json':
            shutil.copyfile(file, base / file.name)
    shutil.copyfile(folder / 'draft_content.json', base / 'draft_content.json')
    discovery.parent.mkdir(exist_ok=True)
    quote = lambda p: "'" + str(p).replace("'", "''") + "'"
    if not discovery.exists():
        subprocess.run(['powershell', '-NoProfile', '-NonInteractive', '-Command', 'New-Item -ItemType Junction -Path ' + quote(discovery) + ' -Target ' + quote(base) + ' | Out-Null'], check=True)
    report = {'status': 'PASS', 'draft': str(base), 'clips': segments, 'nativeCaptions': native, 'titleEditability': 'hybrid footage, not native glyphs', 'narrationTracks': 1, 'auxiliaryAudio': 0, 'guiStatus': 'PENDING_USER_VALIDATION', 'exportSeconds': time.perf_counter() - started}
    (base / '.work/continuous-export.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(base)
    return True
