import type {ChartPlan} from './types';

export function serializeFactsSnapshot(plan: ChartPlan): string;
export function applyDeterministicRepairPass(
  plan: ChartPlan,
  errors: {scene?: string | null; kind: string; component?: string; start?: number; end?: number}[],
): {
  repairedPlan: ChartPlan;
  actions: {scene: string; repair: string; newHeight?: number}[];
};

