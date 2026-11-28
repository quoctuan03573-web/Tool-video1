import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {ChartComposition, type ChartPlan, type ChartCompositionProps} from '../../../src/templates/creative/template-chart';
import {customVisuals} from './visuals';
import subtitleData from '../config/chart-subtitles.json';
import data from '../config/chart-resolved.json';
const plan = data as ChartPlan;
const scene = plan.scenes[0];
const framesFor = (seconds:number,fps:number) => Math.ceil(seconds*fps - 1e-7);
const Video:React.FC<ChartCompositionProps>=props=><ChartComposition {...props} customVisuals={customVisuals}/>;
registerRoot(() => <>
  <Composition id="ChartScene" component={Video} width={plan.width} height={plan.height} fps={plan.fps}
    durationInFrames={framesFor(scene.duration,plan.fps)} defaultProps={{plan, sceneId: scene.id, includeTheory: false}}
    calculateMetadata={({props}) => {
      const typedProps = props as ChartCompositionProps;
      const selected = typedProps.plan.scenes.find(item => item.id === typedProps.sceneId);
      if (!selected) throw Error('Unknown scene');
      return {durationInFrames: framesFor(selected.duration,typedProps.plan.fps)};
    }}/>
  <Composition id="ChartPreview" component={Video} width={720} height={1280} fps={plan.fps}
    durationInFrames={framesFor(plan.scenes[plan.scenes.length - 1].start + plan.scenes[plan.scenes.length - 1].duration,plan.fps)}
    defaultProps={{plan, includeTheory: true,subtitles:subtitleData as NonNullable<ChartCompositionProps['subtitles']>}}/>
</>);
