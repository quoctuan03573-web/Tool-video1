import React from 'react';
import {Img, staticFile} from 'remotion';
import {SYNTHETIC_STYLE as S} from './design';
import {CANONICAL_OBJECT_KINDS, resolveSemanticObjectKind, searchSemanticAssets} from './semanticAssets.mjs';
import type {CharacterPose, GeneratedAssetMap, ObjectStateKind} from './storyTypes';
import type {SafeSvgAstNode} from './assetGenerator.mjs';

export interface ConcreteObjectProps {
  kind?: string;
  assetId?: string;
  query?: string;
  width: number;
  height: number;
  color?: string;
  highlight?: number;
  progress?: number;
  pose?: CharacterPose;
  objectState?: ObjectStateKind;
  screenMode?: 'data' | 'chart' | 'warning' | 'clean';
  badge?: string;
  value?: number;
  time?: number;
  framed?: boolean;
  generatedAssets?: GeneratedAssetMap;
  strictAsset?: boolean;
}

const INK = S.ink;
const PAPER = S.paperCard;
const WARM = '#F3D99B';
const TEAL_FILL = '#CBEAD6';
const BLUE_FILL = '#D7E8F7';
const CORAL_FILL = '#F7C9B5';
const PLUM_FILL = '#E3D4F5';

function toReactSvgAttrs(attrs: Record<string, string>) {
  const out: Record<string, string | number> = {};
  const map: Record<string, string> = {
    'fill-opacity': 'fillOpacity',
    'stroke-width': 'strokeWidth',
    'stroke-linecap': 'strokeLinecap',
    'stroke-linejoin': 'strokeLinejoin',
    'stroke-dasharray': 'strokeDasharray',
    'stroke-dashoffset': 'strokeDashoffset',
    'stroke-opacity': 'strokeOpacity',
    'text-anchor': 'textAnchor',
    'font-size': 'fontSize',
    'font-weight': 'fontWeight',
    'font-family': 'fontFamily',
  };
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'data-part' || k === 'data-motion') {
      out[k] = v;
      continue;
    }
    const prop = map[k] ?? k;
    out[prop] = v;
  }
  return out;
}

function partMotionTransform(motion: string | undefined, time: number, progress: number, objectState?: string) {
  const openShift = objectState === 'open' || objectState === 'expanded' ? -8 : 0;
  if (motion === 'bob') {
    return `translate(0 ${(Math.sin(time * 3.1) * 4 + openShift).toFixed(2)})`;
  }
  if (motion === 'pulse') {
    const sc = 1 + Math.sin(time * 4.2) * 0.04;
    return `translate(90 90) scale(${sc.toFixed(3)}) translate(-90 -90)`;
  }
  if (motion === 'spin') {
    return `rotate(${(time * 55).toFixed(1)} 90 90)`;
  }
  if (motion === 'swing') {
    return `rotate(${(Math.sin(time * 3.5) * 7).toFixed(2)} 90 48)`;
  }
  if (motion === 'level') {
    const sy = 0.72 + 0.28 * progress;
    return `translate(0 ${(140 * (1 - sy) * 0.25).toFixed(2)}) scale(1 ${sy.toFixed(3)})`;
  }
  if (openShift) {
    return `translate(0 ${openShift})`;
  }
  return undefined;
}

const RenderAstNode: React.FC<{
  node: SafeSvgAstNode;
  time: number;
  progress: number;
  objectState?: string;
}> = ({node, time, progress, objectState}) => {
  const attrs = toReactSvgAttrs(node.attrs);
  const children = (node.children ?? []).map((child, idx) => (
    <RenderAstNode key={idx} node={child} time={time} progress={progress} objectState={objectState} />
  ));
  if (node.tag === 'g') {
    const dyn = partMotionTransform(node.attrs['data-motion'], time, progress, objectState);
    const mergedTransform = [node.attrs.transform, dyn].filter(Boolean).join(' ') || undefined;
    return (
      <g {...attrs} transform={mergedTransform}>
        {children}
      </g>
    );
  }
  if (node.tag === 'path') return <path {...attrs} />;
  if (node.tag === 'rect') return <rect {...attrs} />;
  if (node.tag === 'circle') return <circle {...attrs} />;
  if (node.tag === 'ellipse') return <ellipse {...attrs} />;
  if (node.tag === 'line') return <line {...attrs} />;
  if (node.tag === 'polygon') return <polygon {...attrs} />;
  if (node.tag === 'polyline') return <polyline {...attrs} />;
  if (node.tag === 'text') return <text {...attrs}>{node.text}</text>;
  if (node.tag === 'tspan') return <tspan {...attrs}>{node.text}</tspan>;
  return null;
};

