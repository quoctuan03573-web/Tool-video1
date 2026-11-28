"""Pixel and object-state motion audit of the illustration band; captions/title are excluded."""
import json, sys
from pathlib import Path
from PIL import Image

base = Path(sys.argv[1])
extra = sys.argv[2:]
target_scenes = None
if '--scenes' in extra:
    idx = extra.index('--scenes')
    if idx + 1 < len(extra):
        target_scenes = {s.strip() for s in extra[idx + 1].split(',') if s.strip()}

qa = base / '.work/qa/chart'
report = json.loads((qa / 'report.json').read_text(encoding='utf-8'))
plan = json.loads((base / 'config/chart-resolved.json').read_text(encoding='utf-8'))
timeline_file = base / 'public/timeline.json'
words = (
    [w for c in json.loads(timeline_file.read_text(encoding='utf-8')).get('captions', []) for w in c.get('words', [])]
    if timeline_file.exists()
    else []
)
output = []
failures = []
for scene in plan['scenes']:
    if target_scenes is not None and scene['id'] not in target_scenes:
        continue
    samples = sorted([r for r in report['results'] if r['scene'] == scene['id'] and r.get('file')], key=lambda r: r['time'])
    if len(samples) < 3 or (scene['duration'] > 4 and any(b['time'] - a['time'] > 1.5 for a, b in zip(samples, samples[1:]))):
        raise SystemExit('ACTUAL_MOTION_SAMPLING: insufficient rendered evidence for ' + scene['id'])
    last = None
    last_objs = None
    last_change = 0
    seen = []
    gaps = []
    obj_change_count = 0
    for sample in samples:
        with Image.open(qa / sample['file']) as im:
            w, h = im.size
            current = im.crop((int(w * 72 / 1080), int(h * 250 / 1920), int(w * 1008 / 1080), int(h * 1480 / 1920))).convert('L').resize((96, 128))
        pixels = bytes(current.getdata())
        novel = not any(sum(abs(a - b) > 22 for a, b in zip(pixels, old)) / len(pixels) <= 0.0008 for old in seen[-16:]) if seen else True
        pix_changed = last is None or sum(abs(a - b) > 22 for a, b in zip(pixels, last)) / len(pixels) > 0.0008
        cur_objs = json.dumps(sample.get('objectStates', []), sort_keys=True)
        obj_changed = last_objs is not None and cur_objs != last_objs
        if obj_changed:
            obj_change_count += 1
        if (pix_changed and novel) or obj_changed:
            if sample['time'] - last_change >= 2.1:
                gaps.append((last_change, sample['time']))
            last_change = sample['time']
            seen.append(pixels)
            last = pixels
            last_objs = cur_objs
        elif last_objs is None:
            last_objs = cur_objs
    if scene['duration'] - last_change >= 2.1:
        gaps.append((last_change, scene['duration']))
    jumps = []
    for previous, current in zip(samples, samples[1:]):
        dt = current['time'] - previous['time']
        if not 0 < dt <= 1.2 / plan.get('fps', 30):
            continue
        before = {o['id']: o for o in previous.get('objectStates', [])}
        for obj in current.get('objectStates', []):
            old = before.get(obj['id'])
            if not old or min(old.get('opacity', 0), obj.get('opacity', 0)) < 0.8:
                continue
            a, c = old['box'], obj['box']
            distance = ((a[0] + a[2] / 2 - c[0] - c[2] / 2) ** 2 + (a[1] + a[3] / 2 - c[1] - c[3] / 2) ** 2) ** 0.5
            if distance > 60:
                jumps.append(dict(target=obj['id'], at=current['time'], distance=round(distance, 2), reviewRequired=True))
    issues = []
    for start, end in gaps:
        speech = [w for w in words if scene['start'] + start <= w['start'] < scene['start'] + end]
        hold = any(
            h.get('why', '').strip()
            and len(h['why'].strip()) >= 20
            and h['end'] - h['at'] <= 3.5
            and h['at'] <= start + 0.25
            and h['end'] >= end - 0.25
            for h in scene.get('director', {}).get('holds', [])
        )
        if len(speech) >= 4 and not hold:
            issues.append({'start': start, 'end': end, 'spokenWords': len(speech)})
    output.append({'scene': scene['id'], 'samples': len(samples), 'objectStateChanges': obj_change_count, 'stalledIntervals': issues, 'continuityReview': jumps})
    failures.extend(issues)
(qa / 'actual-motion.json').write_text(
    json.dumps({'automaticPixelCheckOnly': False, 'combinedPixelAndObjectAudit': True, 'semanticReviewRequired': True, 'scenes': output}, indent=2),
    encoding='utf-8',
)
if failures:
    raise SystemExit('ACTUAL_VISUAL_STALL: inspect actual-motion.json; declared events are insufficient')
