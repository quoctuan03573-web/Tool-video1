import React from 'react';
import {Img, staticFile} from 'remotion';
import {getCameraState} from '../templates/creative/spatial-flow/camera';

type Size = {width: number; height: number};
type Rect = Size & {x: number; y: number};

export type WebCaptureCameraProps = {
  src: string;
  source: Size;
  viewport: Size;
  target: Rect;
  frame: number;
  startFrame: number;
  endFrame: number;
  padding?: number;
  maxZoom?: number;
  children?: React.ReactNode;
};

export const WebCaptureCamera: React.FC<WebCaptureCameraProps> = ({
  src, source, viewport, target, frame, startFrame, endFrame, padding = 32, maxZoom = 4, children,
}) => {
  const values = [source.width, source.height, viewport.width, viewport.height, target.x, target.y,
    target.width, target.height, frame, startFrame, endFrame, padding, maxZoom];
  if (!values.every(Number.isFinite) || source.width <= 0 || source.height <= 0 ||
      padding < 0 || viewport.width <= 2 * padding || viewport.height <= 2 * padding ||
      target.width <= 0 || target.height <= 0 || target.x < 0 || target.y < 0 ||
      target.x + target.width > source.width || target.y + target.height > source.height ||
      maxZoom < 1 || endFrame <= startFrame) throw Error('Invalid web capture camera bounds or cue');

  const inner = {width: viewport.width - 2 * padding, height: viewport.height - 2 * padding};
  const fit = (region: Size) => Math.min(inner.width / region.width, inner.height / region.height);
  const overview = fit(source);
  const focus = Math.min(fit(target), overview * maxZoom);
  const center = (cx: number, cy: number, zoom: number, at: number) => ({
    frame: at, zoom, x: viewport.width / 2 - cx * zoom, y: viewport.height / 2 - cy * zoom,
  });
  // Interpolate scale and screen-space translation together. Each projected target edge stays
  // between its two endpoint positions, so the entire target fits throughout the move.
  const camera = getCameraState(frame, [
    center(source.width / 2, source.height / 2, overview, startFrame),
    center(target.x + target.width / 2, target.y + target.height / 2, focus, endFrame),
  ]);

  return <div data-qa-id="web-capture-camera" data-qa-role="visual"
    data-camera={JSON.stringify(camera)} style={{position: 'relative', ...viewport, overflow: 'hidden'}}>
    <div style={{position: 'absolute', left: 0, top: 0, ...source, transformOrigin: '0 0',
      transform: `translate(${camera.x}px, ${camera.y}px) scale(${camera.zoom})`}}>
      <Img src={staticFile(src)} alt="" style={{display: 'block', width: source.width, height: source.height}}/>
      {children}
    </div>
  </div>;
};
