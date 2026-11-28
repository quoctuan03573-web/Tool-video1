import importlib.util,json,tempfile,unittest,hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1];spec=importlib.util.spec_from_file_location('guard',ROOT/'scripts/capcut-cache-validation.py');g=importlib.util.module_from_spec(spec);spec.loader.exec_module(g)
class GuardTests(unittest.TestCase):
 def setUp(self):
  folder=ROOT/'.test-work/capcut-cache-validation/.work';folder.mkdir(parents=True,exist_ok=True);self.base=Path(tempfile.mkdtemp(dir=folder)).resolve();(self.base/'public').mkdir();self.stage=self.base/'.work/staged';self.stage.mkdir(parents=True)
 def draft(self):return {'id':'original-id','duration':1000000,'fps':30,'materials':{'videos':[],'texts':[]},'tracks':[]}
 def meta(self):return {'draft_id':'original-id','draft_name':self.base.name+' - CapCut','draft_fold_path':str(self.base.parent/'CapCut Drafts'/self.base.name),'tm_duration':1000000,'tm_draft_create':1}
 def publish(self):
  c=self.draft();m=self.meta();g.atomic(self.stage/'draft_content.json',c);g.atomic(self.stage/'draft_meta_info.json',m);g.publish(self.stage,self.base,c,m,False)
 def test_tool_published_update_preserves_id_and_history(self):
  self.publish();c=self.draft();c['id']='new-random-id';g.publish(self.stage,self.base,c,self.meta(),True);self.assertEqual(g.read(self.base/'draft_content.json')['id'],'original-id');self.assertTrue(list((self.base/'.work/capcut-history').glob('*/draft_content.json')))
 def test_capcut_index_metadata_normalization_is_preserved(self):
  self.publish();m=g.read(self.base/'draft_meta_info.json');m['draft_name']=self.base.name;m['app_extra']='keep';g.atomic(self.base/'draft_meta_info.json',m);g.publish(self.stage,self.base,self.draft(),self.meta(),True);self.assertEqual(g.read(self.base/'draft_meta_info.json')['app_extra'],'keep')
 def test_user_timeline_edits_and_custom_rename_are_protected(self):
  self.publish();p=self.base/'draft_content.json';c=g.read(p);c['user']='edited';g.atomic(p,c)
  with self.assertRaisesRegex(ValueError,'outside'):g.publish(self.stage,self.base,self.draft(),self.meta(),True)
 def test_rename_blocks_without_touching_draft(self):
  self.publish();m=g.read(self.base/'draft_meta_info.json');m['draft_name']='My custom edit';g.atomic(self.base/'draft_meta_info.json',m)
  with self.assertRaisesRegex(ValueError,'identity'):g.publish(self.stage,self.base,self.draft(),self.meta(),True)
 def test_outside_media_and_bad_keyframes_fail_final_validation(self):
  c=self.draft();c['materials']['videos']=[{'id':'m','path':str(ROOT/'package.json')}]
  with self.assertRaisesRegex(ValueError,'durable'):g.validate_draft(self.base,c,{'scenes':[]},1000000)
 def test_dangling_material_and_boundary_fail(self):
  c=self.draft();c['tracks']=[{'segments':[{'material_id':'missing','target_timerange':{'start':0,'duration':1000000}}]}]
  with self.assertRaisesRegex(ValueError,'Dangling'):g.validate_draft(self.base,c,{'scenes':[]},1000000)
if __name__=='__main__':unittest.main()
