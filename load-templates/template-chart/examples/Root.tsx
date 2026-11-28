import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {ChartComposition, type ChartPlan} from '../../../src/templates/creative/template-chart';
import data from '../config/chart-resolved.json';
const plan = data as ChartPlan;
const scene = plan.scenes[0];
registerRoot(() => <>
  <Composition id="ChartScene" component={ChartComposition} width={plan.width} height={plan.height} fps={plan.fps}
    durationInFrames={Math.ceil(scene.duration * plan.fps)} defaultProps={{plan, sceneId: scene.id, includeTheory: false}}
    calculateMetadata={({props}) => {
      const selected = props.plan.scenes.find(item => item.id === props.sceneId);
      if (!selected) throw Error('Unknown scene');
      return {durationInFrames: Math.ceil(selected.duration * plan.fps)};
    }}/>
  <Composition id="ChartPreview" component={ChartComposition} width={720} height={1280} fps={plan.fps}
    durationInFrames={Math.ceil((plan.scenes[plan.scenes.length - 1].start + plan.scenes[plan.scenes.length - 1].duration) * plan.fps)}
    defaultProps={{plan, includeTheory: true}}/>
</>);
