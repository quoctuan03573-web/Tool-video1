import type {ChartPlan} from './types';
import type {SubtitleWord} from './subtitles.mjs';

export function measureRhythm(plan: ChartPlan, words?: SubtitleWord[]): unknown[];
export function assertRhythm(report: unknown[]): unknown[];

