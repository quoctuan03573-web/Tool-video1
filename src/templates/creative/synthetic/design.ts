export const SYNTHETIC_PAPER_COLORS = {
  /** Modern warm ivory editorial base — bright, clean, tactile warm ivory (#F8F4E8) */
  paper: '#F8F4E8',
  paperLight: '#FCF9F1',
  paperDeep: '#EFE8D6',
  paperCard: '#FDFBF6',
  paperBorder: '#DED4BE',
  surfaceShadow: '0 8px 24px rgba(32, 50, 57, 0.055)',
  gridLine: 'rgba(32, 50, 57, 0.032)',
  gridMajor: 'rgba(32, 50, 57, 0.058)',
  ink: '#203239',
  muted: '#55656A',
  accent: '#BC623D',
  teal: '#17665D',
  amber: '#B86B14',
  blue: '#4365B0',
  plum: '#7C549E',
  olive: '#4E7D52',
  highlight: '#F3D99B',
} as const;

/** Unified visual tokens applied across built-in objects, dynamic SVG assets, and custom diagrams */
export const SYNTHETIC_ILLUSTRATION_TOKENS = {
  ink: '#22312B',
  strokeWidth: 2.8,
  thinStroke: 2.0,
  outline: '#22312B',
  shadow: 'rgba(34, 49, 43, 0.11)',
  fills: {
    paper: '#FBF7EC',
    warm: '#F3D99B',
    teal: '#CBEAD6',
    blue: '#D7E8F7',
    coral: '#F7C9B5',
    plum: '#E3D4F5',
    soft: '#EFE7D4',
  },
} as const;

export const SYNTHETIC_SURFACE_PALETTES = {
  plain: [{background: '#FBF7EC', border: '#C5B89B'}],
  soft: [{background: '#EFE7D4', border: '#C5B89B'}],
  info: [
    {background: '#D7E8F7', border: '#5582AC'},
    {background: '#CFECEB', border: '#438983'},
    {background: '#E0DAF7', border: '#6E63A8'},
  ],
  note: [
    {background: '#F9E3A6', border: '#B5893D'},
    {background: '#F7D8BA', border: '#B87648'},
  ],
  warning: [
    {background: '#F9D6AD', border: '#B87339'},
    {background: '#F7C9B5', border: '#B85F3D'},
  ],
  danger: [
    {background: '#F7C8C2', border: '#B8544B'},
    {background: '#F4CECE', border: '#A84E58'},
  ],
  success: [
    {background: '#CBEAD6', border: '#4E8F6E'},
    {background: '#D5EBC0', border: '#5E8C4A'},
  ],
  quote: [{background: '#E3D4F5', border: '#876AA8'}],
  data: [
    {background: '#C8EAE3', border: '#498D84'},
    {background: '#D2E4F5', border: '#547FA8'},
  ],
} as const;

export type SyntheticSurfaceTone = keyof typeof SYNTHETIC_SURFACE_PALETTES;

export function selectSyntheticSurface(tone: SyntheticSurfaceTone = 'plain', seed = '') {
  const list = SYNTHETIC_SURFACE_PALETTES[tone] ?? SYNTHETIC_SURFACE_PALETTES.plain;
  let hash = 2166136261;
  for (const ch of seed) {
    hash ^= ch.codePointAt(0)!;
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return list[seed ? hash % list.length : 0];
}

export const SYNTHETIC_STYLE = {
  ...SYNTHETIC_PAPER_COLORS,
  illustration: SYNTHETIC_ILLUSTRATION_TOKENS,
  colors: ['#1E7A72', '#BC623D', '#4365B0', '#805AA5', '#B86B14', '#4E7D52'],
  titleFontFamily: '"Times New Roman", "Liberation Serif", "Nimbus Roman", serif',
  font: '"Segoe UI", Arial, sans-serif',
  handFont: '"Segoe Print", "Segoe UI", Arial, sans-serif',
  captionFont: '"Segoe UI", "Times New Roman", Arial, sans-serif',
  safe: {left: 72, top: 230, width: 936, height: 1250},
  fullSafe: {left: 72, top: 110, width: 936, height: 1370},
  gap: 28,
  radius: 18,
  padding: 24,
} as const;

export const TEXT = {
  title: {size: 56, weight: 700, leading: 1.18},
  section: {size: 38, weight: 650, leading: 1.22},
  theory: {size: 34, weight: 500, leading: 1.3},
  label: {size: 30, weight: 600, leading: 1.2},
  value: {size: 36, weight: 700, leading: 1.2},
  caption: {size: 48, weight: 800, leading: 1.24},
  annotation: {size: 28, weight: 600, leading: 1.2},
} as const;
