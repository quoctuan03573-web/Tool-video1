import {SyntheticContinuousCanvas} from './ContinuousCanvas';
import {focusCameraAt} from '../../../motion/behaviors.mjs';
import React, {useEffect, useState, useMemo} from 'react';
import {
  Audio,
  Img,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  delayRender,
  continueRender,
  cancelRender,
} from 'remotion';
import type {ChartPlan, ChartScene, Visual, SyntheticTransition} from './types';
import {SYNTHETIC_STYLE as S} from './design';
import {sceneLayout} from './sceneLayout';
import {TextBlock, wrapText} from './typography';
import {LayoutValidation} from './validation';
import {progress, stateAt} from './motion';
import {SyntheticPaperBackdrop} from './paper';
import {SyntheticSubtitles} from './SyntheticSubtitles';
import type {SubtitleGroup} from './subtitles.mjs';
import {sampleTrack} from './freeLayout';
import {FreeComposition} from './FreeComposition';
import {InteractiveRig} from './InteractiveRig';
import {assertVisualStory} from './director.mjs';
import type {Fact, CustomVisuals, FreeVisualProps, GeneratedAssetMap} from './storyTypes';
import {Bars, Lines, Donut, NumberVisual} from './Charts';
import {PathModel, Grouping, DataTable, Illustration} from './Diagrams';
import {
  SceneTransitionStage,
  resolveSceneTransition,
  computeTransitionParallax,
} from './TransitionEngine';

type Props = {visual: Visual; time: number; width: number; height: number};
const Artwork: React.FC<Props> = ({visual, time, width, height}) => {
  if (!visual.src) throw Error('Artwork needs a local image.');
  const reveal = progress(time, visual.at, visual.duration ?? 0.6);
  return (
    <div style={{width, height, clipPath: 'inset(0 ' + 100 * (1 - reveal) + '% 0 0)'}}>
      <Img src={staticFile(visual.src)} alt={visual.alt ?? ''} style={{width: '100%', height: '100%', objectFit: 'contain'}} />
    </div>
  );
};

const components = {
  artwork: Artwork,
  bars: Bars,
  line: Lines,
  donut: Donut,
  number: NumberVisual,
  model: PathModel,
  process: PathModel,
  grouping: Grouping,
  table: DataTable,
  illustration: Illustration,
  'scene-story': InteractiveRig,
  interaction: InteractiveRig,
  simulation: InteractiveRig,
};

export function visualBounds(scene: ChartScene, index: number) {
  return sceneLayout(scene).visuals[index];
}

