import React from 'react';
import {Composition,registerRoot} from 'remotion';
import {ChartComposition} from '../../../src/templates/creative/template-chart/Scene';
import plan from '../config/chart-resolved.json';
import subtitles from '../config/chart-subtitles.json';
const Root=()=> <><Composition id="ContinuousVideo" component={ChartComposition as any} durationInFrames={Math.round(plan.duration*plan.fps)} fps={plan.fps} width={plan.width} height={plan.height} defaultProps={{plan,subtitles,showSubtitles:true}}/>{plan.scenes.map(s=><Composition key={s.id} id={s.id} component={ChartComposition as any} durationInFrames={Math.round(s.duration*plan.fps)} fps={plan.fps} width={plan.width} height={plan.height} defaultProps={{plan,sceneId:s.id,subtitles:[],showSubtitles:false}}/>)}</>;registerRoot(Root);
