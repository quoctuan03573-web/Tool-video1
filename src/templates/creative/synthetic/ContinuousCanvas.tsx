import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import { ContinuousCaptions } from '../../../motion/ContinuousCaptions';
import { PersistentCanvas } from '../../../motion/PersistentCanvas';
import { SyntheticPaperBackdrop } from './paper';
  import { SYNTHETIC_STYLE as S, SYNTHETIC_PAPER_COLORS as C } from './design';
  import { FreeComposition } from './FreeComposition';
  import { InteractiveRig } from './InteractiveRig';
  import { Bars, Lines, Donut, NumberVisual } from './Charts';
  import { PathModel, Grouping, DataTable, Illustration } from './Diagrams';
  import { interpolateSvgPath, resolveSilhouettePath } from './morphGeometry';
  import { ease } from './dataMotion';

  /**
   * Truthful runtime capability list of renderers integrated into Synthetic Continuous Canvas.
   */
  export const SYNTHETIC_CONTINUOUS_RENDERERS = [
    'observation-cluster',
    'inspection-lens',
    'quality-path',
    'free-composition',
    'interactive-rig',
    'morph-shape',
    'bars',
    'line',
    'donut',
    'number',
    'model',
    'grouping',
    'table',
    'illustration',
  ] as const;

  /**
   * Reusable object/region-level Content Transition wrapper (no full-screen page wipes).
   * Supports overlapping enter/exit handoffs (`local-mask`, `scale-handoff`, `slide-reflow`).
   */
  export const ContentTransitionLayer: React.FC<{
    time: number;
    enterStart: number;
    enterDur?: number;
    exitStart?: number;
    exitDur?: number;
    mode?: 'local-mask' | 'scale-handoff' | 'slide-reflow';
    slideX?: number;
    slideY?: number;
    children: React.ReactNode;
  }> = ({
    time,
    enterStart,
    enterDur = 0.65,
    exitStart = Infinity,
    exitDur = 0.55,
    mode = 'scale-handoff',
    slideX = 0,
    slideY = 28,
    children,
  }) => {
      if (time < enterStart - 0.05 || time > exitStart + exitDur + 0.05) return null;
      const enterP = ease(Math.max(0, Math.min(1, (time - enterStart) / Math.max(0.05, enterDur))));
      const exitP = Number.isFinite(exitStart)
        ? ease(Math.max(0, Math.min(1, (time - exitStart) / Math.max(0.05, exitDur))))
        : 0;
      const opacity = Number((enterP * (1 - exitP)).toFixed(3));
      if (opacity <= 0.005) return null;

      const isSettled = enterP >= 0.999 && exitP <= 0.001;
      let transform = 'none';
      let clipPath: string | undefined;
      if (!isSettled) {
        if (mode === 'local-mask') {
          const rightPct = Number(((1 - enterP) * 100).toFixed(1));
          const leftPct = Number((exitP * 100).toFixed(1));
          clipPath = `inset(0% ${rightPct}% 0% ${leftPct}%)`;
        } else if (mode === 'slide-reflow') {
          const tx = (1 - enterP) * slideX - exitP * slideX * 0.6;
          const ty = (1 - enterP) * slideY - exitP * slideY * 0.8;
          transform = `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px)`;
        } else {
          const sc = 0.94 + 0.06 * enterP - 0.05 * exitP;
          const ty = (1 - enterP) * 18 - exitP * 16;
          transform = `translateY(${ty.toFixed(1)}px) scale(${sc.toFixed(4)})`;
        }
      }

      return (
        <div
          data-content-transition={mode}
          style={{ position: 'absolute', inset: 0, opacity, transform, clipPath, pointerEvents: 'none' }}
        >
          {children}
        </div>
      );
    };

  export const SyntheticContinuousCanvas: React.FC<any> = ({
    plan,
    sceneId,
    subtitles = [],
    showSubtitles = !sceneId,
    customVisuals = {},
    generatedAssets = {},
  }) => {
    const render = (o: any, time: number) => {
      const s = o.state ?? {};
      const points = o.data?.items ?? [];
      const color = o.data?.color ?? C.teal;
      const w = o.data?.width ?? 900;
      const h = o.data?.height ?? 650;
      const visual = o.data?.visual;

      if (customVisuals[o.renderer]) {
        return React.createElement(customVisuals[o.renderer], { object: o, state: s, time, plan });
      }

      // Restored Synthetic Creative Modules integrated directly into Continuous Canvas
      const fallbackScene = plan?.scenes?.[0] ?? { id: 'continuous', start: 0, duration: 10, visuals: [] };
      if (o.renderer === 'free-composition' && visual) {
        return <FreeComposition visual={visual} scene={fallbackScene} time={time} width={w} height={h} facts={plan?.facts ?? []} generatedAssets={generatedAssets} />;
      }
      if (o.renderer === 'interactive-rig' && visual) {
        return <InteractiveRig visual={visual} scene={fallbackScene} time={time} width={w} height={h} facts={plan?.facts ?? []} generatedAssets={generatedAssets} />;
      }
      if (o.renderer === 'morph-shape') {
        const fromPath = resolveSilhouettePath(o.data?.fromKind ?? 'document');
        const toPath = resolveSilhouettePath(o.data?.toKind ?? 'chart-bar');
        const d = interpolateSvgPath(fromPath, toPath, Math.max(0, Math.min(1, s.morph ?? 0)));
        return (
          <svg viewBox="0 0 180 180" width="100%" height="100%" data-illustration-grammar="geometry-morph">
            <path d={d} fill={o.data?.fill ?? '#E1EFEA'} stroke={color} strokeWidth={3.2} />
          </svg>
        );
      }
      if (o.renderer === 'bars' && visual) return <Bars visual={visual} time={time} width={w} height={h} />;
      if (o.renderer === 'line' && visual) return <Lines visual={visual} time={time} width={w} height={h} />;
      if (o.renderer === 'donut' && visual) return <Donut visual={visual} time={time} width={w} height={h} />;
      if (o.renderer === 'number' && visual) return <NumberVisual visual={visual} time={time} width={w} height={h} />;
      if (o.renderer === 'model' && visual) return <PathModel visual={visual} time={time} width={w} height={h} />;
      if (o.renderer === 'grouping' && visual) return <Grouping visual={visual} time={time} width={w} height={h} />;
      if (o.renderer === 'table' && visual) return <DataTable visual={visual} time={time} width={w} height={h} />;
      if (o.renderer === 'illustration' && visual) return <Illustration visual={visual} time={time} width={w} height={h} />;

      // Preserved native continuous renderers (100% backward compatible)
      if (o.renderer === 'observation-cluster') {
        return (
          <svg width="100%" height="100%" viewBox="0 0 900 650" data-illustration-grammar="construct-filter-reorganize">
            {points.map((item: any, i: number) => {
              const grid = { x: 70 + (i % 3) * 260, y: 40 + Math.floor(i / 3) * 190 };
              const row = { x: 60, y: 30 + i * 65 };
              const morph = s.morph ?? 0;
              const spread = s.spread ?? 0;
              const x = grid.x + (row.x - grid.x) * morph + (item.review ? spread * 120 : 0);
              const y = grid.y + (row.y - grid.y) * morph;
              const p = Math.max(0, Math.min(1, ((s.reveal ?? 1) - i * 0.065) * 3));
              return (
                <g key={item.id} data-part-id={item.id} transform={`translate(${x},${y})`} opacity={p}>
                  <path d={`M0,0 H${170 + 470 * morph} V${140 - 91 * morph} H0 Z`} fill={item.review && spread > 0.05 ? '#F2D7C5' : C.paperCard} stroke={C.ink} strokeWidth="3" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - p} />
                  {[0, 1, 2].map(line => (
                    <path key={line} d={`M20,${30 + line * 35 * (1 - morph)} H${130 + 420 * morph}`} stroke={line === 0 ? color : C.ink} strokeWidth={line === 0 ? 5 : 3} opacity={1 - line * morph * 0.4} />
                  ))}
                  <circle cx={145 + 450 * morph} cy="25" r="9" fill={item.review && spread > 0.05 ? C.accent : color} />
                </g>
              );
            })}
          </svg>
        );
      }
      if (o.renderer === 'inspection-lens') {
        return (
          <svg viewBox="0 0 300 300" width="100%" height="100%" data-illustration-grammar="inspection">
            <circle cx="120" cy="116" r="82" fill="#F3D99B" fillOpacity=".27" stroke={color} strokeWidth="12" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - (s.reveal ?? 1)} />
            <path d="M177 180 L260 267" stroke={C.ink} strokeWidth="24" strokeLinecap="round" />
            <path d="M70 116 L106 151 L171 78" fill="none" stroke={color} strokeWidth="9" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - (s.check ?? 0)} />
          </svg>
        );
      }
      if (o.renderer === 'quality-path') {
        return (
          <svg viewBox="0 0 900 200" width="100%" height="100%" data-illustration-grammar="causal-route">
            <path d="M50 100 C230 0 350 180 480 100 S720 15 850 100" fill="none" stroke={color} strokeWidth="7" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - (s.reveal ?? 1)} />
            {[0, 1, 2].map(i => (
              <g key={i} transform={`translate(${70 + i * 350},100)`}>
                <circle r={22} fill={C.paper} stroke={color} strokeWidth="4" />
                <text y="55" textAnchor="middle" fontFamily="Segoe UI" fontSize="25" fill={C.ink}>{o.data.labels[i]}</text>
              </g>
            ))}
          </svg>
        );
      }
      throw Error('Unsupported Synthetic continuous renderer ' + o.renderer);
    };

    return (
      <PersistentCanvas
        plan={plan}
        sceneId={sceneId}
        renderObject={render}
        background={<SyntheticPaperBackdrop />}
        font={S.titleFontFamily}
        ink={C.ink}
        accent={C.accent}
        subtitle={showSubtitles ? <SyntheticContinuousCaptions groups={subtitles} plan={plan} sceneId={sceneId} /> : null}
      />
    );
  };

  const SyntheticContinuousCaptions: React.FC<any> = ({ groups, plan, sceneId }) => {
    const time = useCurrentFrame() / useVideoConfig().fps + (sceneId ? plan.scenes.find((s: any) => s.id === sceneId).start : 0);
    return (
      <div style={{ position: 'absolute', left: 0, top: 0, width: 1080, height: 1920 }}>
        <ContinuousCaptions groups={groups} time={time} ink={C.ink} accent={C.teal} />
      </div>
    );
  };
