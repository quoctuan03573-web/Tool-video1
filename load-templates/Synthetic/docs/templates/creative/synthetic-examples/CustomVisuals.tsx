import React from 'react';
import {
  VisualObject,
  VisualStage,
  TextBlock,
  DataText,
  SYNTHETIC_STYLE as S,
  factValue,
  sampleTrack,
  type CustomVisuals,
  type FreeVisualProps,
} from '../../../../src/templates/creative/synthetic';

/** Custom visual gauge for reliability / stability / signal resonance. */
const StabilityGauge: React.FC<FreeVisualProps> = ({time, width, height, facts}) => {
  const alphaFact = facts.find(f => f.id === 'alpha') ?? facts[0];
  const thresholdFact = facts.find(f => f.id === 'threshold') ?? facts[1] ?? alphaFact;
  const targetVal = alphaFact ? alphaFact.value : 0.84;
  const threshVal = thresholdFact ? thresholdFact.value : 0.7;
  const value = alphaFact
    ? sampleTrack(0, [{property: 'value', at: 0.4, duration: 0.9, to: {factRef: alphaFact.id}, ease: 'smooth'}], time, facts)
    : targetVal;
  const point = (n: number, r: number) => ({
    x: 398 + Math.cos(Math.PI * (1 - Math.max(0, Math.min(1, n)))) * r,
    y: 380 - Math.sin(Math.PI * (1 - Math.max(0, Math.min(1, n)))) * r,
  });
  const tip = point(value, 285);
  const tickA = point(threshVal, 305);
  const tickB = point(threshVal, 345);
  return (
    <VisualStage width={width} height={height}>
      <VisualObject id="stability-dial" graphic box={{x: 70, y: 40, width: 796, height: 420}}>
        <svg width="100%" height="100%" viewBox="0 0 796 420">
          <path d="M48 380 A350 350 0 0 1 748 380" fill="none" stroke="#E2D7BE" strokeWidth={26} />
          <path
            d="M48 380 A350 350 0 0 1 748 380"
            fill="none"
            stroke={S.teal}
            strokeWidth={26}
            pathLength={1}
            strokeDasharray={`${Math.max(0.01, value)} 1`}
          />
          <line x1={398} y1={380} x2={tip.x} y2={tip.y} stroke={S.ink} strokeWidth={9} strokeLinecap="round" />
          <circle cx={398} cy={380} r={17} fill={S.ink} />
          {time >= 1.2 && <line x1={tickA.x} y1={tickA.y} x2={tickB.x} y2={tickB.y} stroke={S.accent} strokeWidth={6} />}
        </svg>
      </VisualObject>
      {alphaFact && time >= 0.4 && (
        <VisualObject id="dial-value" box={{x: 298, y: 490, width: 340, height: 100}}>
          <DataText fact={alphaFact} value={value} width={340} role="title" />
        </VisualObject>
      )}
      {thresholdFact && time >= 1.2 && (
        <VisualObject id="dial-threshold" box={{x: 268, y: 615, width: 400, height: 75}}>
          <DataText fact={thresholdFact} prefix="Ngưỡng chuẩn ≥ " width={400} role="label" />
        </VisualObject>
      )}
      {time >= 1.9 && (
        <VisualObject id="dial-action" box={{x: 208, y: 715, width: 520, height: 80}}>
          <TextBlock text="Đạt độ ổn định & tin cậy" width={520} role="section" align="center" />
        </VisualObject>
      )}
    </VisualStage>
  );
};

export const customVisuals: CustomVisuals = {
  StabilityGauge,
  EvidenceDial: StabilityGauge,
};

