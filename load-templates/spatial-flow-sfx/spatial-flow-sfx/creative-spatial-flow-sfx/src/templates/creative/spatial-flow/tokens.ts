import {loadFont} from '@remotion/google-fonts/BeVietnamPro';

export const {fontFamily: SPATIAL_FLOW_FONT} = loadFont('normal', {
  weights: ['400', '500', '600', '700', '800', '900'],
  subsets: ['latin', 'vietnamese'],
});

export const SPATIAL_FLOW_COLORS = {
  background: '#070A14',
  backgroundRaised: '#10162A',
  text: '#F7F8FF',
  muted: '#AAB3CE',
  cyan: '#60EFFF',
  violet: '#A78BFA',
  amber: '#FFCA6A',
  rose: '#FF6B9A',
  lime: '#B9F36B',
} as const;
