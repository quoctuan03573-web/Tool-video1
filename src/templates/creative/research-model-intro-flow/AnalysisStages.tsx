import React from 'react';
import {interpolate, spring} from 'remotion';
import {RMIF_PALETTE as P, RMIF_FONTS as F} from './theme';
import type {ResearchSceneSpec, StatCardSpec, StatTableSpec} from './modelSchema';
import {AcademicSticker} from './EditorialChrome';

/**
 * Scene Grammar: Research Introduction (research-intro)
 * Animated research question card + topic framing + subtle floating research icons.
 */
export const ResearchIntroStage: React.FC<{scene: ResearchSceneSpec; frame: number; fps: number; time: number}> = ({
  scene,
  frame,
  fps,
  time,
}) => {
  const enter = spring({frame, fps, config: {damping: 16, stiffness: 110}});
  const cardScale = interpolate(enter, [0, 1], [0.92, 1]);
  const lineDraw = interpolate(time, [0.3, 1.2], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const steps = ['1. Mô hình lý thuyết', '2. Giả thuyết H1–H3', '3. Dữ liệu khảo sát', '4. Kiểm định thống kê'];

  return (
    <div style={{position: 'relative', width: 936, height: 760, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '16px 0'}}>
      <div
        style={{
          borderRadius: 28,
          backgroundColor: P.surfaceElevated,
          border: `2.5px solid ${P.teal}`,
          padding: '36px 40px',
          transform: `scale(${cardScale})`,
          opacity: enter,
          boxShadow: '0 12px 30px rgba(32, 50, 57, 0.08)',
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18}}>
          <span
            style={{
              padding: '6px 16px',
              borderRadius: 999,
              backgroundColor: P.tealSoft,
              color: P.teal,
              fontFamily: F.body,
              fontSize: 19,
              fontWeight: 800,
            }}
          >
            CÂU HỎI NGHIÊN CỨU & LỘ TRÌNH
          </span>
          {scene.sticker && <AcademicSticker sticker={scene.sticker} time={time} />}
        </div>

        <div
          style={{
            fontFamily: F.heading,
            fontSize: 40,
            lineHeight: 1.26,
            fontWeight: 700,
            color: P.ink,
          }}
        >
          {scene.subtitle ?? scene.title}
        </div>

        <div
          style={{
            marginTop: 24,
            height: 5,
            width: `${Math.round(lineDraw * 100)}%`,
            borderRadius: 999,
            background: `linear-gradient(90deg, ${P.teal}, ${P.honey})`,
          }}
        />
      </div>

      {/* 4-Step Animated Research Flow Ribbon */}
      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18}}>
        {steps.map((s, idx) => {
          const stepAt = 0.6 + idx * 0.55;
          const op = interpolate(time, [stepAt, stepAt + 0.4], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
          const yOff = interpolate(op, [0, 1], [18, 0]);
          return (
            <div
              key={s}
              style={{
                borderRadius: 20,
                backgroundColor: P.surface,
                border: `2px solid ${idx % 2 === 0 ? P.teal : P.blue}`,
                padding: '22px 24px',
                fontFamily: F.body,
                fontSize: 23,
                fontWeight: 700,
                color: P.ink,
                opacity: op,
                transform: `translateY(${yOff}px)`,
              }}
            >
              {s}
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Scene Grammar: Model-to-Data Transition (model-to-data)
 * Constructs -> Variable Cards -> Survey Data Columns -> SPSS / SmartPLS Pipeline.
 */
export const ModelToDataTransitionStage: React.FC<{
  scene: ResearchSceneSpec;
  time: number;
  method: 'spss' | 'smartpls';
}> = ({scene, time, method}) => {
  const nodes = scene.model?.nodes ?? [
    {id: 'sq', code: 'SQ', name: 'Chất lượng dịch vụ', type: 'independent', revealAt: 0},
    {id: 'pv', code: 'PV', name: 'Giá trị cảm nhận', type: 'independent', revealAt: 0.4},
    {id: 'bi', code: 'BI', name: 'Hình ảnh thương hiệu', type: 'independent', revealAt: 0.8},
    {id: 'pi', code: 'PI', name: 'Ý định mua hàng', type: 'dependent', revealAt: 1.2},
  ];
  const flowProg = interpolate(time, [1.2, 3.6], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const pipeProg = interpolate(time, [3.2, 5.2], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});

  const steps =
    method === 'smartpls'
      ? ['Measurement Model (Outer Loadings)', 'CR & AVE / HTMT', 'Structural Model & Bootstrapping']
      : ["Cronbach's Alpha (Độ tin cậy)", 'Phân tích nhân tố EFA (KMO)', 'Hồi quy đa biến (β, Sig., VIF)'];

  return (
    <div style={{position: 'relative', width: 936, height: 760, display: 'flex', flexDirection: 'column', gap: 22}}>
      {/* Row 1: Variable Cards (shrunk constructs from Proposed Model) */}
      <div style={{display: 'grid', gridTemplateColumns: `repeat(${Math.min(4, nodes.length)}, 1fr)`, gap: 14}}>
        {nodes.slice(0, 4).map((n, i) => {
          const op = interpolate(time, [i * 0.25, i * 0.25 + 0.4], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
          return (
            <div
              key={n.id}
              style={{
                borderRadius: 18,
                backgroundColor: P.surfaceElevated,
                border: `2px solid ${n.type === 'dependent' ? P.honey : P.teal}`,
                padding: '16px 14px',
                textAlign: 'center',
                opacity: op,
              }}
            >
              <div style={{fontFamily: F.mono, fontSize: 22, fontWeight: 800, color: P.teal}}>{n.code}</div>
              <div style={{fontFamily: F.body, fontSize: 18, fontWeight: 600, color: P.ink, marginTop: 4}}>{n.name}</div>
            </div>
          );
        })}
      </div>

      {/* Row 2: Animated Data Matrix Funnel Arrow */}
      <svg width={936} height={110} viewBox="0 0 936 110">
        <path
          d="M 120 10 C 120 65, 468 45, 468 95"
          fill="none"
          stroke={P.teal}
          strokeWidth={3.5}
          strokeDasharray="600"
          strokeDashoffset={600 * (1 - flowProg)}
        />
        <path
          d="M 352 10 C 352 60, 468 45, 468 95"
          fill="none"
          stroke={P.teal}
          strokeWidth={3.5}
          strokeDasharray="600"
          strokeDashoffset={600 * (1 - flowProg)}
        />
        <path
          d="M 584 10 C 584 60, 468 45, 468 95"
          fill="none"
          stroke={P.blue}
          strokeWidth={3.5}
          strokeDasharray="600"
          strokeDashoffset={600 * (1 - flowProg)}
        />
        <path
          d="M 816 10 C 816 65, 468 45, 468 95"
          fill="none"
          stroke={P.honey}
          strokeWidth={3.5}
          strokeDasharray="600"
          strokeDashoffset={600 * (1 - flowProg)}
        />
        <rect x={318} y={56} width={300} height={46} rx={23} fill={P.teal} opacity={flowProg} />
        <text x={468} y={86} textAnchor="middle" fill="#FFFDF7" fontSize={21} fontWeight={800} fontFamily={F.body} opacity={flowProg}>
          DỮ LIỆU KHẢO SÁT → {method === 'smartpls' ? 'SMARTPLS' : 'SPSS'}
        </text>
      </svg>

      {/* Row 3: Ordered Analysis Pipeline Steps */}
      <div style={{display: 'flex', flexDirection: 'column', gap: 16, opacity: pipeProg}}>
        {steps.map((st, idx) => {
          const stepAt = 3.0 + idx * 0.9;
          const op = interpolate(time, [stepAt, stepAt + 0.45], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
          const slideX = interpolate(op, [0, 1], [-24, 0]);
          return (
            <div
              key={st}
              style={{
                borderRadius: 20,
                backgroundColor: P.surfaceElevated,
                border: `2px solid ${idx === 2 ? P.honey : P.teal}`,
                padding: '22px 28px',
                display: 'flex',
                alignItems: 'center',
                gap: 18,
                opacity: op,
                transform: `translateX(${slideX}px)`,
              }}
            >
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  backgroundColor: idx === 2 ? P.honeySoft : P.tealSoft,
                  color: idx === 2 ? P.ink : P.teal,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: F.mono,
                  fontSize: 22,
                  fontWeight: 800,
                }}
              >
                0{idx + 1}
              </div>
              <div style={{fontFamily: F.body, fontSize: 24, fontWeight: 700, color: P.ink}}>{st}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

/**
 * Animated SPSS / SmartPLS Statistical Table + KPI Result Cards.
 * Strictly preserves exact values, signs, and illustrative-fixture provenance label.
 */
export const AnimatedStatAnalysisStage: React.FC<{
  table?: StatTableSpec;
  cards?: StatCardSpec[];
  time: number;
}> = ({table, cards, time}) => {
  return (
    <div style={{position: 'relative', width: 936, height: 760, display: 'flex', flexDirection: 'column', gap: 20}}>
      {/* Animated Statistical KPI Cards */}
      {cards && cards.length > 0 && (
        <div style={{display: 'grid', gridTemplateColumns: `repeat(${Math.min(3, cards.length)}, 1fr)`, gap: 16}}>
          {cards.slice(0, 3).map(c => {
            if (time < c.revealAt) return <div key={c.id} />;
            const op = interpolate(time, [c.revealAt, c.revealAt + 0.4], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
            const accent =
              c.tone === 'warning' ? P.warning : c.tone === 'honey' ? P.honey : c.tone === 'blue' ? P.blue : P.teal;
            return (
              <div
                key={c.id}
                style={{
                  borderRadius: 20,
                  backgroundColor: P.surfaceElevated,
                  border: `2.5px solid ${accent}`,
                  padding: '18px 20px',
                  opacity: op,
                }}
              >
                <div style={{fontFamily: F.body, fontSize: 18, fontWeight: 700, color: P.muted}}>{c.label}</div>
                <div style={{fontFamily: F.mono, fontSize: 34, fontWeight: 800, color: accent, marginTop: 6}}>{c.value}</div>
                {c.sublabel && (
                  <div style={{fontFamily: F.body, fontSize: 17, fontWeight: 600, color: P.ink, marginTop: 4}}>{c.sublabel}</div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Animated Statistical Table */}
      {table && (
        <div
          style={{
            flex: 1,
            borderRadius: 24,
            backgroundColor: P.surfaceElevated,
            border: `2.5px solid ${P.teal}`,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Header Bar */}
          <div
            style={{
              backgroundColor: P.teal,
              color: '#FFFDF7',
              padding: '16px 24px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{fontFamily: F.body, fontSize: 22, fontWeight: 800}}>{table.title}</div>
            <div
              style={{
                padding: '4px 12px',
                borderRadius: 999,
                backgroundColor: 'rgba(255,253,247,0.18)',
                fontFamily: F.body,
                fontSize: 16,
                fontWeight: 700,
              }}
            >
              {table.provenanceLabel ?? (table.dataProvenance === 'illustrative_fixture' ? 'Số liệu minh họa' : 'Dữ liệu thực nghiệm')}
            </div>
          </div>

          {/* Column Headers */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: `2.2fr ${table.columns.slice(1).map(() => '1fr').join(' ')}`,
              padding: '14px 24px',
              backgroundColor: P.bg,
              borderBottom: `2px solid ${P.line}`,
              fontFamily: F.body,
              fontSize: 19,
              fontWeight: 800,
              color: P.ink,
            }}
          >
            {table.columns.map(col => (
              <div key={col.id} style={{textAlign: col.align ?? 'left'}}>
                {col.label}
              </div>
            ))}
          </div>

          {/* Sequential Animated Rows */}
          <div style={{display: 'flex', flexDirection: 'column', flex: 1}}>
            {table.rows.map(row => {
              if (time < row.revealAt) return null;
              const op = interpolate(time, [row.revealAt, row.revealAt + 0.35], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
              const isHighlighted = row.highlightAt !== undefined && time >= row.highlightAt && time <= row.highlightAt + 2.8;
              const rowBg = isHighlighted
                ? P.honeySoft
                : row.tone === 'warn'
                  ? P.warningSoft
                  : row.tone === 'ok'
                    ? 'rgba(20, 125, 120, 0.06)'
                    : 'transparent';
              return (
                <div
                  key={row.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: `2.2fr ${table.columns.slice(1).map(() => '1fr').join(' ')}`,
                    padding: '16px 24px',
                    borderBottom: `1.5px solid ${P.line}`,
                    backgroundColor: rowBg,
                    fontFamily: F.body,
                    fontSize: 21,
                    fontWeight: isHighlighted ? 800 : 600,
                    color: P.ink,
                    opacity: op,
                    alignItems: 'center',
                  }}
                >
                  {table.columns.map((col, idx) => (
                    <div
                      key={col.id}
                      style={{
                        textAlign: col.align ?? 'left',
                        fontFamily: idx > 0 ? F.mono : F.body,
                        color: row.tone === 'warn' && idx === table.columns.length - 1 ? P.warning : P.ink,
                      }}
                    >
                      {String(row.cells[col.id] ?? '')}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>

          {table.footnote && (
            <div
              style={{
                padding: '12px 24px',
                backgroundColor: P.bg,
                fontFamily: F.body,
                fontSize: 17,
                fontWeight: 600,
                color: P.muted,
              }}
            >
              {table.footnote}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

