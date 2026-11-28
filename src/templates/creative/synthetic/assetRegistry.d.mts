export interface AssetMetadata {
  id: string;
  name: string;
  description: string;
  kind: 'svg' | 'react-component' | 'raster-image';
  source: string;
  license: string;
  width: number;
  height: number;
  viewBox?: [number, number, number, number];
  style?: string;
  animatable?: boolean;
  parts?: string[];
  path?: string;
  version?: string;
  sha256?: string;
  tags?: string[];
  semanticRoles?: string[];
  createdAt?: string;
}

export interface AssetRegistryFile {
  schemaVersion: number;
  assets: AssetMetadata[];
}

export function computeAssetHash(content: string | Uint8Array): string;
export function loadRegistry(registryPath: string): AssetRegistryFile;
export function saveRegistry(registryPath: string, registry: AssetRegistryFile | AssetMetadata[]): AssetRegistryFile;
export function upsertAssetEntry(entries: AssetMetadata[], entry: AssetMetadata): AssetMetadata[];
export function findAssetById(entries: AssetMetadata[], id: string): AssetMetadata | null;
export function validateRasterAsset(
  filePath: string,
  metadata?: Partial<AssetMetadata>,
): {valid: boolean; issues: string[]; width: number; height: number; sha256?: string};

