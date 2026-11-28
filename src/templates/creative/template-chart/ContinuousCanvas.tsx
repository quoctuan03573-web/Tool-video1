import React from 'react';
import {useCurrentFrame, useVideoConfig} from 'remotion';
import {ContinuousCaptions} from '../../../motion/ContinuousCaptions';
import {PersistentCanvas} from '../../../motion/PersistentCanvas';
import {CHART_STYLE as S} from './design';
import {ChartPaperBackdrop} from './paper';
import {Bars, Lines, Donut, NumberVisual} from './Charts';
import {PathModel, Grouping, DataTable, Illustration} from './Diagrams';
import {FreeComposition} from './FreeComposition';
import {FittedSvgBox} from '../../shared/TextContainment';

/**
 * Truthful runtime capability list of renderers integrated into Chart Continuous Canvas.
 * Restores full access to Chart's animated Bars, Lines, Donut, NumberVisual, DataTable,
 * PathModel, Grouping, Illustration, and FreeComposition alongside persistent-series.
 */
export const CHART_CONTINUOUS_RENDERERS = [
  'persistent-series',
  'data-annotation',
  'bars',
  'line',
  'donut',
  'number',
  'table',
  'model',
  'grouping',
  'illustration',
  'free-composition',
] as const;

export const ChartContinuousCanvas: React.FC<any> = ({
  plan,
  sceneId,
  subtitles = [],
  showSubtitles = !sceneId,
  customVisuals = {},
}) => {
  const time = useCurrentFrame() / useVideoConfig().fps + (sceneId ? plan.scenes.find((s: any) => s.id === sceneId).start : 0);

  const render = (o: any, t: number) => {
    if (customVisuals[o.renderer]) {
      return React.createElement(customVisuals[o.renderer], {object: o, state: o.state, time: t, plan});
    }
    const state = o.state ?? {};
    const w = o.data?.width ?? 900;
    const h = o.data?.height ?? 780;
    const visual = o.data?.visual;

    // Full Chart renderer integration (reusing existing Charts.tsx, Diagrams.tsx, FreeComposition.tsx)
    if (o.renderer === 'bars' && visual) return <Bars visual={visual} time={t} width={w} height={h} />;
    if (o.renderer === 'line' && visual) return <Lines visual={visual} time={t} width={w} height={h} />;
    if (o.renderer === 'donut' && visual) return <Donut visual={visual} time={t} width={w} height={h} />;
    if (o.renderer === 'number' && visual) return <NumberVisual visual={visual} time={t} width={w} height={h} />;
    if (o.renderer === 'table' && visual) return <DataTable visual={visual} time={t} width={w} height={h} />;
    if (o.renderer === 'model' && visual) return <PathModel visual={visual} time={t} width={w} height={h} />;
    if (o.renderer === 'grouping' && visual) return <Grouping visual={visual} time={t} width={w} height={h} />;
    if (o.renderer === 'illustration' && visual) return <Illustration visual={visual} time={t} width={w} height={h} />;
    if (o.renderer === 'free-composition' && visual) {
      const fallbackScene = plan?.scenes?.[0] ?? {id: 'continuous', start: 0, duration: 10, visuals: []};
      return <FreeComposition visual={visual} scene={fallbackScene} time={t} width={w} height={h} facts={plan?.facts ?? []} />;
    }

    // Preserved native continuous renderers (100% backward compatible)
    if (o.renderer === 'persistent-series') {
      const items = o.data.series;
      const table = state.table ?? 0;
      const max = o.data.axisMax;
      return (
        <svg viewBox="0 0 900 850" width="100%" height="100%" data-chart-grammar="construct-compare-table-update">
          <g data-part-id={o.id + '.axes'} opacity={(state.axis ?? 1) * (1 - table * 0.85)} stroke={S.ink} strokeWidth="3">
            <path d="M90 70 V680 H860" fill="none" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - (state.axis ?? 1)} />
            {[0, 25, 50, 75, 100].filter(v => v <= max).map(v => (
              <g key={v}>
                <path d={`M82 ${680 - (v / max) * 540} H860`} stroke="#D8CFB9" strokeWidth="1" />
                <text x="65" y={688 - (v / max) * 540} textAnchor="end" stroke="none" fill={S.ink} fontSize="25">{v}%</text>
              </g>
            ))}
          </g>
          {items.map((item: any, i: number) => {
            const p = state['series' + i] ?? 0;
            const barH = (item.value / max) * 540 * p;
            const x = 160 + i * 245;
            const y = 680 - barH;
            const rowY = 240 + i * 140;
            return (
              <g key={item.id} data-part-id={item.id} data-value={item.value}>
                <rect x={x + (145 - x) * table} y={y + (rowY - y) * table} width={130 + (610 - 130) * table} height={Math.max(1, barH + (90 - barH) * table)} rx={7 + table * 7} fill={S.colors[i % S.colors.length]} fillOpacity={1 - 0.85 * table} stroke={S.colors[i % S.colors.length]} strokeWidth="3" />
                <text data-part-id={item.id + '.label'} x={x + 65 + (250 - x - 65) * table} y={730 + (rowY + 56 - 730) * table} textAnchor="middle" fontFamily="Segoe UI" fontSize="34" fill={S.ink}>{item.label}</text>
                <text data-part-id={item.id + '.value'} x={x + 65 + (650 - x - 65) * table} y={y - 18 + (rowY + 56 - y + 18) * table} textAnchor="middle" fontFamily="Times New Roman" fontWeight="700" fontSize="44" opacity={p > 0.95 ? 1 : 0} fill={S.ink}>{item.value}%</text>
              </g>
            );
          })}
          <g opacity={state.compare ?? 0} data-part-id={o.id + '.comparison'}>
            <path d="M230 450 V360 H475 V358" fill="none" stroke={S.colors[1]} strokeWidth="5" />
            <FittedSvgBox
              cx={352}
              cy={322}
              text={String(o.data.comparisonLabel ?? '')}
              role="badge"
              fontSize={28}
              fontFamily="Segoe UI"
              fill={S.colors[1]}
              stroke={S.colors[1]}
              strokeWidth={2}
              textColor="#FFFDF7"
            />
          </g>
          <text x="450" y="810" textAnchor="middle" fontFamily="Segoe UI" fontSize="27" fill={S.ink}>Thang đo cố định: 0–{max}% · Dữ liệu minh họa</text>
        </svg>
      );
    }
    if (o.renderer === 'data-annotation') {
      return (
        <svg width="100%" height="100%" viewBox="0 0 900 150">
          <path d="M45 108 H850" stroke={S.colors[0]} strokeWidth="4" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - (state.reveal ?? 1)} />
          <FittedSvgBox
            cx={450}
            cy={52}
            text={String(o.data.text ?? '')}
            role="callout"
            fontSize={28}
            fontFamily="Segoe UI"
            fill="#FFFBF0"
            stroke={S.colors[0]}
            strokeWidth={3}
            textColor={S.ink}
            opacity={state.reveal ?? 1}
          />
        </svg>
      );
    }
    throw Error('Unsupported Chart continuous renderer ' + o.renderer);
  };

  return (
    <PersistentCanvas
      plan={plan}
      sceneId={sceneId}
      renderObject={render}
      background={<ChartPaperBackdrop />}
      font='"Times New Roman", serif'
      ink={S.ink}
      accent={S.colors[0]}
      subtitle={
        showSubtitles ? (
          <div style={{position: 'absolute', left: 0, top: 0, width: 1080, height: 1920}}>
            <ContinuousCaptions groups={subtitles} time={time} ink={S.ink} accent="#17665D" />
          </div>
        ) : null
      }
    />
  );
};