export const ConcreteObject: React.FC<ConcreteObjectProps> = ({
  kind,
  assetId,
  query,
  width,
  height,
  color = S.teal,
  highlight = 0,
  progress = 1,
  pose = 'neutral',
  objectState = 'default',
  screenMode = 'chart',
  badge,
  value,
  time = 0,
  framed = false,
  generatedAssets,
  strictAsset = false,
}) => {
  const lookupKey = (assetId || kind || '').trim();
  const dynamicAsset = lookupKey && generatedAssets ? generatedAssets[lookupKey] : undefined;
  const search = dynamicAsset
    ? null
    : searchSemanticAssets(lookupKey || query || 'document', {context: query});
  const resolved = dynamicAsset
    ? lookupKey
    : search?.matched && search.bestMatch
      ? search.bestMatch.id
      : strictAsset
        ? ''
        : resolveSemanticObjectKind(lookupKey || query || 'document');
  if ((strictAsset || Boolean(assetId)) && !dynamicAsset && !CANONICAL_OBJECT_KINDS.includes(resolved)) {
    throw Error(`MISSING_SYNTHETIC_ASSET: "${lookupKey || query}" has no registered SVG/React/Raster asset.`);
  }
  const p = Math.max(0, Math.min(1, progress));
  const hi = Math.max(0, Math.min(1, highlight));
  const strokeW = 3 + hi * 1.2;
  const pulse = Math.sin(time * 4) * 0.5 + 0.5;
  const fillAccent = hi > 0.25 ? WARM : color === S.accent ? CORAL_FILL : color === S.blue ? BLUE_FILL : color === S.plum ? PLUM_FILL : TEAL_FILL;

  const renderGraphic = () => {
    if (dynamicAsset?.kind === 'svg') {
      const vb = dynamicAsset.viewBox ?? [0, 0, 180, 180];
      const sx = 180 / Math.max(1, vb[2]);
      const sy = 180 / Math.max(1, vb[3]);
      return (
        <g data-generated-asset={dynamicAsset.id} transform={sx !== 1 || sy !== 1 ? `scale(${sx} ${sy})` : undefined}>
          {dynamicAsset.nodes.map((node, i) => (
            <RenderAstNode key={i} node={node} time={time} progress={p} objectState={objectState} />
          ))}
        </g>
      );
    }
    if (dynamicAsset?.kind === 'raster-image') {
      return (
        <foreignObject x="12" y="12" width="156" height="156">
          <Img src={staticFile(dynamicAsset.path)} alt={dynamicAsset.name} style={{width: '100%', height: '100%', objectFit: 'contain'}} />
        </foreignObject>
      );
    }
    switch (resolved) {
      case 'milk-tea':
        return (
          <g>
            {/* Dome lid & straw */}
            <path d="M 92 22 L 104 22 L 96 142 L 86 142 Z" fill={S.accent} stroke={INK} strokeWidth={2.5} transform={`rotate(8 95 60)`} />
            <path d="M 48 64 C 48 38 132 38 132 64 Z" fill="#FAF5E8" stroke={INK} strokeWidth={strokeW} />
            <rect x="42" y="62" width="96" height="10" rx="5" fill={fillAccent} stroke={INK} strokeWidth={2.5} />
            {/* Cup body */}
            <path d="M 48 72 L 132 72 L 120 162 C 119 168 113 172 106 172 L 74 172 C 67 172 61 168 60 162 Z" fill="#F7E5C4" stroke={INK} strokeWidth={strokeW} />
            {/* Milk tea wave */}
            <path d="M 52 96 Q 72 90 90 96 T 128 96 L 120 162 L 60 162 Z" fill="#D9A86C" fillOpacity="0.85" />
            {/* Boba pearls */}
            {[
              [70, 152],
              [84, 155],
              [98, 153],
              [110, 151],
              [77, 141],
              [92, 142],
              [105, 140],
            ].map(([cx, cy], idx) => (
              <circle key={idx} cx={cx} cy={cy - (hi > 0.2 ? Math.sin(time * 5 + idx) * 2 : 0)} r="5.5" fill="#3B281E" stroke={INK} strokeWidth="1.5" />
            ))}
            {/* Brand sleeve */}
            <rect x="55" y="104" width="70" height="24" rx="5" fill={PAPER} stroke={INK} strokeWidth="2" />
            <circle cx="90" cy="116" r="7" fill={color} />
          </g>
        );

      case 'shopping-cart':
        return (
          <g>
            {/* Handle & frame */}
            <path d="M 22 46 L 42 46 L 58 128 L 142 128" fill="none" stroke={INK} strokeWidth={strokeW + 0.5} strokeLinecap="round" strokeLinejoin="round" />
            {/* Product boxes inside cart */}
            <rect x="64" y={54 + (1 - p) * -18} width="32" height="32" rx="5" fill={CORAL_FILL} stroke={INK} strokeWidth="2.5" />
            <rect x="100" y={48 + (1 - p) * -24} width="34" height="38" rx="5" fill={TEAL_FILL} stroke={INK} strokeWidth="2.5" />
            {/* Wire basket */}
            <path d="M 48 68 L 154 68 L 140 118 L 56 118 Z" fill={fillAccent} fillOpacity="0.45" stroke={INK} strokeWidth={strokeW} strokeLinejoin="round" />
            <line x1="74" y1="68" x2="78" y2="118" stroke={INK} strokeWidth="2" />
            <line x1="102" y1="68" x2="102" y2="118" stroke={INK} strokeWidth="2" />
            <line x1="128" y1="68" x2="124" y2="118" stroke={INK} strokeWidth="2" />
            <line x1="52" y1="93" x2="147" y2="93" stroke={INK} strokeWidth="2" />
            {/* Wheels */}
            <circle cx="68" cy="146" r="13" fill={PAPER} stroke={INK} strokeWidth={strokeW} />
            <circle cx="68" cy="146" r="4.5" fill={color} />
            <circle cx="130" cy="146" r="13" fill={PAPER} stroke={INK} strokeWidth={strokeW} />
            <circle cx="130" cy="146" r="4.5" fill={color} />
          </g>
        );

      case 'store':
        return (
          <g>
            {/* Store body */}
            <rect x="30" y="68" width="120" height="96" rx="8" fill={PAPER} stroke={INK} strokeWidth={strokeW} />
            {/* Awning stripes */}
            <path d="M 22 68 L 34 40 L 146 40 L 158 68 Z" fill={fillAccent} stroke={INK} strokeWidth={strokeW} strokeLinejoin="round" />
            {[46, 68, 90, 112, 134].map((x, i) => (
              <line key={i} x1={x} y1="40" x2={x} y2="68" stroke={INK} strokeWidth="2.2" />
            ))}
            {[33, 56, 79, 102, 125, 147].map((x, i) => (
              <path key={i} d={`M ${x - 11} 68 Q ${x} 80 ${x + 11} 68`} fill={i % 2 === 0 ? color : PAPER} stroke={INK} strokeWidth="2.2" />
            ))}
            {/* Door & display window */}
            <rect x="44" y="96" width="44" height="44" rx="6" fill={BLUE_FILL} stroke={INK} strokeWidth="2.5" />
            <rect x="102" y="96" width="34" height="68" rx="5" fill={WARM} stroke={INK} strokeWidth="2.5" />
            <circle cx="128" cy="130" r="3" fill={INK} />
          </g>
        );

      case 'customer':
      case 'student': {
        const isStudent = resolved === 'student';
        const armAngle = pose === 'choosing' ? -25 : pose === 'presenting' ? -35 : pose === 'thinking' ? -15 : 0;
        return (
          <g>
            {/* Torso / Coat */}
            <path d="M 48 164 C 48 122 132 122 132 164 Z" fill={fillAccent} stroke={INK} strokeWidth={strokeW} />
            {/* Collar / tie */}
            <path d="M 76 126 L 90 144 L 104 126" fill={PAPER} stroke={INK} strokeWidth="2.2" />
            {/* Animated gesturing arm */}
            <path
              d="M 122 136 Q 148 122 154 102"
              fill="none"
              stroke={INK}
              strokeWidth={strokeW + 1}
              strokeLinecap="round"
              transform={`rotate(${armAngle} 122 136)`}
            />
            {/* Head */}
            <circle cx="90" cy="78" r="34" fill="#FBEAD2" stroke={INK} strokeWidth={strokeW} />
            {/* Hair or graduation cap */}
            {isStudent ? (
              <g>
                <polygon points="90,30 42,48 90,64 138,48" fill={INK} stroke={INK} strokeWidth="2" />
                <line x1="128" y1="52" x2="134" y2="74" stroke={S.accent} strokeWidth="3" />
                <circle cx="134" cy="76" r="4" fill={S.accent} />
              </g>
            ) : (
              <path d="M 56 72 C 58 42 122 42 124 72 C 112 56 68 56 56 72 Z" fill={INK} />
            )}
            {/* Eyes */}
            <circle cx="77" cy="78" r="3.5" fill={INK} />
            <circle cx="103" cy="78" r="3.5" fill={INK} />
            {/* Glasses for student/researcher */}
            {isStudent && (
              <g stroke={INK} strokeWidth="2.2" fill="none">
                <circle cx="77" cy="78" r="10" />
                <circle cx="103" cy="78" r="10" />
                <line x1="87" y1="78" x2="93" y2="78" />
              </g>
            )}
            {/* Mouth expression by pose */}
            {pose === 'happy' || pose === 'presenting' ? (
              <path d="M 78 93 Q 90 104 102 93" fill="none" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
            ) : pose === 'confused' || pose === 'warning' ? (
              <path d="M 78 98 Q 90 89 102 98" fill="none" stroke={S.accent} strokeWidth="2.8" strokeLinecap="round" />
            ) : (
              <line x1="80" y1="95" x2="100" y2="95" stroke={INK} strokeWidth="2.8" strokeLinecap="round" />
            )}
            {/* Thought / status indicator */}
            {(pose === 'thinking' || pose === 'choosing' || pose === 'confused') && (
              <g transform={`translate(136 ${42 - pulse * 4})`}>
                <circle cx="12" cy="12" r="16" fill={WARM} stroke={INK} strokeWidth="2.2" />
                <text x="12" y="18" textAnchor="middle" fontSize="20" fontWeight="800" fill={INK}>
                  {pose === 'confused' ? '!' : '?'}
                </text>
              </g>
            )}
          </g>
        );
      }

      case 'product-box': {
        const lidLift = objectState === 'open' || objectState === 'expanded' ? -14 : 0;
        return (
          <g>
            {/* Isometric 3D package box with open/closed interactive lid */}
            {lidLift < 0 && (
              <path d="M 52 54 L 128 54 L 114 34 L 66 34 Z" fill={TEAL_FILL} stroke={INK} strokeWidth="2.2" />
            )}
            <polygon
              points="90,32 148,58 90,84 32,58"
              fill={WARM}
              stroke={INK}
              strokeWidth={strokeW}
              strokeLinejoin="round"
              transform={`translate(0 ${lidLift})`}
            />
            <polygon points="32,58 90,84 90,156 32,130" fill={fillAccent} stroke={INK} strokeWidth={strokeW} strokeLinejoin="round" />
            <polygon points="148,58 90,84 90,156 148,130" fill={PAPER} stroke={INK} strokeWidth={strokeW} strokeLinejoin="round" />
            {/* Tape & badge */}
            <line x1="61" y1={45 + lidLift} x2="119" y2={71 + lidLift} stroke={S.accent} strokeWidth="6" />
            <circle cx="118" cy="114" r="14" fill={color} stroke={INK} strokeWidth="2.2" />
            <path d="M 112 114 L 117 119 L 126 109" fill="none" stroke={PAPER} strokeWidth="2.8" strokeLinecap="round" />
          </g>
        );
      }

      case 'money-bag':
        return (
          <g>
            {/* Bag tie & top ruffle */}
            <path d="M 68 42 L 90 56 L 112 42 L 102 26 L 78 26 Z" fill={WARM} stroke={INK} strokeWidth={strokeW} strokeLinejoin="round" />
            <rect x="74" y="52" width="32" height="8" rx="4" fill={S.accent} stroke={INK} strokeWidth="2" />
            {/* Bag body */}
            <path d="M 74 60 C 38 78 34 156 64 162 L 116 162 C 146 156 142 78 106 60 Z" fill="#F3D99B" stroke={INK} strokeWidth={strokeW} />
            {/* Currency emblem */}
            <circle cx="90" cy="114" r="24" fill={PAPER} stroke={INK} strokeWidth="2.5" />
            <text x="90" y="124" textAnchor="middle" fontSize="30" fontWeight="800" fill={color}>
              ₫
            </text>
          </g>
        );

      case 'phone':
        return (
          <g>
            <rect x="48" y="20" width="84" height="150" rx="16" fill={INK} />
            <rect x="53" y="28" width="74" height="132" rx="10" fill={PAPER} stroke={INK} strokeWidth="2" />
            <line x1="78" y1="24" x2="102" y2="24" stroke={PAPER} strokeWidth="2.5" strokeLinecap="round" />
            {/* Screen UI cards */}
            <rect x="61" y="40" width="58" height="28" rx="6" fill={fillAccent} stroke={INK} strokeWidth="2" />
            <rect x="61" y="76" width="58" height="22" rx="5" fill={WARM} stroke={INK} strokeWidth="1.8" />
            {/* Rating stars / dots */}
            {[69, 80, 91, 102, 113].map((cx, idx) => (
              <circle key={idx} cx={cx} cy="116" r="4" fill={idx < 4 ? S.accent : '#D5C7A9'} stroke={INK} strokeWidth="1.2" />
            ))}
            <rect x="66" y="132" width="48" height="16" rx="8" fill={color} />
          </g>
        );

      case 'laptop': {
        const lidClosed = objectState === 'closed';
        const showWarning = screenMode === 'warning' || objectState === 'warning';
        const showTable = screenMode === 'data';
        return (
          <g>
            {/* Screen frame (supports open/closed state and data/chart/warning screenMode) */}
            {!lidClosed && (
              <>
                <rect x="30" y="34" width="120" height="84" rx="8" fill={INK} stroke={INK} strokeWidth={strokeW} />
                <rect x="36" y="40" width="108" height="72" rx="4" fill={showWarning ? '#FBE9E3' : PAPER} />
                {showTable ? (
                  <g>
                    <rect x="44" y="46" width="92" height="14" rx="3" fill={TEAL_FILL} stroke={INK} strokeWidth="1.5" />
                    {[66, 82, 98].map((ry, idx) => (
                      <g key={ry}>
                        <rect x="44" y={ry} width="42" height="10" rx="2" fill={WARM} stroke={INK} strokeWidth="1.2" />
                        <rect x="90" y={ry} width="46" height="10" rx="2" fill={idx === 1 ? CORAL_FILL : PAPER} stroke={INK} strokeWidth="1.2" />
                      </g>
                    ))}
                  </g>
                ) : (
                  <g>
                    <rect x="48" y={84 - 22 * p} width="16" height={22 * p} rx="2" fill={S.teal} stroke={INK} strokeWidth="1.8" />
                    <rect x="72" y={84 - 34 * p} width="16" height={34 * p} rx="2" fill={S.accent} stroke={INK} strokeWidth="1.8" />
                    <rect x="96" y={84 - 28 * p} width="16" height={28 * p} rx="2" fill={S.blue} stroke={INK} strokeWidth="1.8" />
                    <line x1="44" y1="86" x2="134" y2="86" stroke={INK} strokeWidth="2.2" />
                    <line x1="46" y1="98" x2="112" y2="98" stroke={showWarning ? S.accent : S.muted} strokeWidth="3" strokeLinecap="round" />
                  </g>
                )}
              </>
            )}
            {/* Base keyboard deck */}
            <polygon points="16,118 164,118 152,136 28,136" fill={fillAccent} stroke={INK} strokeWidth={strokeW} strokeLinejoin="round" />
            <rect x="76" y="121" width="28" height="5" rx="2.5" fill={PAPER} />
          </g>
        );
      }

      case 'document':
        return (
          <g>
            {/* Back sheet */}
            <rect x="46" y="24" width="96" height="128" rx="8" fill="#EFE7D4" stroke={INK} strokeWidth="2.2" transform="rotate(4 94 88)" />
            {/* Main sheet */}
            <rect x="40" y="28" width="96" height="128" rx="8" fill={PAPER} stroke={INK} strokeWidth={strokeW} />
            {/* Header band */}
            <rect x="52" y="42" width="72" height="14" rx="4" fill={fillAccent} stroke={INK} strokeWidth="2" />
            {/* Rows & checkboxes */}
            {[70, 92, 114, 134].map((y, idx) => (
              <g key={idx}>
                <circle cx="58" cy={y} r="6" fill={idx === 1 && hi > 0.2 ? S.accent : idx < 3 ? TEAL_FILL : PAPER} stroke={INK} strokeWidth="2" />
                <line x1="72" y1={y} x2={idx % 2 === 0 ? 122 : 112} y2={y} stroke={INK} strokeWidth="3" strokeLinecap="round" />
              </g>
            ))}
          </g>
        );

      case 'book':
        return (
          <g>
            {/* Open book pages */}
            <path d="M 24 46 Q 56 36 90 48 L 90 148 Q 56 136 24 146 Z" fill={PAPER} stroke={INK} strokeWidth={strokeW} strokeLinejoin="round" />
            <path d="M 156 46 Q 124 36 90 48 L 90 148 Q 124 136 156 146 Z" fill={fillAccent} fillOpacity="0.45" stroke={INK} strokeWidth={strokeW} strokeLinejoin="round" />
            {/* Spine & lines */}
            <line x1="90" y1="48" x2="90" y2="148" stroke={INK} strokeWidth={strokeW} />
            {[66, 84, 102, 120].map((y, i) => (
              <g key={i}>
                <line x1="36" y1={y} x2="78" y2={y} stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
                <line x1="102" y1={y} x2="144" y2={y} stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
              </g>
            ))}
            {/* Bookmark ribbon */}
            <polygon points="114,42 126,42 126,88 120,80 114,88" fill={S.accent} stroke={INK} strokeWidth="1.8" />
          </g>
        );

      case 'pen':
        return (
          <g transform="rotate(-32 90 90)">
            <rect x="76" y="28" width="28" height="96" rx="4" fill={fillAccent} stroke={INK} strokeWidth={strokeW} />
            <rect x="76" y="28" width="28" height="18" rx="4" fill={WARM} stroke={INK} strokeWidth="2.2" />
            <polygon points="76,124 104,124 90,156" fill="#FBEAD2" stroke={INK} strokeWidth={strokeW} strokeLinejoin="round" />
            <polygon points="85,144 95,144 90,156" fill={INK} />
          </g>
        );

      case 'magnifier': {
        const shiftX = Math.sin(time * 2.4) * 6 * hi;
        const shiftY = Math.cos(time * 2.4) * 4 * hi;
        return (
          <g transform={`translate(${shiftX} ${shiftY})`}>
            <line x1="112" y1="112" x2="152" y2="152" stroke={S.accent} strokeWidth="14" strokeLinecap="round" />
            <line x1="112" y1="112" x2="152" y2="152" stroke={INK} strokeWidth={strokeW} strokeLinecap="round" />
            <circle cx="78" cy="78" r="44" fill={BLUE_FILL} fillOpacity="0.55" stroke={INK} strokeWidth={strokeW + 1} />
            <circle cx="78" cy="78" r="34" fill="none" stroke={color} strokeWidth="2.5" strokeDasharray="8 6" />
            <path d="M 56 58 A 26 26 0 0 1 88 52" fill="none" stroke={PAPER} strokeWidth="4.5" strokeLinecap="round" />
          </g>
        );
      }

      case 'scanner': {
        const scanY = 48 + ((time * 55) % 84);
        return (
          <g>
            {/* Outer scanner arch/frame */}
            <rect x="26" y="28" width="128" height="128" rx="16" fill={PAPER} stroke={INK} strokeWidth={strokeW} />
            <rect x="42" y="44" width="96" height="96" rx="8" fill="#EFE7D4" stroke={INK} strokeWidth="2.2" />
            {/* Data rows inside scanner */}
            {[62, 82, 102, 122].map((y, idx) => (
              <g key={idx}>
                <rect
                  x="52"
                  y={y - 7}
                  width="76"
                  height="14"
                  rx="4"
                  fill={idx === 2 ? CORAL_FILL : TEAL_FILL}
                  stroke={INK}
                  strokeWidth="1.8"
                />
              </g>
            ))}
            {/* Active laser scan beam */}
            <line x1="34" y1={scanY} x2="146" y2={scanY} stroke={S.accent} strokeWidth="4.5" />
            <rect x="38" y={scanY - 8} width="104" height="16" fill={S.accent} fillOpacity="0.18" />
          </g>
        );
      }

      case 'scale-balance': {
        const tilt = (hi > 0.1 ? 10 : 5) * p;
        return (
          <g>
            {/* Base & pillar */}
            <polygon points="56,158 124,158 112,144 68,144" fill={fillAccent} stroke={INK} strokeWidth={strokeW} />
            <line x1="90" y1="44" x2="90" y2="144" stroke={INK} strokeWidth={strokeW + 1} strokeLinecap="round" />
            <circle cx="90" cy="44" r="8" fill={WARM} stroke={INK} strokeWidth={strokeW} />
            {/* Tilting beam & pans */}
            <g transform={`rotate(${tilt} 90 54)`}>
              <line x1="32" y1="54" x2="148" y2="54" stroke={INK} strokeWidth={strokeW + 0.5} strokeLinecap="round" />
              {/* Left pan */}
              <line x1="36" y1="54" x2="24" y2="104" stroke={INK} strokeWidth="2" />
              <line x1="36" y1="54" x2="48" y2="104" stroke={INK} strokeWidth="2" />
              <path d="M 16 104 Q 36 120 56 104 Z" fill={CORAL_FILL} stroke={INK} strokeWidth="2.5" />
              {/* Right pan */}
              <line x1="144" y1="54" x2="132" y2="104" stroke={INK} strokeWidth="2" />
              <line x1="144" y1="54" x2="156" y2="104" stroke={INK} strokeWidth="2" />
              <path d="M 124 104 Q 144 120 164 104 Z" fill={TEAL_FILL} stroke={INK} strokeWidth="2.5" />
            </g>
          </g>
        );
      }

      case 'clock': {
        const angle = p * 300;
        return (
          <g>
            <circle cx="90" cy="94" r="56" fill={PAPER} stroke={INK} strokeWidth={strokeW + 0.5} />
            <circle cx="90" cy="94" r="46" fill={fillAccent} fillOpacity="0.35" stroke={INK} strokeWidth="1.8" />
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map(deg => (
              <line
                key={deg}
                x1="90"
                y1="44"
                x2="90"
                y2={deg % 90 === 0 ? 52 : 48}
                stroke={INK}
                strokeWidth={deg % 90 === 0 ? 3 : 1.8}
                transform={`rotate(${deg} 90 94)`}
              />
            ))}
            <line x1="90" y1="94" x2="90" y2="66" stroke={INK} strokeWidth="4" strokeLinecap="round" transform={`rotate(${angle * 0.25} 90 94)`} />
            <line x1="90" y1="94" x2="90" y2="54" stroke={S.accent} strokeWidth="3.2" strokeLinecap="round" transform={`rotate(${angle} 90 94)`} />
            <circle cx="90" cy="94" r="5" fill={INK} />
          </g>
        );
      }

      case 'brain':
        return (
          <g>
            <path
              d="M 88 44 C 62 36 40 54 44 76 C 30 86 32 114 50 122 C 52 142 76 148 88 136 Z"
              fill={CORAL_FILL}
              stroke={INK}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            <path
              d="M 92 44 C 118 36 140 54 136 76 C 150 86 148 114 130 122 C 128 142 104 148 92 136 Z"
              fill={WARM}
              stroke={INK}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            <path d="M 60 74 Q 74 66 78 82 M 56 102 Q 72 96 78 110 M 120 74 Q 106 66 102 82 M 124 102 Q 108 96 102 110" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
            {/* Neural spark nodes */}
            {hi > 0.15 && (
              <g fill={S.accent}>
                <circle cx="32" cy="52" r="5" />
                <circle cx="148" cy="52" r="5" />
                <circle cx="90" cy="24" r="6" />
              </g>
            )}
          </g>
        );

      case 'lightbulb':
        return (
          <g>
            {/* Glow rays */}
            {[0, 45, 90, 135, 180, 225, 270, 315].map(deg => (
              <line
                key={deg}
                x1="90"
                y1="14"
                x2="90"
                y2="24"
                stroke={S.amber}
                strokeWidth="3.2"
                strokeLinecap="round"
                transform={`rotate(${deg} 90 76)`}
                opacity={0.4 + hi * 0.6}
              />
            ))}
            <path
              d="M 54 76 C 54 46 126 46 126 76 C 126 96 110 106 108 124 L 72 124 C 70 106 54 96 54 76 Z"
              fill={WARM}
              stroke={INK}
              strokeWidth={strokeW}
            />
            <path d="M 80 124 L 84 94 L 90 102 L 96 94 L 100 124" fill="none" stroke={S.accent} strokeWidth="2.5" />
            <rect x="72" y="124" width="36" height="12" rx="4" fill="#D5C7A9" stroke={INK} strokeWidth="2.5" />
            <rect x="76" y="136" width="28" height="10" rx="4" fill={INK} />
          </g>
        );

      case 'shield':
        return (
          <g>
            <path
              d="M 90 26 L 144 46 L 144 92 C 144 128 118 152 90 164 C 62 152 36 128 36 92 L 36 46 Z"
              fill={fillAccent}
              stroke={INK}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            <path d="M 68 94 L 84 110 L 116 74" fill="none" stroke={INK} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
          </g>
        );

      case 'target':
        return (
          <g>
            <circle cx="90" cy="94" r="56" fill={CORAL_FILL} stroke={INK} strokeWidth={strokeW} />
            <circle cx="90" cy="94" r="38" fill={PAPER} stroke={INK} strokeWidth="2.5" />
            <circle cx="90" cy="94" r="20" fill={S.accent} stroke={INK} strokeWidth="2.5" />
            <line x1="142" y1="42" x2="94" y2="90" stroke={INK} strokeWidth="4.5" strokeLinecap="round" />
            <polygon points="90,94 106,88 100,78" fill={INK} />
          </g>
        );

      case 'funnel':
        return (
          <g>
            <polygon points="28,38 152,38 104,104 104,154 76,154 76,104" fill={fillAccent} stroke={INK} strokeWidth={strokeW} strokeLinejoin="round" />
            <ellipse cx="90" cy="38" rx="62" ry="12" fill={WARM} stroke={INK} strokeWidth={strokeW} />
            <circle cx="72" cy="36" r="6" fill={S.accent} />
            <circle cx="94" cy="39" r="6" fill={S.teal} />
            <circle cx="112" cy="35" r="6" fill={S.blue} />
          </g>
        );

      case 'seedling-growth': {
        const stemH = 35 + 65 * p;
        return (
          <g>
            {/* Pot / soil */}
            <polygon points="54,124 126,124 116,162 64,162" fill={CORAL_FILL} stroke={INK} strokeWidth={strokeW} strokeLinejoin="round" />
            <rect x="48" y="114" width="84" height="12" rx="4" fill={S.accent} stroke={INK} strokeWidth="2.5" />
            {/* Growing stem & leaves */}
            <path d={`M 90 114 L 90 ${114 - stemH}`} fill="none" stroke={S.teal} strokeWidth="6" strokeLinecap="round" />
            <path
              d={`M 90 ${114 - stemH * 0.55} C 56 ${104 - stemH * 0.7} 52 ${76 - stemH * 0.5} 90 ${92 - stemH * 0.55}`}
              fill={TEAL_FILL}
              stroke={INK}
              strokeWidth="2.5"
            />
            <path
              d={`M 90 ${114 - stemH * 0.8} C 124 ${104 - stemH * 0.95} 128 ${76 - stemH * 0.75} 90 ${92 - stemH * 0.8}`}
              fill={TEAL_FILL}
              stroke={INK}
              strokeWidth="2.5"
            />
            <circle cx="90" cy={110 - stemH} r={8 + 6 * p} fill={WARM} stroke={INK} strokeWidth="2.5" />
          </g>
        );
      }

      case 'battery-meter': {
        const fillW = Math.max(10, 88 * p);
        return (
          <g>
            <rect x="30" y="56" width="110" height="68" rx="12" fill={PAPER} stroke={INK} strokeWidth={strokeW} />
            <rect x="140" y="74" width="12" height="32" rx="4" fill={INK} />
            <rect x="40" y="66" width={fillW} height="48" rx="6" fill={p > 0.8 ? S.accent : S.teal} stroke={INK} strokeWidth="2" />
          </g>
        );
      }

      case 'gear-system': {
        const rot = time * 45;
        return (
          <g>
            <g transform={`rotate(${rot} 74 86)`}>
              <circle cx="74" cy="86" r="34" fill={fillAccent} stroke={INK} strokeWidth={strokeW} strokeDasharray="14 8" />
              <circle cx="74" cy="86" r="14" fill={PAPER} stroke={INK} strokeWidth="2.5" />
            </g>
            <g transform={`rotate(${-rot * 1.2} 124 116)`}>
              <circle cx="124" cy="116" r="24" fill={WARM} stroke={INK} strokeWidth={strokeW} strokeDasharray="11 7" />
              <circle cx="124" cy="116" r="9" fill={PAPER} stroke={INK} strokeWidth="2.2" />
            </g>
          </g>
        );
      }

      case 'building':
        return (
          <g>
            <rect x="42" y="30" width="96" height="134" rx="6" fill={PAPER} stroke={INK} strokeWidth={strokeW} />
            <rect x="34" y="24" width="112" height="12" rx="4" fill={fillAccent} stroke={INK} strokeWidth="2.2" />
            {[48, 76, 104].map(y =>
              [56, 82, 108].map(x => (
                <rect key={`${x}-${y}`} x={x} y={y} width="16" height="18" rx="2" fill={BLUE_FILL} stroke={INK} strokeWidth="1.8" />
              )),
            )}
            <rect x="76" y="132" width="28" height="32" rx="3" fill={WARM} stroke={INK} strokeWidth="2.2" />
          </g>
        );

      case 'map':
        return (
          <g>
            <polygon points="26,46 68,32 112,46 154,32 154,142 112,156 68,142 26,156" fill={PAPER} stroke={INK} strokeWidth={strokeW} strokeLinejoin="round" />
            <line x1="68" y1="32" x2="68" y2="142" stroke={INK} strokeWidth="2" strokeDasharray="5 5" />
            <line x1="112" y1="46" x2="112" y2="156" stroke={INK} strokeWidth="2" strokeDasharray="5 5" />
            <path d="M 44 122 Q 78 68 132 76" fill="none" stroke={S.accent} strokeWidth="4" strokeDasharray="8 6" />
            <circle cx="132" cy="76" r="10" fill={S.accent} stroke={INK} strokeWidth="2.2" />
          </g>
        );

      case 'magnet':
        return (
          <g>
            <path
              d="M 48 44 L 48 98 C 48 132 132 132 132 98 L 132 44 L 108 44 L 108 96 C 108 112 72 112 72 96 L 72 44 Z"
              fill={CORAL_FILL}
              stroke={INK}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            <rect x="48" y="34" width="24" height="16" fill={BLUE_FILL} stroke={INK} strokeWidth="2.2" />
            <rect x="108" y="34" width="24" height="16" fill={BLUE_FILL} stroke={INK} strokeWidth="2.2" />
          </g>
        );

      case 'lock-key': {
        const unlocked = objectState === 'open';
        return (
          <g>
            <path
              d={unlocked ? 'M 64 78 L 64 46 C 64 24 116 24 116 46' : 'M 64 78 L 64 56 C 64 34 116 34 116 56 L 116 78'}
              fill="none"
              stroke={INK}
              strokeWidth={strokeW + 2}
              strokeLinecap="round"
            />
            <rect x="46" y="78" width="88" height="74" rx="12" fill={unlocked ? TEAL_FILL : WARM} stroke={INK} strokeWidth={strokeW} />
            <circle cx="90" cy="108" r="9" fill={INK} />
            <rect x="86" y="112" width="8" height="18" rx="3" fill={INK} />
          </g>
        );
      }

      case 'trash-bin':
        return (
          <g>
            <path d="M 42 54 L 138 54 L 126 156 L 54 156 Z" fill={CORAL_FILL} stroke={INK} strokeWidth={strokeW} strokeLinejoin="round" />
            <rect x="34" y="40" width="112" height="12" rx="5" fill={PAPER} stroke={INK} strokeWidth="2.5" />
            <rect x="74" y="28" width="32" height="12" rx="4" fill="none" stroke={INK} strokeWidth="2.5" />
            {[68, 90, 112].map(x => (
              <line key={x} x1={x} y1="72" x2={x} y2="138" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
            ))}
          </g>
        );

      default:
        return (
          <g>
            <path d="M 52 38 L 128 38 L 120 98 C 118 118 62 118 60 98 Z" fill={WARM} stroke={INK} strokeWidth={strokeW} />
            <rect x="78" y="114" width="24" height="26" fill={fillAccent} stroke={INK} strokeWidth="2.5" />
            <rect x="58" y="140" width="64" height="14" rx="5" fill={INK} />
          </g>
        );
    }
  };

  return (
    <svg width={width} height={height} viewBox="0 0 180 180" style={{display: 'block', overflow: 'visible'}}>
      {/* Grounded paper shadow & subtle focus halo (card-free by default; optional ring when framed/highlighted) */}
      <ellipse cx="90" cy="162" rx="46" ry="8" fill="rgba(34, 49, 43, 0.10)" />
      {(framed || hi > 0.15) && (
        <circle
          cx="90"
          cy="94"
          r={68 + hi * 6}
          fill={hi > 0.2 ? '#F6E2B3' : '#EFE6D2'}
          fillOpacity={hi > 0.2 ? 0.55 + hi * 0.25 : 0.35}
          stroke={hi > 0.2 ? color : '#D8CBB0'}
          strokeWidth={hi > 0.2 ? 3 : 1.5}
          strokeDasharray={hi > 0.2 ? 'none' : '6 6'}
        />
      )}
      {renderGraphic()}
      {badge && (() => {
        const bw = Math.max(72, Math.min(138, badge.length * 10 + 22));
        return (
          <g transform="translate(132 24)">
            <rect x={-bw / 2} y="-15" width={bw} height="28" rx="14" fill={color} stroke={INK} strokeWidth="2" />
            <text x="0" y="4" textAnchor="middle" fontSize="14.5" fontWeight="800" fill="#FFFDF8" fontFamily={S.font}>
              {badge}
            </text>
          </g>
        );
      })()}
      {value !== undefined && !badge && (
        <g transform="translate(138 28)">
          <rect x="-36" y="-16" width="72" height="30" rx="15" fill={WARM} stroke={INK} strokeWidth="2" />
          <text x="0" y="5" textAnchor="middle" fontSize="18" fontWeight="800" fill={INK} fontFamily={S.font}>
            {value}
          </text>
        </g>
      )}
    </svg>
  );
};

