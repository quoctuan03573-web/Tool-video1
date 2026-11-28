import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';
import { RMIF_PALETTE as P, RMIF_FONTS as F, RMIF_VARIABLE_STYLES } from './theme';
import {
  evaluateWorkspaceAtTime,
  type PersistentWorkspaceSpec,
} from './continuousCanvas';
import { AcademicKaraokeSubtitle, type KaraokeSegmentSpec } from './AcademicKaraokeSubtitle';
import {
  AnimatedSummaryStrip,
  AnimatedContextBadge,
  AnimatedStatCard,
} from './SecondaryMotionComponents';

/**
 * Persistent Continuous Research Workspace (1080x1920).
 * ONE unified warm-ivory canvas where constructs, edges, indicators, status chips,
 * and SPSS/SmartPLS tables evolve in place strictly as a pure function of `globalTime`.
 *
 * Zero page flips, zero full-screen wipes, zero background resets across clip seams.
 */
export const ContinuousResearchWorkspace: React.FC<{
  workspace: PersistentWorkspaceSpec;
  clipStartSec?: number;
  karaokeSegment?: KaraokeSegmentSpec | null;
}> = ({ workspace, clipStartSec = 0, karaokeSegment = null }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const globalTime = clipStartSec + frame / Math.max(1, fps);

  const stageW = 936;
  const stageH = 680;
  const state = evaluateWorkspaceAtTime(workspace, globalTime, stageW, stageH);

  // Continuous gentle ambient paper orbs driven strictly by globalTime (NEVER sceneIndex!)
  const driftA = Math.sin(state.backgroundPhase * 0.35) * 18;
  const driftB = Math.cos(state.backgroundPhase * 0.28) * 16;

  // Dynamic lower workspace top coordinate tracks the live condensed model bottom
  const visibleNodes = state.nodes.filter(n => n.visible);
  const modelBottomLocal = visibleNodes.length > 0
    ? Math.max(...visibleNodes.map(n => n.y + n.height))
    : 220;
  const analysisTopY = Math.max(664, Math.min(820, 356 + modelBottomLocal + 24));

  const activePanels = state.panels.filter(p => p.mode === 'active' && p.opacity > 0.02);

  return (
    <AbsoluteFill
      data-qa-id="workspace-canvas"
      data-qa-role="background"
      data-bg-phase={state.backgroundPhase.toFixed(3)}
      data-model-scale={state.modelScale.toFixed(3)}
      style={{
        backgroundColor: P.bg,
        fontFamily: F.body,
        color: P.ink,
        overflow: 'hidden',
      }}
    >
      {/* Layer 1 & 2: Persistent Warm Ivory Paper Texture & Subtle Academic Grid */}
      <svg
        width={1080}
        height={1920}
        viewBox="0 0 1080 1920"
        style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
      >
        <defs>
          <pattern id="rmif-cc-grid" width="48" height="48" patternUnits="userSpaceOnUse">
            <path d="M 48 0 L 0 0 0 48" fill="none" stroke={P.line} strokeWidth="0.9" strokeOpacity="0.42" />
          </pattern>
        </defs>
        <rect width="1080" height="1920" fill={P.bg} />
        <rect width="1080" height="1920" fill="url(#rmif-cc-grid)" />
        <circle cx={910 + driftA} cy={210 + driftB} r={140} fill={P.tealSoft} opacity={0.48} />
        <circle cx={140 - driftB} cy={1260 + driftA} r={175} fill={P.honeySoft} opacity={0.42} />
        <line x1="60" y1="1465" x2="1020" y2="1465" stroke={P.lineStrong} strokeWidth="1.5" strokeDasharray="8 8" opacity="0.55" />
      </svg>

      {/* Layer 3: Persistent Masthead & In-Place Phase Header (y: 64..326 — Secondary Motion: short-slide-border-trace) */}
      <div
        data-qa-id="workspace-masthead"
        data-qa-role="label"
        style={{
          position: 'absolute',
          left: 72,
          top: 64,
          width: 936,
          height: 52,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          zIndex: 10,
        }}
      >
        <AnimatedContextBadge
          text={state.phase.tag}
          localTime={Math.max(0, globalTime - state.phase.start)}
          tone="teal"
          align="left"
        />
        <AnimatedContextBadge
          text={
            (state.modelState === 'proposed'
              ? 'Mô hình đề xuất'
              : state.modelState === 'measurement'
                ? 'Mô hình đo lường'
                : 'Mô hình ước lượng') +
            (workspace.model.dataProvenance === 'illustrative_fixture' ? ' · Minh họa' : '')
          }
          localTime={Math.max(0, globalTime - state.phase.start)}
          tone={state.modelState === 'estimated' ? 'teal' : 'honey'}
          align="right"
        />
      </div>

      <div
        data-qa-id="workspace-headline"
        data-qa-role="title"
        style={{
          position: 'absolute',
          left: 72,
          top: 132,
          width: 936,
          height: 186,
          zIndex: 10,
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            fontFamily: F.heading,
            fontSize: 44,
            lineHeight: 1.18,
            fontWeight: 700,
            color: P.ink,
          }}
        >
          {state.phase.title}
        </div>
        {state.phase.subtitle && (
          <div
            style={{
              marginTop: 8,
              fontFamily: F.body,
              fontSize: 22,
              lineHeight: 1.32,
              fontWeight: 500,
              color: P.muted,
            }}
          >
            {state.phase.subtitle}
          </div>
        )}
      </div>

      {/* Layer 4: Persistent Research Model Layer (y: 344..1024; condenses smoothly in place!) */}
      <div
        style={{
          position: 'absolute',
          left: 72,
          top: 344,
          width: stageW,
          height: stageH,
          zIndex: 12,
        }}
      >
        <svg width={stageW} height={stageH} viewBox={`0 0 ${stageW} ${stageH}`} style={{ position: 'absolute', inset: 0 }}>
          <defs>
            <marker id="cc-arrow-teal" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="9" markerHeight="9" orient="auto-start-reverse">
              <path d="M 0 1 L 12 6 L 0 11 z" fill={P.teal} />
            </marker>
            <marker id="cc-arrow-dim" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="9" markerHeight="9" orient="auto-start-reverse">
              <path d="M 0 1 L 12 6 L 0 11 z" fill={P.lineStrong} />
            </marker>
          </defs>

          {state.edges.map(eg => {
            if (!eg.visible || eg.opacity <= 0.01) return null;
            const dashOffset = eg.pathLengthEstimate * (1 - eg.drawProgress);
            const strokeColor = eg.focused ? P.teal : P.lineStrong;
            const markerEnd = eg.focused ? 'url(#cc-arrow-teal)' : 'url(#cc-arrow-dim)';
            const isCompact = state.modelScale < 0.72;
            const badgeText = eg.showBeta && eg.edge.beta !== undefined
              ? (isCompact
                ? `${eg.edge.hypothesis ?? ''} β=${eg.edge.beta.toFixed(2)}`
                : `${eg.edge.hypothesis ? eg.edge.hypothesis + ': ' : ''}β=${eg.edge.beta.toFixed(2)}${eg.edge.pLabel ? ` (${eg.edge.pLabel})` : ''}`)
              : (eg.edge.hypothesis ?? '');
            const bw = isCompact ? Math.max(54, Math.round(badgeText.length * 8.2 + 16)) : eg.badgeWidth;
            const bh = isCompact ? 24 : eg.badgeHeight;

            return (
              <g key={eg.id} opacity={eg.opacity}>
                {state.activeFocus?.edgeId === eg.id && (
                  <path d={eg.pathD} fill="none" stroke={P.honey} strokeWidth={11} strokeOpacity={0.38} strokeLinecap="round" />
                )}
                <path
                  data-qa-id={eg.id}
                  data-qa-role="connector-path"
                  data-source-id={eg.edge.source}
                  data-target-id={eg.edge.target}
                  d={eg.pathD}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={state.activeFocus?.edgeId === eg.id ? 4.5 : (isCompact ? 2.5 : 3.4)}
                  strokeDasharray={`${eg.pathLengthEstimate}`}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="round"
                  markerEnd={eg.drawProgress > 0.85 ? markerEnd : undefined}
                />
                {eg.drawProgress >= 0.72 && badgeText && (!isCompact || state.edges.length <= 3) && (
                  <g data-qa-id={`${eg.id}.label`} data-qa-role="edge-label" transform={`translate(${eg.labelX}, ${eg.labelY})`}>
                    <rect
                      x={-bw / 2}
                      y={-bh / 2}
                      width={bw}
                      height={bh}
                      rx={isCompact ? 8 : 11}
                      fill={P.surfaceElevated}
                      stroke={strokeColor}
                      strokeWidth={1.8}
                    />
                    <text
                      x={0}
                      y={isCompact ? 4 : 5}
                      textAnchor="middle"
                      fill={P.ink}
                      fontSize={isCompact ? 13 : 17}
                      fontWeight={800}
                      fontFamily={F.body}
                    >
                      {badgeText}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* SmartPLS Persistent Measurement Indicators (place on left rail when right bypass lane exists!) */}
          {state.showIndicators && state.indicatorOpacity > 0.02 &&
            state.nodes.map((ns, bIdx) => {
              const inds = ns.node.indicators ?? [];
              if (!ns.visible || inds.length === 0) return null;
              const hasRightBypass = state.edges.some(eg => eg.x1 === eg.x2 && eg.x1 > stageW * 0.5) || state.edges.length >= 3;
              const placeOnLeft = hasRightBypass ? true : bIdx % 2 === 0;
              const indW = Math.round(134 * Math.max(0.76, state.modelScale));
              const indH = Math.round(32 * Math.max(0.76, state.modelScale));
              const gapInd = 8;
              const totalIndH = inds.length * indH + Math.max(0, inds.length - 1) * gapInd;
              const startY = Math.max(12, Math.min(stageH - totalIndH - 12, Math.round(ns.cy - totalIndH / 2)));
              const ix = placeOnLeft ? Math.max(8, ns.x - indW - 26) : Math.min(stageW - indW - 8, ns.x + ns.width + 26);

              return inds.map((ind, idx) => {
                const indAt = ind.revealAt ?? ns.node.revealAt + 0.4 + idx * 0.25;
                if (globalTime < indAt) return null;
                const localOp = Math.min(1, (globalTime - indAt) / 0.35) * state.indicatorOpacity;
                const iy = startY + idx * (indH + gapInd);
                const lx1 = placeOnLeft ? ns.x : ns.x + ns.width;
                const lx2 = placeOnLeft ? ix + indW : ix;
                return (
                  <g key={ind.id} opacity={localOp}>
                    <line x1={lx1} y1={ns.cy} x2={lx2} y2={iy + indH / 2} stroke={P.blue} strokeWidth={1.8} strokeDasharray="4 4" />
                    <g data-qa-id={`ind.${ind.id}`} data-qa-role="indicator">
                      <rect x={ix} y={iy} width={indW} height={indH} rx={8} fill={P.surfaceElevated} stroke={P.blue} strokeWidth={1.6} />
                      <text x={ix + indW / 2} y={iy + indH * 0.68} textAnchor="middle" fill={P.ink} fontSize={state.modelScale < 0.78 ? 13 : 15} fontWeight={700} fontFamily={F.body}>
                        {ind.code}{ind.outerLoading !== undefined ? ` · ${ind.outerLoading.toFixed(2)}` : ''}
                      </text>
                    </g>
                  </g>
                );
              });
            })}
        </svg>

        {/* Persistent Model Nodes (never recreated across phases!) */}
        {state.nodes.map(ns => {
          if (!ns.visible || ns.opacity <= 0.01) return null;
          const n = ns.node;
          const st = RMIF_VARIABLE_STYLES[n.type] ?? RMIF_VARIABLE_STYLES.independent;
          const isCompact = state.modelScale < 0.72;

          return (
            <div
              key={ns.id}
              data-qa-id={ns.id}
              data-qa-role="model-node"
              data-lifecycle={ns.lifecycle}
              style={{
                position: 'absolute',
                left: ns.x,
                top: ns.y,
                width: ns.width,
                height: ns.height,
                borderRadius: n.type === 'latent' ? 28 : (isCompact ? 14 : 20),
                backgroundColor: st.fill,
                border: `${ns.highlighted ? 3.5 : 2.2}px solid ${ns.highlighted ? P.honey : st.stroke}`,
                boxShadow: ns.highlighted ? '0 8px 22px rgba(18, 107, 103, 0.22)' : '0 4px 12px rgba(32, 50, 57, 0.08)',
                padding: isCompact ? '3px 6px' : '10px 14px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                alignItems: 'center',
                textAlign: 'center',
                opacity: ns.opacity,
                transform: `scale(${ns.scale})`,
                zIndex: ns.highlighted ? 5 : 3,
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: isCompact ? '1px 6px' : '2px 10px',
                  borderRadius: 999,
                  backgroundColor: st.badgeBg,
                  color: st.badgeText,
                  fontSize: isCompact ? 10.5 : 14,
                  fontWeight: 800,
                }}
              >
                <span>{n.code}</span>
                {!isCompact && <span style={{ opacity: 0.85 }}>· {st.tag}</span>}
              </div>

              <div
                data-qa-id={`${ns.id}.title`}
                data-qa-role="node-text"
                data-qa-container={ns.id}
                style={{
                  fontFamily: F.body,
                  fontSize: isCompact ? 11.5 : 19,
                  lineHeight: isCompact ? 1.12 : 1.2,
                  fontWeight: 700,
                  color: P.ink,
                }}
              >
                {n.name}
              </div>

              {ns.showR2 && n.rSquared !== undefined ? (
                <div
                  data-qa-id={`${ns.id}.r2`}
                  data-qa-role="r2-badge"
                  data-qa-container={ns.id}
                  style={{
                    width: '100%',
                    borderTop: `1px solid ${P.line}`,
                    paddingTop: 2,
                    fontFamily: F.mono,
                    fontSize: isCompact ? 12 : 15,
                    fontWeight: 800,
                    color: P.teal,
                  }}
                >
                  R² = {n.rSquared.toFixed(2)}
                </div>
              ) : (
                <div style={{ height: 1 }} />
              )}
            </div>
          );
        })}
      </div>

      {/* Layer 5: In-Place Analysis Workspace (Status Chips from Condensed Panels + Active Panel) */}
      {(state.chips.length > 0 || activePanels.length > 0) && (
        <div
          style={{
            position: 'absolute',
            left: 72,
            top: analysisTopY,
            width: 936,
            maxHeight: 1365 - analysisTopY,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            zIndex: 18,
          }}
        >
          {/* Persistent Condensed Status Chips Bar */}
          {state.chips.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              {state.chips.map(ch => (
                <div
                  key={ch.id}
                  data-qa-id={ch.id}
                  data-qa-role="label"
                  data-qa-container="workspace-analysis-zone"
                  style={{
                    padding: '6px 16px',
                    borderRadius: 999,
                    backgroundColor: ch.tone === 'honey' ? P.honeySoft : ch.tone === 'blue' ? P.blueSoft : P.tealSoft,
                    border: `1.5px solid ${ch.tone === 'honey' ? P.honey : ch.tone === 'blue' ? P.blue : P.teal}`,
                    fontFamily: F.body,
                    fontSize: 17,
                    fontWeight: 800,
                    color: P.ink,
                    opacity: ch.opacity,
                  }}
                >
                  {ch.label}
                </div>
              ))}
            </div>
          )}

          {/* Active In-Place Statistical Panel */}
          {activePanels.map(ps => {
            const p = ps.panel;
            const tbl = p.table;
            return (
              <div
                key={ps.id}
                data-qa-id={ps.id}
                data-qa-role="object"
                data-qa-container="workspace-analysis-zone"
                style={{
                  opacity: ps.opacity,
                  transform: `translateY(${ps.translateY}px)`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                {p.cards && p.cards.length > 0 && (
                  <div style={{ display: 'flex', gap: 12 }}>
                    {p.cards.map(c => (
                      <AnimatedStatCard
                        key={c.id}
                        label={c.label}
                        value={c.value}
                        sublabel={c.sublabel}
                        tone={c.tone}
                        localTime={ps.localTime}
                        revealAt={c.revealAt}
                      />
                    ))}
                  </div>
                )}

                <div
                  style={{
                    backgroundColor: P.surfaceElevated,
                    borderRadius: 18,
                    border: `2px solid ${P.lineStrong}`,
                    padding: '14px 18px',
                    boxShadow: '0 8px 24px rgba(32, 50, 57, 0.08)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                    <div style={{ fontSize: 20, fontWeight: 800, color: P.ink }}>{tbl.title}</div>
                    <div
                      style={{
                        padding: '3px 10px',
                        borderRadius: 999,
                        backgroundColor: P.honeySoft,
                        border: `1px solid ${P.honey}`,
                        fontSize: 13,
                        fontWeight: 700,
                        color: P.ink,
                      }}
                    >
                      {tbl.provenanceLabel ?? (tbl.dataProvenance === 'illustrative_fixture' ? 'Số liệu minh họa' : 'Dữ liệu thực nghiệm')}
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: `2.2fr ${tbl.columns.slice(1).map(() => '1fr').join(' ')}`, gap: 8, padding: '6px 10px', borderBottom: `2px solid ${P.line}`, fontSize: 16, fontWeight: 800, color: P.teal }}>
                    {tbl.columns.map(col => (
                      <div key={col.id} style={{ textAlign: col.align ?? 'left' }}>{col.label}</div>
                    ))}
                  </div>
                  {tbl.rows.map(row => {
                    const rOp = ps.localTime < row.revealAt ? 0 : Math.min(1, (ps.localTime - row.revealAt) / 0.35);
                    return (
                      <div
                        key={row.id}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: `2.2fr ${tbl.columns.slice(1).map(() => '1fr').join(' ')}`,
                          gap: 8,
                          padding: '8px 10px',
                          borderBottom: `1px solid ${P.line}`,
                          fontSize: 17,
                          fontWeight: 600,
                          color: P.ink,
                          opacity: rOp,
                          backgroundColor: row.tone === 'ok' ? 'rgba(18, 107, 103, 0.05)' : 'transparent',
                        }}
                      >
                        {tbl.columns.map(col => (
                          <div key={col.id} style={{ textAlign: col.align ?? 'left', fontFamily: col.align === 'right' ? F.mono : F.body }}>
                            {String(row.cells[col.id] ?? '')}
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Layer 6: Multi-Stage Bottom Summary Strip / Anchored Focus Callout (Secondary Motion Director) */}
      {(state.activeFocus?.callout || state.phase.tickerText) && (
        <AnimatedSummaryStrip
          text={state.activeFocus?.callout ?? state.phase.tickerText ?? ''}
          localTime={
            state.activeFocus?.callout
              ? Math.max(0, globalTime - state.activeFocus.start)
              : Math.max(0, globalTime - state.phase.start)
          }
          tone={state.activeFocus?.edgeId ? 'teal' : 'honey'}
          anchorHint={state.activeFocus?.edgeId ?? state.activeFocus?.nodeIds?.[0] ?? null}
        />
      )}

      {/* Layer 7: Optional Live Academic Karaoke Subtitle */}
      {karaokeSegment && (
        <AcademicKaraokeSubtitle segment={karaokeSegment} timeSec={globalTime} />
      )}
    </AbsoluteFill>
  );
};
