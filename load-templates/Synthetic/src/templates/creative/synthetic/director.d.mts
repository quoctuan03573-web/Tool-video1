import type {ChartPlan} from './types';
import type {Fact, Primitive} from './storyTypes';

export function isDefaultEvidenceLabel(text: string): boolean;
export function duplicatesNarration(text: string, narration: string): boolean;
export function flattenPrimitives(nodes?: Primitive[]): Primitive[];
export function factValue(facts: Fact[], id: string): number;
export function formatFact(fact: Fact, value?: number): string;
export function auditAntiFakeMotion(scene: unknown): unknown[];
export function auditAssetCoverage(plan: ChartPlan, registryAssets?: unknown[]): unknown[];
export function auditStory(
  plan: ChartPlan,
  options?: {registryAssets?: unknown[]},
): {
  semanticReviewRequired: boolean;
  status: 'passed' | 'failed' | 'legacy';
  issues: {scene: string | null; code: string; message: string; severity: 'error' | 'warning'; target?: string}[];
  metrics: unknown[];
};
export function assertVisualStory(plan: ChartPlan, options?: {registryAssets?: unknown[]}): ReturnType<typeof auditStory>;

