import type {AssetMetadata} from './assetRegistry.mjs';

export interface AnalyzedNarrationSegment {
  index: number;
  id: string;
  text: string;
  start: number | null;
  end: number | null;
  wordCount: number;
  intent: string;
  preferredVisualTypes: string[];
  preferredInteractions: string[];
  mentionedEntities: string[];
  mentionedNumbers: string[];
  linkedFactIds: string[];
  alignedWordsSample: unknown[];
}

export function analyzeNarration(
  scriptBlocks?: {id?: string; text?: string}[],
  timeline?: unknown,
  sourceFacts?: {id: string; label: string; value: number}[],
): AnalyzedNarrationSegment[];

export function proposeVisualConcepts(
  analyzedBlocks: AnalyzedNarrationSegment[],
  registryAssets?: AssetMetadata[],
): {
  proposals: unknown[];
  missingAssets: {
    sceneIndex: number;
    blockId: string;
    query: string;
    suggestedId: string;
    name: string;
    description: string;
    recommendedKind: 'svg';
    suggestedParts: string[];
  }[];
};

export function generateCreativeDirectorBrief(
  scriptBlocks: {id?: string; text?: string}[],
  timeline: unknown,
  sourceFacts: {id: string; label: string; value: number}[],
  registryAssets?: AssetMetadata[],
): {
  schemaVersion: number;
  engine: string;
  summary: {totalBlocks: number; intentsDetected: string[]; missingAssetCount: number};
  analyzedSegments: AnalyzedNarrationSegment[];
  visualProposals: unknown[];
  missingAssets: unknown[];
};

