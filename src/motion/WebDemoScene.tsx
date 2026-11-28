import React from 'react';
import {WebCaptureCamera, type WebCaptureCameraProps} from './WebCaptureCamera';
import {RoundedOutlineTrace, SweepingSpotlight} from './shotcraft/VisualAnnotations';

export type WebDemoSpec = {
  camera: Pick<WebCaptureCameraProps, 'src' | 'source' | 'target' | 'startFrame' | 'endFrame'>;
  highlight: {
    effect: string;
    region: WebCaptureCameraProps['target'];
    startFrame: number;
    dim?: number;
  };
};

export const WebDemoScene: React.FC<{
  spec: WebDemoSpec;
  frame: number;
  viewport: WebCaptureCameraProps['viewport'];
  accent: string;
  background: string;
}> = ({spec, frame, viewport, accent, background}) => {
  const {x, y, width, height} = spec.highlight.region;
  const {startFrame, effect} = spec.highlight;
  const edge = {x: x + width * 0.32, y: y + height / 2, radiusX: width * 1.05, radiusY: height * 1.15};
  return <div style={{background, borderRadius: 24, overflow: 'hidden'}}>
    <WebCaptureCamera {...spec.camera} frame={frame} viewport={viewport} maxZoom={3.5}>
      <div aria-hidden="true" data-qa-id="web-demo-focus-projection" data-qa-role="visual"
        style={{position: 'absolute', left: spec.camera.target.x, top: spec.camera.target.y,
          width: spec.camera.target.width, height: spec.camera.target.height, pointerEvents: 'none'}}/>
      {effect === 'rounded-outline-trace' && <div style={{position: 'absolute', left: x, top: y, width, height}}>
        <RoundedOutlineTrace frame={frame} startFrame={startFrame} drawFrames={12}
          width={width} height={height} radius={8} strokeWidth={2.5} color={accent}/>
      </div>}
      {effect === 'sweeping-spotlight' && <SweepingSpotlight frame={frame} startFrame={startFrame}
        sweepFrames={12} holdFrames={8} releaseFrames={10} from={edge} to={{...edge, x: x + width * 0.64}} dim={spec.highlight.dim ?? 0.36}/>}
    </WebCaptureCamera>
  </div>;
};