export const ChartSceneView: React.FC<{
  scene: ChartScene;
  previousScene?: ChartScene;
  time: number;
  includeTheory?: boolean;
  validationMode?: 'strict' | 'report';
  facts?: Fact[];
  customVisuals?: CustomVisuals;
  generatedAssets?: GeneratedAssetMap;
  storyVersion?: number;
  skipValidation?: boolean;
  activeTransition?: SyntheticTransition;
}> = ({
  scene,
  previousScene,
  time,
  includeTheory = true,
  validationMode = 'strict',
  facts = [],
  customVisuals = {},
  generatedAssets = {},
  storyVersion = 1,
  skipValidation = false,
  activeTransition,
}) => {
  const layout = sceneLayout(scene);
  const showTitle = Boolean(scene.title?.trim() && scene.showTitle !== false && scene.titleStyle !== 'none');
  const titleReveal =
    scene.titleStyle === 'handwritten' ? progress(time, scene.titleAt ?? 0, 0.75) : 1;

  return (
    <div style={{position: 'absolute', inset: 0, fontFamily: S.font, color: S.ink}}>
      {!skipValidation && (
        <LayoutValidation
          scene={scene}
          time={time}
          layout={layout}
          mode={validationMode}
          storyVersion={storyVersion}
          facts={facts}
          activeTransition={activeTransition}
        />
      )}
      {showTitle && time >= (scene.titleAt ?? 0) && (
        <div
          data-zone="header"
          style={{
            position: 'absolute',
            left: layout.title.x,
            top: layout.title.y,
            width: layout.title.width,
            height: layout.title.height,
            textAlign: previousScene ? undefined : 'center',
          }}
        >
          <TextBlock
            text={scene.title!}
            width={layout.title.width}
            role="title"
            revealProgress={titleReveal}
            handwritten={scene.titleStyle === 'handwritten'}
          />
        </div>
      )}
      {scene.visuals.map((visual, index) => {
        if (time < visual.at || (visual.end !== undefined && time >= visual.end)) return null;
        let bounds = visualBounds(scene, index);
        let content = visual;
        let crossCarryProgress = 1;
        if (visual.carryFrom) {
          const sameSceneIndex = scene.visuals.slice(0, index).findIndex(prior => prior.id === visual.carryFrom);
          const prevSceneIndex =
            sameSceneIndex < 0 && previousScene
              ? previousScene.visuals.findIndex(prior => prior.id === visual.carryFrom)
              : -1;
          const prior =
            sameSceneIndex >= 0
              ? scene.visuals[sameSceneIndex]
              : prevSceneIndex >= 0 && previousScene
                ? previousScene.visuals[prevSceneIndex]
                : undefined;
          if (!prior) throw Error('Carry needs a valid previous visual.');
          const origin =
            sameSceneIndex >= 0 ? visualBounds(scene, sameSceneIndex) : visualBounds(previousScene!, prevSceneIndex);
          const startAt = sameSceneIndex >= 0 ? visual.at : 0;
          const linear = progress(time, startAt, visual.carryDuration ?? 0.55);
          const p = linear * linear * (3 - 2 * linear);
          const priorClock = sameSceneIndex >= 0 ? visual.at - 0.001 : previousScene!.duration - 0.001;
          if (prior.type === visual.type) {
            bounds = {
              x: origin.x + (bounds.x - origin.x) * p,
              y: origin.y + (bounds.y - origin.y) * p,
              width: origin.width + (bounds.width - origin.width) * p,
              height: origin.height + (bounds.height - origin.height) * p,
            };
            if (bounds.y < layout.content.y || bounds.y + bounds.height > layout.content.y + layout.content.height) {
              bounds = {
                ...bounds,
                height: Math.min(bounds.height, layout.content.height),
                width: Math.min(bounds.width, layout.content.width),
              };
              bounds.y = Math.max(
                layout.content.y,
                Math.min(bounds.y, layout.content.y + layout.content.height - bounds.height),
              );
              bounds.x = Math.max(
                layout.content.x,
                Math.min(bounds.x, layout.content.x + layout.content.width - bounds.width),
              );
            }
          } else {
            crossCarryProgress = p;
          }
          const priorValues = new Map<string, number>();
          for (const oldItem of prior.items ?? []) {
            const st = stateAt(oldItem, priorClock);
            if (st.visible) {
              priorValues.set(oldItem.id, st.value);
              if (oldItem.factRef) priorValues.set('fact:' + oldItem.factRef, st.value);
            }
          }
          for (const oldRow of prior.rows ?? []) {
            for (const oldCell of oldRow.cells ?? []) {
              if (oldCell.value !== undefined && priorClock >= Math.max(oldRow.at, oldCell.at)) {
                const st = stateAt(
                  {at: oldCell.at, duration: oldCell.duration ?? 0.35, value: oldCell.value, keyframes: oldCell.keyframes},
                  priorClock,
                );
                if (oldCell.factRef) priorValues.set('fact:' + oldCell.factRef, st.value);
              }
            }
          }
          content = {
            ...visual,
            items: (visual.items ?? []).map(item => {
              const inherited =
                priorValues.get(item.id) ?? (item.factRef ? priorValues.get('fact:' + item.factRef) : undefined);
              if (inherited === undefined) return item;
              return {...item, fromValue: inherited};
            }),
          };
        }
        const Component: React.ComponentType<FreeVisualProps> =
          visual.type === 'composition'
            ? FreeComposition
            : visual.type === 'custom'
              ? customVisuals[visual.renderer ?? '']
              : (components as Record<string, React.ComponentType<FreeVisualProps>>)[visual.type];
        if (!Component)
          throw Error(
            'VISUAL_RENDERER_MISSING ' +
              (visual.renderer ?? visual.type) +
              '. Implement and export it from this video src/visuals/index.tsx.',
          );
        const camera = (property: 'x' | 'y' | 'scale', initial: number) =>
          sampleTrack(
            initial,
            (visual.camera ?? []).map(cue => ({
              property,
              at: cue.at,
              duration: cue.duration,
              to: cue[property] ?? initial,
              ease: 'smooth',
            })),
            time,
            facts,
          );
        const behaviorCamera=focusCameraAt(visual.focusCamera,time);
        const behaviorTransform=visual.focusCamera?.length?`translate(${behaviorCamera.x*bounds.width}px,${behaviorCamera.y*bounds.height}px) scale(${behaviorCamera.zoom})`:'';
        const baseTransform = visual.camera?.length
          ? `translate(${camera('x', 0)}px,${camera('y', 0)}px) scale(${camera('scale', 1)})`
          : '';
        const morphTransform =
          crossCarryProgress < 1
            ? ` translate(0px,${(1 - crossCarryProgress) * 24}px) scale(${0.92 + 0.08 * crossCarryProgress})`
            : '';
        const transform = (baseTransform + ' ' + behaviorTransform + morphTransform).trim() || undefined;
        return (
          <div
            key={visual.id}
            data-zone="visual"
            data-visual={visual.id}
            data-custom-visual={visual.type === 'custom' ? visual.renderer : undefined}
            style={{
              position: 'absolute',
              left: bounds.x,
              top: bounds.y,
              width: bounds.width,
              height: bounds.height,
              opacity: crossCarryProgress, overflow:visual.focusCamera?.length?'hidden':undefined,
            }}
          >
            {visual.title && <TextBlock text={visual.title} width={bounds.width} role="section" />}
            <div style={{paddingTop: visual.title ? 24 : 0, transform}}>
              <Component
                scene={scene}
                facts={facts}
                generatedAssets={generatedAssets}
                previous={
                  visual.carryFrom && previousScene
                    ? {
                        visual: previousScene.visuals.find(v => v.id === visual.carryFrom)!,
                        time: previousScene.duration - 0.001,
                        ...visualBounds(
                          previousScene,
                          previousScene.visuals.findIndex(v => v.id === visual.carryFrom),
                        ),
                      }
                    : undefined
                }
                visual={content}
                time={time}
                width={bounds.width}
                height={bounds.height - (visual.title ? wrapText(visual.title, bounds.width, 'section').height + 24 : 0)}
              />
            </div>
          </div>
        );
      })}
      {includeTheory &&
        (scene.theory ?? [])
          .filter(block => time >= block.at && time < block.end)
          .map(block => (
            <div
              key={block.id}
              data-zone="theory"
              data-theory={block.id}
              style={{
                position: 'absolute',
                left: layout.theory.x,
                top: layout.theory.y,
                width: layout.theory.width,
                padding: 24,
                boxSizing: 'border-box',
                borderLeft: '4px solid ' + S.accent,
              }}
            >
              <TextBlock text={block.text} width={888} role="theory" id={block.id} />
            </div>
          ))}
    </div>
  );
};

