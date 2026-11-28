import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {test} from 'node:test';
import {loadWorkbenchProject, saveWorkbenchProject, workbenchRenderProps} from './workbench-state.mjs';

test('Workbench only applies versioned spotlight edits for the matching source', () => {
  const scratch = path.resolve('.test-work');
  fs.mkdirSync(scratch, {recursive: true});
  const base = fs.mkdtempSync(path.join(scratch, 'workbench-state-'));
  const publicDir = path.join(base,'public');
  const ws = {base, publicDir};
  const video = {workbench:{version:1,adapter:'web-demo-spotlight'}};
  const spec = {title:'Ví dụ',webDemo:{fps:30, renderer:'src/templates/creative/synthetic/ResultsWebDemo.tsx',
    camera:{src:'captures/results/image.png',endFrame:25},highlight:{effect:'sweeping-spotlight',startFrame:56}}};
  const captions = [{start:0,end:1,lines:['Ví dụ']}];
  const timeline = {duration:5.2,captions};
  fs.mkdirSync(publicDir);
  const specFile = path.join(base,'spec.json');
  fs.writeFileSync(specFile,JSON.stringify(spec));
  fs.writeFileSync(path.join(publicDir,'timeline.json'),JSON.stringify(timeline));

  assert.equal(loadWorkbenchProject(ws,{}),null);
  const project = loadWorkbenchProject(ws,video);
  assert.deepEqual(workbenchRenderProps(project),{spec:spec.webDemo,captions,title:'Ví dụ'});
  const edit = {baseHash:project.baseHash,revision:0,spotlight:{startFrame:74,dim:0.58}};
  assert.throws(() => saveWorkbenchProject(ws,video,{...edit,spotlight:{...edit.spotlight,duration:4}}),/Spotlight cue/);
  assert.throws(() => saveWorkbenchProject(ws,video,{...edit,spotlight:{startFrame:130,dim:0.58}}),/Spotlight cue/);
  assert.equal(saveWorkbenchProject(ws,video,edit).revision,1);
  assert.throws(() => saveWorkbenchProject(ws,video,edit),{code:'WORKBENCH_CONFLICT'});
  assert.throws(() => loadWorkbenchProject(ws,{}),/supported video adapter/);
  const props = workbenchRenderProps(loadWorkbenchProject(ws,video));
  assert.deepEqual(props.spec.highlight,{...spec.webDemo.highlight,...edit.spotlight});
  assert.deepEqual(props.spec.camera,spec.webDemo.camera);
  assert.deepEqual(props.captions,captions);
  assert.equal(fs.readFileSync(specFile,'utf8'),JSON.stringify(spec));
  fs.writeFileSync(specFile,JSON.stringify({...spec,title:'Nguồn mới'}));
  assert.throws(() => loadWorkbenchProject(ws,video),/do not match/);
});
