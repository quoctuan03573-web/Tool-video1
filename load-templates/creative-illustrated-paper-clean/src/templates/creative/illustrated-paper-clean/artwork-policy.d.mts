export interface GeneratedArtworkPlan {
  subject:'concept'|'portrait'|'environment';
  style:'clean-colored-sketch'|'modern-portrait-sketch'|'modern-data-sketch'|'future-data-sketch'|'clean-editorial'|'naturalistic'|'user-requested';
  purpose:string;
  whySimplerInsufficient:string;
  requestedStyle?:string;
  visualConcept?:string;
}
export function requiresRealSource(subject:unknown):boolean;
export const OPENING_SKETCH_STYLES:readonly string[];
export function assertGeneratedArtwork(plan:unknown):asserts plan is GeneratedArtworkPlan;
