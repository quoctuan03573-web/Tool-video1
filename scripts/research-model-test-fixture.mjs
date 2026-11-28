import fs from 'node:fs';
import path from 'node:path';

const template = 'creative/research-model-intro-flow';

export function createResearchBehaviorFixture(root, workspace, method) {
  const base = path.join(workspace, 'research-' + method);
  const isSpss = method === 'spss';
  const write = (relative, content) => {
    const target = path.join(base, relative);
    fs.mkdirSync(path.dirname(target), {recursive: true});
    fs.writeFileSync(target, typeof content === 'string' ? content : JSON.stringify(content, null, 2) + '\n');
  };

  const model = {
    id: method + '-proposed',
    title: 'Mô hình đề xuất',
    state: 'proposed',
    dataProvenance: 'illustrative_fixture',
    nodes: [
      {id: 'predictor', code: 'CL', name: 'Chất lượng', type: 'independent', revealAt: .3},
      {id: 'outcome', code: 'YD', name: 'Ý định', type: 'dependent', revealAt: .9},
    ],
    edges: [{id: 'cl-yd', source: 'predictor', target: 'outcome', kind: 'direct', hypothesis: 'H1', revealAt: 1.5}],
  };
  const table = {
    id: method + '-estimates',
    title: isSpss ? 'Hệ số hồi quy' : 'Kiểm định mô hình đo lường',
    method,
    dataProvenance: 'illustrative_fixture',
    provenanceLabel: 'Dữ liệu minh họa',
    columns: [
      {id: 'measure', label: 'Chỉ số'},
      {id: 'estimate', label: 'Giá trị', align: 'right'},
    ],
    rows: (isSpss ? [['Beta', '0,32'], ['Sig.', '0,018']] :
      [['Outer Loading', '0,81'], ['HTMT', '0,68']]).map(([measure, estimate], i) => ({
      id: method + '-row-' + i, cells: {measure, estimate}, revealAt: .5 + i * .6,
    })),
  };
  const phases = [
    {kind: 'research-intro', title: 'Chất lượng và ý định'},
    {kind: 'variable-intro', title: 'Hai biến nghiên cứu', model},
    {kind: 'model-build', title: 'Đường liên hệ H1', model},
    {kind: 'model-to-data', title: 'Từ mô hình đến dữ liệu'},
    {kind: isSpss ? 'spss-analysis' : 'smartpls-analysis', title: table.title, statTable: table},
  ];
  const scenes = phases.map((phase, i) => ({
    ...phase,
    ...(phase.model && {model: {...phase.model, id: phase.model.id + '-' + i}}),
    id: method + '-scene-' + (i + 1),
    tag: isSpss ? 'SPSS · MINH HỌA' : 'SmartPLS · MINH HỌA',
    analysisMethod: method,
    start: 5 * i,
    duration: 5,
    visuals: [],
  }));
  const plan = {template, width:1080, height:1920, fps:30, orchestrationMode:'scene-based', scenes};
  const renderer = path.relative(path.join(base, 'src'), path.join(root, 'src/templates/creative/research-model-intro-flow/ResearchModelIntroFlowScene')).split(path.sep).join('/');
  write('config/pilot-plan.json', plan);
  write('template.txt', template + '\n');
  write('src/Root.tsx', `import React from 'react';
import {Composition,registerRoot} from 'remotion';
import {ResearchModelIntroFlowScene} from '${renderer}';
import type {ResearchSceneSpec} from '${renderer.replace('ResearchModelIntroFlowScene', 'modelSchema')}';
import fixture from '../config/pilot-plan.json';

const plan = {...fixture, scenes: fixture.scenes as ResearchSceneSpec[]};
function Scene({sceneId}: {sceneId: string}) {
  const idx = plan.scenes.findIndex(s => s.id === sceneId);
  return <ResearchModelIntroFlowScene scene={plan.scenes[idx]} sceneIndex={idx} totalScenes={plan.scenes.length}/>;
}
registerRoot(() => <>{plan.scenes.map(scene => <Composition
  key={scene.id} id={scene.id} fps={plan.fps} width={plan.width} height={plan.height}
  durationInFrames={Math.round(scene.duration * plan.fps)} component={Scene} defaultProps={{sceneId:scene.id}}/>)}</>);
`);
  const renders = scenes.map(scene => ({
    entry: 'src/Root.tsx', compositionId: scene.id, inputProps: {sceneId: scene.id},
  }));
  return {base, plan, renders, table};
}
