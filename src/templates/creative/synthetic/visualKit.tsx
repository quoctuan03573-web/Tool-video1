import React from 'react';
import {SYNTHETIC_STYLE as S} from './design';
import type {Box} from './freeLayout';
import type {Fact} from './storyTypes';
import {formatFact} from './director.mjs';
import {TextBlock, type TextRole} from './typography';

export const VisualObject: React.FC<{
  id: string;
  box: Box;
  children: React.ReactNode;
  graphic?: boolean;
  overlapWith?: string[];
  overlapReason?: string;
  style?: React.CSSProperties;
}> = ({id, box, children, graphic = false, overlapWith, overlapReason, style}) => (
  <div
    data-object={id}
    data-graphic={graphic ? 'true' : undefined}
    data-overlap-with={overlapWith?.join(' ')}
    data-overlap-reason={overlapReason}
    style={{
      ...style,
      position: 'absolute',
      left: box.x,
      top: box.y,
      width: box.width,
      height: box.height,
      boxSizing: 'border-box',
    }}
  >
    {children}
  </div>
);

export const VisualStage: React.FC<{width: number; height: number; children: React.ReactNode}> = ({
  width,
  height,
  children,
}) => <div style={{position: 'relative', width, height, color: S.ink, fontFamily: S.font}}>{children}</div>;

export const DataText: React.FC<{fact: Fact; width: number; value?: number; prefix?: string; role?: TextRole}> = ({
  fact,
  width,
  value,
  prefix = '',
  role = 'value',
}) => (
  <div data-fact-ref={fact.id}>
    <TextBlock id={'fact-' + fact.id} text={prefix + formatFact(fact, value)} width={width} role={role} />
  </div>
);

