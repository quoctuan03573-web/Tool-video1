import type {Item, Keyframe} from './types';

export interface MotionState {
  value: number;
  x: number;
  y: number;
  opacity: number;
  scale: number;
  rotate: number;
  highlight: number;
  rank: number;
  progress: number;
  visible: boolean;
  group?: string;
  previousGroup?: string;
  groupProgress: number;
}

export {progress, stateAt} from './timing.mjs';
export type AnimatedItem = Pick<
  Item,
  'at' | 'duration' | 'end' | 'value' | 'fromValue' | 'x' | 'y' | 'group' | 'keyframes' | 'ease'
> &
  Partial<Pick<Keyframe, 'opacity' | 'scale' | 'rotate' | 'highlight' | 'rank'>>;

