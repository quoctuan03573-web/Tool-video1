"""Offline asset reassembly from actual serialized native keyframes, NOT CapCut playback."""
import json
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
ROOT=Path(__file__).resolve().parents[1];results=[]
for kind in ('synthetic','template-chart'):
    base=ROOT/'videos'/f'phase3b-{kind}-hybrid';work=base/'.work/native-reassembly'
    frames=json.loads((work/'frames.json').read_text());draft=json.loads((base/'draft_content.json').read_text(encoding='utf-8'))
    manifest=json.loads((base/'src/native-export.json').read_text(encoding='utf-8'))
    boxes=[t['box'] for t in manifest['targets']]
    roi=(int(min(b['x'] for b in boxes)),int(min(b['y'] for b in boxes)),int(max(b['x']+b['width'] for b in boxes)+1),int(max(b['y']+b['height'] for b in boxes)+1))
    materials={m['id']:m for m in draft['materials']['videos']}
    rows=[seg for track in draft['tracks'] for seg in track['segments'] if '/native/' in materials.get(seg['material_id'],{}).get('path','').replace('\\','/')]
    def value_at(seg,property,time):
        keys=next((k['keyframe_list'] for k in seg['common_keyframes'] if k['property_type']==property),[])
        if not keys:return seg['clip']['transform']['y']
        local=round(time*1e6)-seg['target_timerange']['start']
        if local<=keys[0]['time_offset']:return keys[0]['values'][0]
        for a,b in zip(keys,keys[1:]):
            if a['time_offset']<=local<=b['time_offset']:
                p=(local-a['time_offset'])/(b['time_offset']-a['time_offset']);return a['values'][0]+p*(b['values'][0]-a['values'][0])
        return keys[-1]['values'][0]
    for frame in frames['frames']:
        image=Image.open(work/f'plate-{frame}.png').convert('RGBA');time=frame/frames['fps']
        for seg in rows:
            if not seg['target_timerange']['start']<=round(time*1e6)<sum(seg['target_timerange'][k] for k in ('start','duration')):continue
            asset=Image.open(materials[seg['material_id']]['path']).convert('RGBA');dy=-value_at(seg,'KFTypePositionY',time)*1920/2
            shifted=asset.transform(asset.size,Image.Transform.AFFINE,(1,0,0,0,1,-dy),resample=Image.Resampling.BICUBIC)
            image=Image.alpha_composite(image,shifted)
        reference=Image.open(work/f'reference-{frame}.png').convert('RGB');difference=ImageChops.difference(image.convert('RGB'),reference);stat=ImageStat.Stat(difference)
        image.save(work/f'reassembled-{frame}.png')
        region=ImageStat.Stat(difference.crop(roi))
        results.append({'template':kind,'frame':frame,'time':time,'meanAbsoluteRgbError':sum(stat.mean)/3,'rmsRgbError':sum(stat.rms)/3,'rowRegion':roi,'rowRegionMeanAbsoluteRgbError':sum(region.mean)/3,'pixelIdentical':not difference.getbbox(),'scope':'Offline replay of draft keyframes; not a CapCut visual fidelity test'})
(ROOT/'reports/synthetic-performance-phase3b/headless-reassembly.json').write_text(json.dumps(results,indent=2))
print(json.dumps({'comparisons':len(results),'maxMeanRgbError':max(r['meanAbsoluteRgbError'] for r in results),'guiValidation':False}))
