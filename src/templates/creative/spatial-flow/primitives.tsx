import React from 'react';
import {
  Easing,
  interpolate,
  useCurrentFrame,
} from 'remotion';
import {
  getQuadraticPoint,
  getRouteControlPoint,
} from './camera';
import {SPATIAL_FLOW_COLORS} from './tokens';
import type {
  RouteSegment,
  SpatialNodeDefinition,
} from './types';

export const SpatialNode: React.FC<SpatialNodeDefinition> = ({
  accent,
  arrivalFrame,
  children,
  departureFrame,
  step,
  x,
  y,
}) => {
  const frame = useCurrentFrame();
  const arrive = interpolate(
    frame,
    [arrivalFrame - 18, arrivalFrame + 10],
    [0, 1],
    {
      easing: Easing.bezier(0.16, 1, 0.3, 1),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    },
  );
  const leave = interpolate(
    frame,
    [departureFrame - 8, departureFrame + 24],
    [0, 1],
    {
      easing: Easing.in(Easing.cubic),
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    },
  );
  const emphasis = arrive * (1 - leave * 0.35);

  return (
    <div
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: 820,
        minHeight: 720,
        transform: `translate(-50%, -50%) scale(${0.94 + emphasis * 0.06})`,
        opacity: 0.42 + emphasis * 0.58,
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: -56,
          top: -56,
          width: 112,
          height: 112,
          borderRadius: '50%',
          display: 'grid',
          placeItems: 'center',
          fontSize: 34,
          fontWeight: 900,
          color: '#070A14',
          background: accent,
          boxShadow: `0 0 ${32 + emphasis * 52}px ${accent}80`,
        }}
      >
        {String(step).padStart(2, '0')}
      </div>
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: 650,
          height: 520,
          borderRadius: '50%',
          transform: 'translate(-50%, -50%)',
          background: `radial-gradient(ellipse, ${accent}15, transparent 68%)`,
          opacity: 0.35 + emphasis * 0.5,
          filter: 'blur(16px)',
          pointerEvents: 'none',
        }}
      />
      <div style={{position: 'relative'}}>{children}</div>
    </div>
  );
};

const RouteCue: React.FC<{segment: RouteSegment; progress: number}> = ({
  progress,
  segment,
}) => {
  const control = getRouteControlPoint(segment);
  const point = getQuadraticPoint(
    segment.from,
    control,
    segment.to,
    progress,
  );
  const next = getQuadraticPoint(
    segment.from,
    control,
    segment.to,
    Math.min(1, progress + 0.015),
  );
  const angle =
    (Math.atan2(next.y - point.y, next.x - point.x) * 180) / Math.PI;

  return (
    <>
      <div
        style={{
          position: 'absolute',
          left: point.x,
          top: point.y,
          width: 32,
          height: 32,
          borderRadius: '50%',
          transform: 'translate(-50%, -50%)',
          background: segment.accent,
          boxShadow: `0 0 42px 12px ${segment.accent}88`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: point.x,
          top: point.y,
          width: 82,
          height: 3,
          transformOrigin: '0 50%',
          transform: `rotate(${angle}deg) translateX(-72px)`,
          background: `linear-gradient(90deg, transparent, ${segment.accent})`,
        }}
      />
    </>
  );
};

export const RouteGuide: React.FC<{
  segments: RouteSegment[];
  worldWidth: number;
  worldHeight: number;
}> = ({segments, worldHeight, worldWidth}) => {
  const frame = useCurrentFrame();

  return (
    <>
      <svg
        width={worldWidth}
        height={worldHeight}
        viewBox={`0 0 ${worldWidth} ${worldHeight}`}
        style={{position: 'absolute', inset: 0, overflow: 'visible'}}
      >
        <defs>
          <filter id="spatial-flow-glow">
            <feGaussianBlur stdDeviation="10" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        {segments.map((segment) => {
          const control = getRouteControlPoint(segment);
          const progress = interpolate(
            frame,
            [segment.startFrame - 20, segment.endFrame],
            [0, 1],
            {
              easing: Easing.inOut(Easing.cubic),
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            },
          );
          const d = `M ${segment.from.x} ${segment.from.y} Q ${control.x} ${control.y} ${segment.to.x} ${segment.to.y}`;

          return (
            <g key={segment.id}>
              <path
                d={d}
                fill="none"
                stroke="rgba(255,255,255,0.08)"
                strokeWidth={10}
                strokeLinecap="round"
                strokeDasharray="18 30"
              />
              <path
                d={d}
                fill="none"
                pathLength={1}
                stroke={segment.accent}
                strokeWidth={5}
                strokeLinecap="round"
                strokeDasharray={1}
                strokeDashoffset={1 - progress}
                opacity={0.72}
                filter="url(#spatial-flow-glow)"
              />
            </g>
          );
        })}
      </svg>
      {segments.map((segment) => {
        const progress = interpolate(
          frame,
          [segment.startFrame, segment.endFrame],
          [0, 1],
          {
            easing: Easing.bezier(0.5, 0, 0.2, 1),
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          },
        );
        const active =
          frame >= segment.startFrame - 8 && frame <= segment.endFrame + 4;

        return active ? (
          <RouteCue
            key={`${segment.id}-cue`}
            segment={segment}
            progress={progress}
          />
        ) : null;
      })}
    </>
  );
};

export const WayfindingObjects: React.FC<{
  segment: RouteSegment;
  count?: number;
}> = ({count = 7, segment}) => {
  const frame = useCurrentFrame();
  const control = getRouteControlPoint(segment);

  return (
    <>
      {Array.from({length: count}).map((_, index) => {
        const progress = (index + 1) / (count + 1);
        const point = getQuadraticPoint(
          segment.from,
          control,
          segment.to,
          progress,
        );
        const proximity = interpolate(
          frame,
          [
            segment.startFrame + progress * (segment.endFrame - segment.startFrame) - 24,
            segment.startFrame + progress * (segment.endFrame - segment.startFrame) + 8,
          ],
          [0.18, 1],
          {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          },
        );
        const size = 12 + (index % 3) * 7;

        return (
          <div
            key={`${segment.id}-waypoint-${index}`}
            style={{
              position: 'absolute',
              left: point.x,
              top: point.y,
              width: size,
              height: size,
              borderRadius: index % 2 === 0 ? '50%' : 4,
              transform: `translate(-50%, -50%) rotate(${index * 31}deg) scale(${proximity})`,
              border: `2px solid ${segment.accent}`,
              background:
                index % 3 === 0 ? segment.accent : SPATIAL_FLOW_COLORS.background,
              boxShadow: `0 0 22px ${segment.accent}66`,
              opacity: 0.34 + proximity * 0.5,
            }}
          />
        );
      })}
    </>
  );
};
