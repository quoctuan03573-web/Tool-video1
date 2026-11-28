import type {ChartPlan} from './types';
import type {AnimatedItem, MotionState} from './motion';
export function progress(time: number, at?: number, duration?: number): number;
export function stateAt(item: AnimatedItem, time: number): MotionState;
export function validatePlan(plan: ChartPlan): ChartPlan;
export function resolvePlan(plan: unknown, timeline?: {words?: {word: string; start: number; end: number}[]; segments?: {text: string; start: number; end: number}[]}): ChartPlan & {timingEvidence: {precision: 'word' | 'segment' | 'manual'; warnings: string[]}};
