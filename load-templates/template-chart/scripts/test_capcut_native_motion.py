import importlib.util
import json
import math
from pathlib import Path
import unittest

ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('native_motion',ROOT/'scripts/capcut-native-motion.py')
native=importlib.util.module_from_spec(spec);spec.loader.exec_module(native)

class NativeMotionTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        from PIL import Image
        base=ROOT/'.test-work/capcut-native-motion/.work';base.mkdir(parents=True,exist_ok=True)
        Image.new('RGBA',(1080,1920),(0,0,0,0)).save(base/'probe.png')
    def test_coordinates_follow_existing_half_canvas_convention(self):
        self.assertEqual(native.position(540,960),(0,0));self.assertEqual(native.position(0,0),(-1,1));self.assertEqual(native.position(1080,1920),(1,-1))
        with self.assertRaises(ValueError):native.position(float('nan'),0)

    def test_scene_offset_is_segment_relative_microseconds(self):
        self.assertEqual(native.segment_offset(120,3.5,122,4000000),1500000)
        with self.assertRaises(ValueError):native.segment_offset(120,1,122,4000000)

    def test_smoothstep_approximation_has_explained_subpixel_bound(self):
        target={'program':{'tracks':[{'id':'r','removed':False,'keyframes':[{'at':3,'rank':5},{'at':4,'rank':2}]}]},'rowId':'r','rowPitch':90,'start':2,'sceneStart':0}
        samples=native.sample_reflow(target);maximum=0
        for index in range(1001):
            time=3+index/1000;p=time-3;expected=-270*p*p*(3-2*p)
            for (a,x),(b,y) in zip(samples,samples[1:]):
                if a<=time<=b:
                    actual=x+(y-x)*(time-a)/(b-a);maximum=max(maximum,abs(actual-expected));break
        self.assertLessEqual(maximum,.75)

    def test_real_sdk_serializes_basic_keyframes_and_rejects_text_alpha(self):
        import pycapcut as cc
        from PIL import Image
        base=ROOT/'.test-work/capcut-native-motion/.work';base.mkdir(parents=True,exist_ok=True);png=base/'probe.png';Image.new('RGBA',(1080,1920),(0,0,0,0)).save(png)
        segment=cc.VideoSegment(str(png),cc.Timerange(120000000,2000000))
        for name,end in [('position_x',.2),('position_y',-.2),('scale_x',.8),('scale_y',.8),('rotation',15),('alpha',.5)]:
            native.add_property(cc,segment,name,[(0,1 if name in ['alpha','scale_x','scale_y'] else 0),(1000000,end)])
        data=segment.export_json();self.assertEqual(len(data['common_keyframes']),6)
        self.assertTrue(all(k['keyframe_list'][1]['time_offset']==1000000 for k in data['common_keyframes']))
        text=cc.TextSegment('Tiếng Việt',cc.Timerange(0,2000000))
        with self.assertRaises(ValueError):native.add_property(cc,text,'alpha',[(0,1)],is_text=True)

    def test_missing_or_tampered_asset_fails_closed(self):
        base=ROOT/'.test-work/capcut-native-motion/.work'
        with self.assertRaises(FileNotFoundError):native.local_asset(base,'absent.png')
        with self.assertRaises(ValueError):native.local_asset(base,'probe.png','wrong-hash')

    def test_actual_manifest_rejects_shifted_scene_without_writing_draft(self):
        base=ROOT/'videos/phase3b-template-chart-hybrid'
        config=json.loads((base/'config/capcut.json').read_text(encoding='utf-8'))
        plan=json.loads((base/'config/chart-resolved.json').read_text(encoding='utf-8'))
        config['scenes'][0]['start']=.5
        with self.assertRaisesRegex(ValueError,'scene timing'):native.load_manifest(base,config,plan)

if __name__=='__main__':unittest.main(verbosity=2)
