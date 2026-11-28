import {SemanticTitleText} from '../../../typography/SemanticTitleText';
import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {RMIF_PALETTE as P, RMIF_FONTS as F} from './theme';
import type {ResearchSceneSpec} from './modelSchema';
import {ResearchPaperBackdrop, AcademicTicker, AcademicAnnotation} from './EditorialChrome';
import {DynamicResearchModel} from './DynamicResearchModel';
import {ResearchIntroStage, ModelToDataTransitionStage, AnimatedStatAnalysisStage} from './AnalysisStages';
import {AcademicKaraokeSubtitle, type KaraokeSegmentSpec} from './AcademicKaraokeSubtitle';
import {ContinuousResearchWorkspace} from './ContinuousResearchWorkspace';
import type {PersistentWorkspaceSpec} from './continuousCanvas';

/**
 * Main scene renderer for creative/research-model-intro-flow.
 * Supports BOTH additive orchestration modes:
 * - continuous-canvas: delegates to ContinuousResearchWorkspace when `workspace` is supplied
 * - scene-based: preserves full backward-compatible discrete scene rendering
 */
export const ResearchModelIntroFlowScene: React.FC<{
  scene?: ResearchSceneSpec;
  sceneIndex?: number;
  totalScenes?: number;
  workspace?: PersistentWorkspaceSpec;
  clipStartSec?: number;
  karaokeSegment?: KaraokeSegmentSpec | null;
  globalTimeSec?: number;
}> = ({scene, sceneIndex = 0, totalScenes = 1, workspace, clipStartSec = 0, karaokeSegment = null, globalTimeSec}) => {
  if (workspace && workspace.continuousCanvas === true) {
    return (
      <ContinuousResearchWorkspace
        workspace={workspace}
        clipStartSec={clipStartSec}
        karaokeSegment={karaokeSegment}
      />
    );
  }
  if (!scene) return null;
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const time = frame / Math.max(1, fps);

  const headerOpacity = interpolate(frame, [0, 12], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const headerY = interpolate(frame, [0, 16], [14, 0], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  const renderStage = () => {
    switch (scene.kind) {
      case 'research-intro':
        return <ResearchIntroStage scene={scene} frame={frame} fps={fps} time={time} />;
      case 'variable-intro':
      case 'model-build':
      case 'hypothesis-explain':
      case 'hypothesis-result':
        return scene.model ? (
          <DynamicResearchModel model={scene.model} frame={frame} fps={fps} time={time} width={936} height={760} />
        ) : (
          <ResearchIntroStage scene={scene} frame={frame} fps={fps} time={time} />
        );
      case 'model-to-data':
        return (
          <ModelToDataTransitionStage
            scene={scene}
            time={time}
            method={scene.analysisMethod === 'smartpls' ? 'smartpls' : 'spss'}
          />
        );
      case 'spss-analysis':
      case 'smartpls-analysis':
        if (scene.model && !scene.statTable) {
          return <DynamicResearchModel model={scene.model} frame={frame} fps={fps} time={time} width={936} height={760} />;
        }
        return <AnimatedStatAnalysisStage table={scene.statTable} cards={scene.statCards} time={time} />;
      default:
        return <ResearchIntroStage scene={scene} frame={frame} fps={fps} time={time} />;
    }
  };

  return (
    <AbsoluteFill
      style={{
        backgroundColor: P.bg,
        fontFamily: F.body,
        color: P.ink,
        overflow: 'hidden',
      }}
    >
      <ResearchPaperBackdrop frame={frame} sceneIndex={sceneIndex} />

      {/* Top Masthead Band (y: 72..132) */}
      <div
        data-qa-id={`${scene.id}-masthead`}
        data-qa-role="label"
        style={{
          position: 'absolute',
          left: 72,
          top: 72,
          width: 936,
          height: 60,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          opacity: headerOpacity,
        }}
      >
        <div
          style={{
            padding: '8px 22px',
            borderRadius: 999,
            backgroundColor: P.tealSoft,
            border: `1.5px solid ${P.teal}`,
            color: P.teal,
            fontFamily: F.body,
            fontSize: 21,
            fontWeight: 800,
            letterSpacing: '0.03em',
            whiteSpace: 'nowrap',
          }}
        >
          {scene.tag}
        </div>
        <div style={{fontFamily: F.mono, fontSize: 22, fontWeight: 700, color: P.muted}}>
          {String(sceneIndex + 1).padStart(2, '0')} / {String(totalScenes).padStart(2, '0')}
        </div>
      </div>

      {/* Academic Serif Headline (y: 164..376) */}
      <div
        data-qa-id={`${scene.id}-headline`}
        data-qa-role="title"
        style={{
          position: 'absolute',
          left: 72,
          top: 164,
          width: 936,
          height: 210,
          opacity: headerOpacity,
          transform: `translateY(${headerY}px)`,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            fontFamily: F.heading,
            fontSize: 48,
            lineHeight: 1.18,
            fontWeight: 700,
            color: P.ink,
          }}
        >
          <SemanticTitleText text={scene.title} fontFamily={F.heading} fontSize={48} width={936}/>
        </div>
        {scene.subtitle && scene.kind !== 'research-intro' && (
          <div
            style={{
              marginTop: 12,
              fontFamily: F.body,
              fontSize: 23,
              lineHeight: 1.32,
              fontWeight: 500,
              color: P.muted,
            }}
          >
            {scene.subtitle}
          </div>
        )}
      </div>

      {/* Main Dynamic Model / Analysis Stage (y: 416..1176 — strictly above annotation, ticker & subtitle band) */}
      <div
        data-qa-id={`${scene.id}-stage`}
        data-qa-role="object"
        style={{
          position: 'absolute',
          left: 72,
          top: 416,
          width: 936,
          height: 760,
        }}
      >
        {renderStage()}
      </div>

      {/* Optional Narration-Synced Annotation Band (y: 1216..1292) */}
      <AcademicAnnotation annotations={scene.annotations} time={time} id={`${scene.id}-annotation`} />

      {/* Optional Academic Ticker (y: 1310..1368 — strictly above subtitle-safe band y: 1520..1780) */}
      {scene.ticker && <AcademicTicker ticker={scene.ticker} time={time} id={`${scene.id}-ticker`} />}

      {/* Optional Live Word-Synchronized Academic Karaoke Subtitle (y: 1548..1760; omitted when exporting clean clips for CapCut native text) */}
      {karaokeSegment && (
        <AcademicKaraokeSubtitle
          segment={karaokeSegment}
          timeSec={globalTimeSec ?? (scene.start + time)}
        />
      )}
    </AbsoluteFill>
  );
};

