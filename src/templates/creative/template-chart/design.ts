import {PAPER_COLORS, PAPER_FONTS, PAPER_TYPE_SCALE} from '../illustrated-paper-clean/tokens';
import {chartPaper, CHART_SURFACE_TOKENS} from './paper';
export {CHART_SURFACE_TOKENS};
export const CHART_STYLE = {
  ...PAPER_COLORS,
  paper: chartPaper,
  ink: CHART_SURFACE_TOKENS.ink,
  surface: CHART_SURFACE_TOKENS.surfaceFill,
  border: CHART_SURFACE_TOKENS.borderSubtle,
  shadow: CHART_SURFACE_TOKENS.shadowSoft,
  colors: ['#287F79', '#BC623D', '#586CB3', '#AC668F', '#AA842D', '#5C885A'],
  captionFont: '"Times New Roman", Times, serif',
  font: PAPER_FONTS.body, safe: {left: 72, top: 250, width: 936, height: 1230},
  gap: 32, radius: 16, padding: 24,
};
export const TEXT = {
  title: {size: PAPER_TYPE_SCALE.headline[0], weight: 700, leading: 1.18},
  section: {size: 40, weight: 650, leading: 1.22},
  theory: {size: PAPER_TYPE_SCALE.label[0], weight: 500, leading: 1.3},
  label: {size: 32, weight: 600, leading: 1.2},
  value: {size: 36, weight: 700, leading: 1.2},
  caption: {size: 50, weight: 700, leading: 1.3},
  annotation: {size: 28, weight: 500, leading: 1.2},
} as const;
