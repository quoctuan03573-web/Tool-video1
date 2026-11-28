import type {AssetMetadata} from './assetRegistry.mjs';

export const CANONICAL_OBJECT_KINDS: string[];
export function resolveSemanticObjectKind(input?: string, fallback?: string): string;
export function suggestObjectsForNarration(text: string): string[];

export interface SemanticAssetSearchResult {
  matched: boolean;
  missing: boolean;
  query: string;
  bestMatch: {
    source: 'registry' | 'builtin';
    id: string;
    kind: string;
    score: number;
    asset?: AssetMetadata;
  } | null;
  candidates: {
    source: 'registry' | 'builtin';
    id: string;
    kind: string;
    score: number;
    asset?: AssetMetadata;
  }[];
  suggestedComposition: string[];
  creationSpec: {
    suggestedId: string;
    name: string;
    description: string;
    recommendedKind: 'svg';
    suggestedParts: string[];
  } | null;
}

export function searchSemanticAssets(
  query: string,
  options?: {registryAssets?: AssetMetadata[]; context?: string; role?: string},
): SemanticAssetSearchResult;
