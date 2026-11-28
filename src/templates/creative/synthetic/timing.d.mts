import type {ChartPlan} from './types';
import type {MotionState, AnimatedItem} from './motion';

export function progress(time: number, at?: number, duration?: number): number;
export function stateAt(item: AnimatedItem, time: number): MotionState;
export function resolvePlan(plan: ChartPlan, timeline?: unknown): ChartPlan & {timingEvidence?: unknown};
export function validatePlan(plan: ChartPlan): boolean;

