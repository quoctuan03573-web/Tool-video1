import {Easing, interpolate} from 'remotion';
import type {
  CameraKeyframe,
  CameraState,
  RouteSegment,
  SpatialPoint,
} from './types';

const CAMERA_EASING = Easing.bezier(0.65, 0, 0.18, 1);

export const getCameraState = (
  frame: number,
  keyframes: CameraKeyframe[],
): CameraState => {
  if (keyframes.length === 0) {
    return {x: 0, y: 0, zoom: 1, rotation: 0};
  }

  if (frame <= keyframes[0].frame) {
    const first = keyframes[0];
    return {
      x: first.x,
      y: first.y,
      zoom: first.zoom,
      rotation: first.rotation ?? 0,
    };
  }

  const last = keyframes[keyframes.length - 1];
  if (frame >= last.frame) {
    return {
      x: last.x,
      y: last.y,
      zoom: last.zoom,
      rotation: last.rotation ?? 0,
    };
  }

  const nextIndex = keyframes.findIndex((keyframe) => keyframe.frame >= frame);
  const previous = keyframes[nextIndex - 1];
  const next = keyframes[nextIndex];
  const progress = interpolate(
    frame,
    [previous.frame, next.frame],
    [0, 1],
    {
      easing: CAMERA_EASING,
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    },
  );

  return {
    x: previous.x + (next.x - previous.x) * progress,
    y: previous.y + (next.y - previous.y) * progress,
    zoom: previous.zoom + (next.zoom - previous.zoom) * progress,
    rotation:
      (previous.rotation ?? 0) +
      ((next.rotation ?? 0) - (previous.rotation ?? 0)) * progress,
  };
};

export const getRouteControlPoint = ({
  from,
  to,
  bend,
}: Pick<RouteSegment, 'from' | 'to' | 'bend'>): SpatialPoint => {
  const midpoint = {
    x: (from.x + to.x) / 2,
    y: (from.y + to.y) / 2,
  };
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.max(Math.sqrt(dx * dx + dy * dy), 1);

  return {
    x: midpoint.x + (-dy / length) * bend,
    y: midpoint.y + (dx / length) * bend,
  };
};

export const getQuadraticPoint = (
  from: SpatialPoint,
  control: SpatialPoint,
  to: SpatialPoint,
  progress: number,
): SpatialPoint => {
  const inverse = 1 - progress;
  return {
    x:
      inverse * inverse * from.x +
      2 * inverse * progress * control.x +
      progress * progress * to.x,
    y:
      inverse * inverse * from.y +
      2 * inverse * progress * control.y +
      progress * progress * to.y,
  };
};
