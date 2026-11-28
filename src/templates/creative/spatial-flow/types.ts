import type React from 'react';

export type SpatialPoint = {
  x: number;
  y: number;
};

export type CameraKeyframe = SpatialPoint & {
  frame: number;
  zoom: number;
  rotation?: number;
};

export type CameraState = SpatialPoint & {
  zoom: number;
  rotation: number;
};

export type SpatialNodeDefinition = SpatialPoint & {
  id: string;
  step: number;
  accent: string;
  arrivalFrame: number;
  departureFrame: number;
  children: React.ReactNode;
};

export type RouteSegment = {
  id: string;
  from: SpatialPoint;
  to: SpatialPoint;
  bend: number;
  startFrame: number;
  endFrame: number;
  accent: string;
  cueLabel?: string;
};
