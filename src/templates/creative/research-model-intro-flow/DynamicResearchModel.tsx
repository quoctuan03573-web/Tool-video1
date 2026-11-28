import React from 'react';
import {interpolate, spring} from 'remotion';
import {RMIF_PALETTE as P, RMIF_FONTS as F, RMIF_VARIABLE_STYLES} from './theme';
import {computeModelLayout, computeEdgeGeometries, type ResearchModelSpec} from './modelSchema';
import {computeContainedBox} from '../../shared/TextContainment';

export const DynamicResearchModel: React.FC<{
  model: ResearchModelSpec;
  frame: number;
  fps: number;
  time: number;
  width?: number;
  height?: number;
}> = ({model, frame, fps, time, width = 936, height = 760}) => {
  const boxes = computeModelLayout(model, width, height);
  const edgeGeoms = computeEdgeGeometries(model.edges ?? [], boxes, {
    stageWidth: width,
    stageHeight: height,
    modelState: model.state,
  });

  const activeFocus = (model.focusCues ?? []).find(c => time >= c.start && time <= c.end);
  const focusedNodeSet = new Set<string>(activeFocus?.nodeIds ?? []);
  if (activeFocus?.edgeId) {
    const fe = model.edges.find(e => e.id === activeFocus.edgeId);
    if (fe) {
      focusedNodeSet.add(fe.source);
      if (fe.target) focusedNodeSet.add(fe.target);
    }
  }

  return (
    <div style={{position: 'relative', width, height}}>
      <div
        data-qa-id={`${model.id}-state-pill`}
        data-qa-role="label"
        style={{
          position: 'absolute',
          right: 12,
          top: 4,
          padding: '6px 14px',
          borderRadius: 999,
          backgroundColor: model.state === 'estimated' ? P.tealSoft : P.honeySoft,
          border: `1.5px solid ${model.state === 'estimated' ? P.teal : P.honey}`,
          fontFamily: F.body,
          fontSize: 18,
          fontWeight: 700,
          color: P.ink,
          zIndex: 4,
        }}
      >
        {model.state === 'proposed'
          ? 'Mô hình đề xuất (Proposed)'
          : model.state === 'measurement'
            ? 'Mô hình đo lường (Measurement)'
            : 'Mô hình ước lượng (Estimated)'}
        {model.dataProvenance === 'illustrative_fixture' ? ' · Dữ liệu minh họa' : ''}
      </div>

      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} style={{position: 'absolute', inset: 0}}>
        <defs>
          <marker id="rmif-arrow-teal" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="9" markerHeight="9" orient="auto-start-reverse">
            <path d="M 0 1 L 12 6 L 0 11 z" fill={P.teal} />
          </marker>
          <marker id="rmif-arrow-warn" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="9" markerHeight="9" orient="auto-start-reverse">
            <path d="M 0 1 L 12 6 L 0 11 z" fill={P.warning} />
          </marker>
          <marker id="rmif-arrow-dim" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="9" markerHeight="9" orient="auto-start-reverse">
            <path d="M 0 1 L 12 6 L 0 11 z" fill={P.lineStrong} />
          </marker>
        </defs>

        {edgeGeoms.map(g => {
          const e = g.edge;
          if (time < e.revealAt) return null;

          const drawProgress = interpolate(time, [e.revealAt, e.revealAt + 0.75], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          const dashOffset = g.pathLengthEstimate * (1 - drawProgress);
          const isFocused = !activeFocus || activeFocus.edgeId === e.id;
          const isModeration = e.kind === 'moderation';
          const isUnsupported = model.state === 'estimated' && e.status === 'not-supported';

          const strokeColor = !isFocused ? P.lineStrong : isUnsupported || isModeration ? P.warning : P.teal;
          const markerEnd = !isFocused ? 'url(#rmif-arrow-dim)' : isUnsupported || isModeration ? 'url(#rmif-arrow-warn)' : 'url(#rmif-arrow-teal)';

          const labelReady = drawProgress >= 0.72;
          const badgeText =
            model.state === 'estimated' && e.beta !== undefined
              ? `${e.hypothesis ? e.hypothesis + ': ' : ''}β=${e.beta.toFixed(2)}${e.pLabel ? ` (${e.pLabel})` : ''}`
              : e.hypothesis ?? '';

          return (
            <g key={e.id} opacity={isFocused ? 1 : 0.34}>
              {activeFocus?.edgeId === e.id && (
                <path d={g.pathD} fill="none" stroke={P.honey} strokeWidth={12} strokeOpacity={0.35} strokeLinecap="round" />
              )}
              <path
                data-qa-id={`${model.id}-edge-path-${e.id}`}
                data-qa-role="connector-path"
                data-source-id={`${model.id}-node-${e.source}`}
                data-target-id={`${model.id}-node-${e.target}`}
                d={g.pathD}
                fill="none"
                stroke={strokeColor}
                strokeWidth={activeFocus?.edgeId === e.id ? 5 : 3.5}
                strokeDasharray={isModeration ? '9 7' : `${g.pathLengthEstimate}`}
                strokeDashoffset={isModeration ? 0 : dashOffset}
                strokeLinecap="round"
                markerEnd={drawProgress > 0.85 ? markerEnd : undefined}
              />
              {labelReady && badgeText && (
                <g
                  data-qa-id={`${model.id}-edge-label-${e.id}`}
                  data-qa-role="edge-label"
                  transform={`translate(${g.labelX}, ${g.labelY})`}
                >
                  <rect
                    x={-g.badgeWidth / 2}
                    y={-g.badgeHeight / 2}
                    width={g.badgeWidth}
                    height={g.badgeHeight}
                    rx={12}
                    fill={P.surfaceElevated}
                    stroke={strokeColor}
                    strokeWidth={2}
                  />
                  <text x={0} y={6} textAnchor="middle" fill={P.ink} fontSize={18} fontWeight={800} fontFamily={F.body}>
                    {badgeText}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {model.state === 'measurement' &&
          [...boxes.values()].map((b, bIdx) => {
            const inds = b.node.indicators ?? [];
            if (inds.length === 0 || time < b.node.revealAt) return null;
            // Alternate outer rails cleanly (left rail vs right rail) so indicators never overlap center nodes or each other
            const placeOnLeft = bIdx % 2 === 0;
            const indW = 136;
            const indH = 34;
            const totalIndH = inds.length * indH + Math.max(0, inds.length - 1) * 10;
            const startY = Math.max(58, Math.min(height - totalIndH - 16, Math.round(b.cy - totalIndH / 2)));
            const ix = placeOnLeft ? Math.max(12, b.x - indW - 32) : Math.min(width - indW - 12, b.x + b.width + 32);

            return inds.map((ind, idx) => {
              const indAt = ind.revealAt ?? b.node.revealAt + 0.3 + idx * 0.25;
              if (time < indAt) return null;
              const op = interpolate(time, [indAt, indAt + 0.35], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
              const iy = startY + idx * (indH + 10);
              const lx1 = placeOnLeft ? b.x : b.x + b.width;
              const lx2 = placeOnLeft ? ix + indW : ix;
              return (
                <g key={ind.id} opacity={op}>
                  <line x1={lx1} y1={b.cy} x2={lx2} y2={iy + indH / 2} stroke={P.blue} strokeWidth={2} strokeDasharray="4 4" />
                  <g data-qa-id={`${model.id}-ind-${ind.id}`} data-qa-role="indicator">
                    <rect x={ix} y={iy} width={indW} height={indH} rx={8} fill={P.surfaceElevated} stroke={P.blue} strokeWidth={1.8} />
                    <text x={ix + indW / 2} y={iy + 23} textAnchor="middle" fill={P.ink} fontSize={16} fontWeight={700} fontFamily={F.body}>
                      {ind.code}{ind.outerLoading !== undefined ? ` · ${ind.outerLoading.toFixed(2)}` : ''}
                    </text>
                  </g>
                </g>
              );
            });
          })}
      </svg>

      {[...boxes.values()].map(b => {
        const n = b.node;
        if (time < n.revealAt) return null;
        const localFrame = Math.max(0, frame - Math.round(n.revealAt * fps));
        const enterSpring = spring({frame: localFrame, fps, config: {damping: 16, stiffness: 120}});
        const scale = interpolate(enterSpring, [0, 1], [0.84, 1]);
        const isFocused = !activeFocus || focusedNodeSet.size === 0 || focusedNodeSet.has(n.id);
        const st = RMIF_VARIABLE_STYLES[n.type] ?? RMIF_VARIABLE_STYLES.independent;
        const isHighlighted = activeFocus && focusedNodeSet.has(n.id);
        const nodeQaId = `${model.id}-node-${n.id}`;
        const fitted = computeContainedBox({
          text: n.name,
          role: 'node',
          fontSize: b.width < 260 ? 19 : 21,
          fontFamily: F.body,
          fontWeight: 700,
          minWidth: b.width,
          maxWidth: Math.min(width - 32, Math.max(b.width + 64, 340)),
          paddingX: 18,
          paddingY: 12,
        });
        const safeWidth = Math.max(b.width, fitted.width);
        const safeLeft = Math.max(8, Math.min(width - safeWidth - 8, b.x - (safeWidth - b.width) / 2));

        return (
          <div
            key={n.id}
            data-qa-id={nodeQaId}
            data-qa-role="model-node"
            data-containment-role="node"
            data-containment-label={n.name}
            data-containment-box="true"
            style={{
              position: 'absolute',
              left: safeLeft,
              top: b.y,
              width: safeWidth,
              minHeight: b.height,
              borderRadius: n.type === 'latent' ? 32 : 20,
              backgroundColor: st.fill,
              border: `${isHighlighted ? 4 : 2.5}px solid ${isHighlighted ? P.honey : st.stroke}`,
              boxShadow: isHighlighted ? '0 10px 26px rgba(18, 107, 103, 0.22)' : '0 6px 16px rgba(32, 50, 57, 0.08)',
              padding: '10px 18px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              alignItems: 'center',
              textAlign: 'center',
              opacity: isFocused ? enterSpring : 0.38 * enterSpring,
              transform: enterSpring >= 0.995 ? 'none' : `scale(${scale.toFixed(3)})`,
              zIndex: isHighlighted ? 3 : 2,
              overflow: 'visible',
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '2px 10px',
                borderRadius: 999,
                backgroundColor: st.badgeBg,
                color: st.badgeText,
                fontFamily: F.body,
                fontSize: 14,
                fontWeight: 800,
              }}
            >
              <span>{n.code}</span>
              <span style={{opacity: 0.85}}>· {st.tag}</span>
            </div>

            <div
              data-qa-id={`${nodeQaId}-title`}
              data-qa-role="node-text"
              data-qa-container={nodeQaId}
              style={{
                fontFamily: F.body,
                fontSize: b.width < 260 ? 19 : 21,
                lineHeight: 1.24,
                fontWeight: 700,
                color: P.ink,
                wordBreak: 'normal',
                overflowWrap: 'break-word',
              }}
            >
              {n.name}
            </div>

            {b.hasDedicatedR2Slot && n.rSquared !== undefined ? (
              <div
                data-qa-id={`${model.id}-r2-${n.id}`}
                data-qa-role="r2-badge"
                data-qa-container={nodeQaId}
                style={{
                  width: '100%',
                  borderTop: `1px solid ${P.line}`,
                  paddingTop: 4,
                  fontFamily: F.mono,
                  fontSize: 16,
                  fontWeight: 800,
                  color: P.teal,
                }}
              >
                R² = {n.rSquared.toFixed(2)}
              </div>
            ) : (
              <div style={{height: 2}} />
            )}
          </div>
        );
      })}

      {activeFocus && (
        <div
          data-qa-id={`${model.id}-focus-callout`}
          data-qa-role="label"
          style={{
            position: 'absolute',
            left: 24,
            right: 24,
            bottom: 8,
            padding: '12px 20px',
            borderRadius: 16,
            backgroundColor: P.surfaceElevated,
            border: `2px solid ${P.teal}`,
            fontFamily: F.body,
            fontSize: 21,
            fontWeight: 700,
            color: P.ink,
            textAlign: 'center',
            zIndex: 5,
          }}
        >
          {activeFocus.callout}
        </div>
      )}
    </div>
  );
};
