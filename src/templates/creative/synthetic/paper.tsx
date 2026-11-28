import React from 'react';
import {SYNTHETIC_PAPER_COLORS as C} from './design';
import {
  SoftLightField,
  MicroGrainLayer,
  OrganicEditorialShapes,
} from '../../shared/EditorialBackgroundPrimitives';

export const syntheticPaper = C.paper;

export const syntheticPaperStyle: React.CSSProperties = {
  backgroundColor: C.paper,
  backgroundImage: `linear-gradient(180deg, ${C.paperLight} 0%, ${C.paper} 48%, ${C.paperDeep} 100%)`,
};

/**
 * Modernized Creative Illustrated Editorial Backdrop for Synthetic.
 * - Keeps the signature warm ivory / cream editorial identity (#F8F4E8 -> #FCF9F1 -> #EFE8D6)
 * - Replaces heavy vintage vignette, dark brown dots, and rigid graph-paper lines with:
 *   1. Soft directional studio daylight wash (SoftLightField)
 *   2. Peripheral organic editorial curves & translucent arcs (OrganicEditorialShapes)
 *   3. Ultra-fine stationary paper weave (MicroGrainLayer — zero flicker / zero moiré)
 * - 100% deterministic across Scene-Based and Continuous Canvas clips.
 */
export const SyntheticPaperBackdrop: React.FC<{
  parallaxX?: number;
  parallaxY?: number;
  children?: React.ReactNode;
}> = ({parallaxX = 0, parallaxY = 0, children}) => {
  const ox = Number((parallaxX * 0.25).toFixed(2));
  const oy = Number((parallaxY * 0.25).toFixed(2));
  return (
    <div
      data-synthetic-paper
      data-bg-style="synthetic-creative-editorial-v2"
      style={{
        position: 'absolute',
        inset: 0,
        backgroundColor: C.paper,
        overflow: 'hidden',
      }}
    >
      <SoftLightField
        base={C.paper}
        topLight={C.paperLight}
        warmEdge={C.paperDeep}
        tintA="rgba(23, 102, 93, 0.048)"
        tintB="rgba(201, 149, 59, 0.062)"
      />
      <OrganicEditorialShapes
        tealColor={C.teal}
        amberColor="#C9953B"
        lineColor="#C9BC9E"
        shiftX={ox}
        shiftY={oy}
      />
      <MicroGrainLayer patternId="synthetic-editorial-grain-v2" opacity={0.05} dotColor="#7A6B52" />
      {children}
    </div>
  );
};
