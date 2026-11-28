export const RMIF_PALETTE = {
  bg: '#F5F0DF',
  surface: '#FFF9EB',
  surfaceElevated: '#FFFDF7',
  ink: '#203239',
  inkAlt: '#1F2A30',
  muted: '#53676E',
  teal: '#126B67',
  tealSoft: 'rgba(18, 107, 103, 0.14)',
  honey: '#E5B548',
  honeySoft: 'rgba(229, 181, 72, 0.20)',
  blue: '#4D83AC',
  blueSoft: 'rgba(77, 131, 172, 0.15)',
  warning: '#CC7752',
  warningSoft: 'rgba(204, 119, 82, 0.16)',
  line: '#D4CDBB',
  lineStrong: '#B4AA92',
  subtitleText: '#203239',
  subtitleHighlight: '#006C65',
  subtitleHighlightBg: 'rgba(247, 215, 115, 0.78)',
  subtitlePlate: 'rgba(255, 249, 235, 0.94)',
} as const;

export const RMIF_FONTS = {
  heading: '"Times New Roman", "Merriweather", Georgia, serif',
  body: '"Be Vietnam Pro", "Segoe UI", sans-serif',
  mono: '"JetBrains Mono", "Consolas", monospace',
} as const;

export const RMIF_VARIABLE_STYLES = {
  independent: {fill: '#FFF9EB', stroke: '#147D78', badgeBg: '#147D78', badgeText: '#FFFDF7', tag: 'IV'},
  dependent: {fill: '#FEF7E6', stroke: '#E5B548', badgeBg: '#B8841E', badgeText: '#FFFDF7', tag: 'DV'},
  mediator: {fill: '#EFF5FA', stroke: '#4D83AC', badgeBg: '#4D83AC', badgeText: '#FFFDF7', tag: 'MED'},
  moderator: {fill: '#FCF1EC', stroke: '#CC7752', badgeBg: '#CC7752', badgeText: '#FFFDF7', tag: 'MOD'},
  control: {fill: '#F2EFE6', stroke: '#7B8A8F', badgeBg: '#53676E', badgeText: '#FFFDF7', tag: 'CTRL'},
  latent: {fill: '#FFF9EB', stroke: '#147D78', badgeBg: '#147D78', badgeText: '#FFFDF7', tag: 'LV'},
  indicator: {fill: '#FFFDF7', stroke: '#B4AA92', badgeBg: '#53676E', badgeText: '#FFFDF7', tag: 'IND'},
} as const;

export const theme = {
  bg: RMIF_PALETTE.bg,
  surface: RMIF_PALETTE.surface,
  primary: RMIF_PALETTE.teal,
  accent: RMIF_PALETTE.honey,
  secondary: RMIF_PALETTE.blue,
  warning: RMIF_PALETTE.warning,
  text: RMIF_PALETTE.ink,
  muted: RMIF_PALETTE.muted,
};
