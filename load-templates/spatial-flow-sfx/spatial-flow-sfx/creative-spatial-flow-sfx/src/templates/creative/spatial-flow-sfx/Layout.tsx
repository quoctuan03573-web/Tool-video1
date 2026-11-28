import React from 'react';
import {Audio, Sequence} from 'remotion';
import {BackgroundMusic} from '../../../components/BackgroundMusic';
import {
  MAX_TRANSITION_SFX_VOLUME,
  TRANSITION_SFX,
  TRANSITION_SFX_DEFAULT_VOLUME,
  type TransitionSfxName,
} from '../free-style-sfx';
import {
  SpatialFlowLayout,
  type SpatialFlowLayoutProps,
} from '../spatial-flow';

export type TravelSfxCue = {
  name: TransitionSfxName;
  volume?: number;
  offsetFrames?: number;
  reason: string;
};

export type TransitSfxCue = TravelSfxCue & {
  atProgress?: number;
};

export type TravelSegmentWithSfx = {
  id: string;
  startFrame: number;
  endFrame: number;
  departureSfx: TravelSfxCue;
  transitSfx?: TransitSfxCue;
  arrivalSfx: TravelSfxCue;
};

export type ResolvedTravelSfxEvent = TravelSfxCue & {
  segmentId: string;
  phase: 'departure' | 'transit' | 'arrival';
  frame: number;
  volume: number;
};

const ARRIVAL_VOLUME_SCALE = 0.78;
const TRANSIT_VOLUME_SCALE = 0.85;
const DEFAULT_ARRIVAL_LEAD_FRAMES = 8;
const SFX_SEQUENCE_DURATION_FRAMES = 90;

const resolveVolume = (
  cue: TravelSfxCue,
  phase: ResolvedTravelSfxEvent['phase'],
): number => {
  const baseVolume =
    cue.volume ?? TRANSITION_SFX_DEFAULT_VOLUME[cue.name];
  const scaledVolume =
    phase === 'arrival'
      ? baseVolume * ARRIVAL_VOLUME_SCALE
      : phase === 'transit'
        ? baseVolume * TRANSIT_VOLUME_SCALE
        : baseVolume;

  return Math.min(scaledVolume, MAX_TRANSITION_SFX_VOLUME);
};

export const getTravelSfxEvents = (
  segments: TravelSegmentWithSfx[],
): ResolvedTravelSfxEvent[] =>
  segments.flatMap((segment) => {
    if (segment.endFrame <= segment.startFrame) {
      throw new Error(
        `Travel segment "${segment.id}" must end after it starts.`,
      );
    }

    const departureFrame = Math.max(
      0,
      segment.startFrame + (segment.departureSfx.offsetFrames ?? 0),
    );
    const arrivalFrame = Math.max(
      departureFrame,
      segment.endFrame +
        (segment.arrivalSfx.offsetFrames ?? -DEFAULT_ARRIVAL_LEAD_FRAMES),
    );
    const transitProgress = Math.min(
      0.8,
      Math.max(0.2, segment.transitSfx?.atProgress ?? 0.5),
    );
    const transitFrame = Math.round(
      segment.startFrame +
        (segment.endFrame - segment.startFrame) * transitProgress +
        (segment.transitSfx?.offsetFrames ?? 0),
    );

    return [
      {
        ...segment.departureSfx,
        segmentId: segment.id,
        phase: 'departure' as const,
        frame: departureFrame,
        volume: resolveVolume(segment.departureSfx, 'departure'),
      },
      ...(segment.transitSfx
        ? [
            {
              ...segment.transitSfx,
              segmentId: segment.id,
              phase: 'transit' as const,
              frame: Math.max(
                departureFrame,
                Math.min(arrivalFrame, transitFrame),
              ),
              volume: resolveVolume(segment.transitSfx, 'transit'),
            },
          ]
        : []),
      {
        ...segment.arrivalSfx,
        segmentId: segment.id,
        phase: 'arrival' as const,
        frame: arrivalFrame,
        volume: resolveVolume(segment.arrivalSfx, 'arrival'),
      },
    ];
  });

export type SpatialFlowSfxLayoutProps = SpatialFlowLayoutProps & {
  bgMusic?: string | null;
  travelSfx?: TravelSegmentWithSfx[];
};

export const SpatialFlowSfxLayout: React.FC<SpatialFlowSfxLayoutProps> = ({
  bgMusic = null,
  children,
  travelSfx = [],
  ...layoutProps
}) => {
  const events = getTravelSfxEvents(travelSfx);

  return (
    <>
      <BackgroundMusic src={bgMusic} />
      {events.map((event) => (
        <Sequence
          key={`${event.segmentId}-${event.phase}-${event.frame}`}
          from={event.frame}
          durationInFrames={SFX_SEQUENCE_DURATION_FRAMES}
        >
          <Audio src={TRANSITION_SFX[event.name]} volume={event.volume} />
        </Sequence>
      ))}
      <SpatialFlowLayout {...layoutProps}>{children}</SpatialFlowLayout>
    </>
  );
};
