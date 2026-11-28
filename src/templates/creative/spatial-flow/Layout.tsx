import React from "react";
import {
  AbsoluteFill,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { getCameraState } from "./camera";
import { SPATIAL_FLOW_COLORS, SPATIAL_FLOW_FONT } from "./tokens";
import type { CameraKeyframe } from "./types";

export type SpatialFlowLayoutProps = {
  cameraKeyframes: CameraKeyframe[];
  children: React.ReactNode;
  worldWidth: number;
  worldHeight: number;
  background?: string;
  showHud?: boolean;
  stepCount?: number;
};

const StarField: React.FC<{ depth: number; color: string }> = ({
  depth,
  color,
}) => {
  const frame = useCurrentFrame();
  const drift = frame * depth;

  return (
    <AbsoluteFill
      style={{
        opacity: 0.42,
        backgroundImage: [
          `radial-gradient(circle, ${color} 0 2px, transparent 3px)`,
          `radial-gradient(circle, rgba(255,255,255,0.7) 0 1px, transparent 2px)`,
        ].join(","),
        backgroundPosition: `${drift}px ${drift * -0.32}px, ${-drift * 0.55}px ${drift * 0.22}px`,
        backgroundSize: "190px 190px, 310px 310px",
      }}
    />
  );
};

export const SpatialFlowLayout: React.FC<SpatialFlowLayoutProps> = ({
  background = SPATIAL_FLOW_COLORS.background,
  cameraKeyframes,
  children,
  worldHeight,
  worldWidth,
  showHud = false,
  stepCount = 5,
}) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const camera = getCameraState(frame, cameraKeyframes);
  const timelineProgress = interpolate(
    frame,
    [0, durationInFrames - 1],
    [0, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );

  return (
    <AbsoluteFill
      style={{
        background,
        color: SPATIAL_FLOW_COLORS.text,
        fontFamily: SPATIAL_FLOW_FONT,
        overflow: "hidden",
      }}
    >
      <AbsoluteFill
        style={{
          background:
            "radial-gradient(circle at 18% 12%, rgba(96,239,255,0.11), transparent 30%), radial-gradient(circle at 86% 80%, rgba(167,139,250,0.12), transparent 34%), linear-gradient(180deg, #080B18, #050711)",
        }}
      />
      <StarField depth={0.08} color="rgba(96,239,255,0.75)" />
      <StarField depth={0.19} color="rgba(167,139,250,0.58)" />

      <AbsoluteFill style={{ perspective: 1600 }}>
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            width: worldWidth,
            height: worldHeight,
            transformOrigin: "0 0",
            transform: [
              `translate3d(${width / 2}px, ${height / 2}px, 0)`,
              `rotate(${camera.rotation}deg)`,
              `scale(${camera.zoom})`,
              `translate3d(${-camera.x}px, ${-camera.y}px, 0)`,
            ].join(" "),
          }}
        >
          {children}
        </div>
      </AbsoluteFill>

      <AbsoluteFill
        style={{
          pointerEvents: "none",
          background:
            "linear-gradient(180deg, rgba(5,7,17,0.76), transparent 13%, transparent 80%, rgba(5,7,17,0.9))",
        }}
      />

      {showHud ? (
        <>
          <div
            style={{
              position: "absolute",
              left: 58,
              right: 58,
              top: 56,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: 18,
              fontWeight: 800,
              letterSpacing: "0.18em",
              color: SPATIAL_FLOW_COLORS.muted,
            }}
          >
            <span>SPATIAL FLOW</span>
            <span>{String(stepCount).padStart(2, "0")} ĐIỂM NỘI DUNG</span>
          </div>
          <div
            style={{
              position: "absolute",
              left: 58,
              right: 58,
              bottom: 78,
              height: 4,
              borderRadius: 99,
              background: "rgba(255,255,255,0.12)",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${timelineProgress * 100}%`,
                height: "100%",
                background: `linear-gradient(90deg, ${SPATIAL_FLOW_COLORS.cyan}, ${SPATIAL_FLOW_COLORS.violet})`,
              }}
            />
          </div>
        </>
      ) : null}
    </AbsoluteFill>
  );
};