export interface ChartCompositionProps {
  plan: ChartPlan;
  sceneId?: string;
  includeTheory?: boolean;
  validationMode?: 'strict' | 'report';
  customVisuals?: CustomVisuals;
  generatedAssets?: GeneratedAssetMap;
  subtitles?: SubtitleGroup[];
  showSubtitles?: boolean;
  audioSrc?: string | null;
}

const SceneBasedComposition: React.FC<ChartCompositionProps> = ({
  plan,
  sceneId,
  includeTheory = true,
  validationMode = 'strict',
  customVisuals = {},
  generatedAssets = {},
  subtitles = [],
  showSubtitles = !sceneId,
  audioSrc = null,
}) => {
  useMemo(() => assertVisualStory(plan), [plan]);
  const [ready, setReady] = useState(false);
  const [fontHandle] = useState(() => delayRender('Waiting for measured Synthetic fonts'));
  useEffect(() => {
    let alive = true;
    document.fonts.ready
      .then(() => {
        if (alive) {
          setReady(true);
          continueRender(fontHandle);
        }
      })
      .catch(cancelRender);
    return () => {
      alive = false;
      continueRender(fontHandle);
    };
  }, [fontHandle]);
  const {fps, width, height} = useVideoConfig();
  const seconds = useCurrentFrame() / fps;
  const chosen = sceneId
    ? plan.scenes.find(scene => scene.id === sceneId)
    : plan.scenes.find(scene => seconds >= scene.start && seconds < scene.start + scene.duration);
  if (!ready || !chosen) {
    return <SyntheticPaperBackdrop />;
  }
  const sceneIndex = plan.scenes.indexOf(chosen);
  const previousScene = plan.scenes[sceneIndex - 1];
  const time = sceneId ? seconds : seconds - chosen.start;
  const transition = resolveSceneTransition(previousScene, chosen, sceneIndex);
  const parallax = computeTransitionParallax(transition, time);
  const scale = Math.min(width / 1080, height / 1920);

  return (
    <div style={{position: 'absolute', inset: 0, backgroundColor: S.paper, overflow: 'hidden'}}>
      <div
        data-chart-canvas
        style={{
          position: 'absolute',
          width: 1080,
          height: 1920,
          left: (width - 1080 * scale) / 2,
          top: (height - 1920 * scale) / 2,
          transformOrigin: 'top left',
          transform: 'scale(' + scale + ')',
        }}
      >
        <SyntheticPaperBackdrop parallaxX={parallax.x} parallaxY={parallax.y}>
          <SceneTransitionStage
            transition={transition}
            time={time}
            outgoingScene={previousScene}
            incomingScene={chosen}
            facts={plan.facts ?? []}
            generatedAssets={generatedAssets}
            outgoing={
              previousScene ? (
                <ChartSceneView
                  scene={previousScene}
                  time={previousScene.duration - 0.001}
                  includeTheory={false}
                  facts={plan.facts ?? []}
                  customVisuals={customVisuals}
                  generatedAssets={generatedAssets}
                  storyVersion={plan.schemaVersion ?? 1}
                  skipValidation
                />
              ) : undefined
            }
            incoming={
              <ChartSceneView
                scene={chosen}
                previousScene={previousScene}
                time={time}
                includeTheory={includeTheory}
                validationMode={validationMode}
                facts={plan.facts ?? []}
                customVisuals={customVisuals}
                generatedAssets={generatedAssets}
                storyVersion={plan.schemaVersion ?? 1}
                activeTransition={transition}
              />
            }
          />
          {showSubtitles && (
            <SyntheticSubtitles
              groups={subtitles}
              time={seconds + (sceneId ? chosen.start : 0)}
              mode={plan.subtitles?.mode}
            />
          )}
          {!sceneId && audioSrc && <Audio src={staticFile(audioSrc)} />}
        </SyntheticPaperBackdrop>
      </div>
    </div>
  );
};




export const ChartComposition:React.FC<ChartCompositionProps>=(props)=>props.plan.orchestrationMode==='continuous-canvas'?<SyntheticContinuousCanvas {...props}/>:<SceneBasedComposition {...props}/>;

export const SyntheticComposition=ChartComposition;
