import type {SecondaryPlan} from './Choreography';
import type {GeneratedArtworkPlan} from './artwork-policy.mjs';
import {PAGE_TRANSITIONS,type PageTransition} from './transitionMotion';
export type {PageTransition} from './transitionMotion';
export const clamp = (value: number) => Math.max(0, Math.min(1, value));
export const phase = (frame: number, start: number, duration: number) => clamp((frame - start) / Math.max(1e-9, duration));
export type ContentKind = 'story' | 'model' | 'results' | 'process' | 'comparison' | 'tutorial' | 'service';
export type Relation = 'opening' | 'continuation' | 'new-chapter' | 'next-step' | 'previous-step' | 'contrast';
export function recommendTreatment(kind: ContentKind, relation: Relation): {transition: PageTransition; ideaMotion: string; reason: string} {
  const transition: PageTransition = relation === 'new-chapter' ? 'page-left' : relation === 'next-step' ? 'slide-up' : relation === 'previous-step' ? 'slide-down' : relation === 'contrast' ? 'wipe-left' : 'fade';
  const ideaMotion = {story: 'reveal', model: 'draw-links', results: 'spotlight-cell', process: 'advance-step', comparison: 'emphasize-side', tutorial: 'focus-real-screen', service: 'problem-to-outcome'}[kind];
  return {transition, ideaMotion, reason: `${relation}: ${kind}; movement follows the content relationship, not randomness`};
}

export interface WritingPose {line: number; x: number; y: number; lifted: boolean; opacity: number; lineProgress: number[]}
/** Width-weighted strokes with explicit pen-up travel between lines. */
export function writingPose(frame: number, widths: number[], start: number, duration: number, lineHeight: number, gapFrames = 8): WritingPose {
  const lengths = widths.map((width) => Math.max(1, width));
  if (!lengths.length || duration < 1 || !Number.isFinite(duration)) throw new Error('Writing needs lines and a positive duration.');
  const gap = lengths.length > 1 ? Math.min(Math.max(0, gapFrames), duration / (lengths.length * 3)) : 0;
  const strokeTime = duration - gap * (lengths.length - 1);
  const total = lengths.reduce((a, b) => a + b, 0);
  const t = frame - start;
  const reveals = lengths.map(() => 0);
  let cursor = 0;
  for (let i = 0; i < lengths.length; i++) {
    const writing = strokeTime * lengths[i] / total;
    reveals[i] = phase(t, cursor, writing);
    if (t < cursor + writing) return {line: i, x: lengths[i] * reveals[i], y: i * lineHeight, lifted: false, opacity: t < 0 ? 0 : 1, lineProgress: reveals};
    if (i < lengths.length - 1 && t < cursor + writing + gap) {
      const p = phase(t, cursor + writing, gap);
      // Move down into the interline gap before rewinding horizontally. The
      // pen never sweeps back across the already-visible letters.
      const rewind = phase(p,0.2,0.6);
      const travelY = p < 0.2 ? 0.5 * lineHeight * phase(p,0,0.2) : p > 0.8 ? lineHeight * (0.5+0.5*phase(p,0.8,0.2)) : lineHeight*0.5;
      return {line: i, x: lengths[i] * (1 - rewind), y: i * lineHeight + travelY, lifted: true, opacity: 1, lineProgress: reveals};
    }
    cursor += writing + gap;
  }
  const exit = phase(t, duration, 12);
  return {line: lengths.length - 1, x: lengths[lengths.length - 1] + exit * 100, y: (lengths.length - 1) * lineHeight + exit * 45, lifted: true, opacity: 1 - exit, lineProgress: lengths.map(() => 1)};
}

export interface OpeningPlan {
  mode:'supplied'|'ai-generated';
  reason:string;
  /** Required for the normal reference-style bitmap opening. */
  artworkStyle:'clean-colored-sketch'|'modern-portrait-sketch';
  assetPath:string;
  /** Separate opt-in: an image or paper style alone never requires a drawing hand. */
  sketchReason?:string;
}
export interface PortraitFocus {name:string;role:'main-subject'|'brief-mention'}
export interface SceneBrief {
  id: string; startFrame: number; durationFrames: number; contentKind: ContentKind;
  relation: Relation; layoutConcept: string; illustrationKey: string;
  transition: PageTransition; transitionFrames?:number; transitionReason: string; ideaMotion: string;
  numericEvidence?: 'provided' | 'illustrative'; continuesVisualFrom?: string; continuationReason?: string;
  openingPlan?:OpeningPlan;
  generatedArtwork?:GeneratedArtworkPlan;
  portraitFocus?:PortraitFocus;
  visualPlan?: {target:'text'|'chart'|'table'|'illustration'|'diagram';treatment:'sketch'|'ordinary';reason:string;assetKind?:'generated'|'real-capture'|'text-only'};
  secondaryPlan?:SecondaryPlan[]; secondaryOmissionReason?:string;
  emphasisPlan?: {text:string;kind:'highlight'|'underline'|'circle';reason:string;startFrame?:number}[];
  sketchReveal?: {enabled:boolean;importance:'primary'|'secondary';target:'chart'|'table'|'illustration'|'diagram';direction:SketchDirection;bands?:number;strokes?:SketchStroke[];startFrame:number;durationFrames:number;reason:string;repetitionReason?:string};
}
export function validateSceneBriefs(scenes: SceneBrief[], totalFrames: number): string[] {
  const warnings: string[] = [];
  let cursor = 0;
  const seen = new Set<string>();
  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i];
    if(s.portraitFocus&&(!['main-subject','brief-mention'].includes(s.portraitFocus.role)||!s.portraitFocus.name?.trim()))throw new Error(`portraitFocus needs a person name and main-subject/brief-mention role: ${s.id}`);
    if (!['story','model','results','process','comparison','tutorial','service'].includes(s.contentKind) || !['opening','continuation','new-chapter','next-step','previous-step','contrast'].includes(s.relation) || !PAGE_TRANSITIONS.includes(s.transition)) throw new Error(`Unknown content/transition type: ${s.id}`);
    if (seen.has(s.id)) throw new Error(`Duplicate scene ${s.id}`);
    seen.add(s.id);
    if (s.startFrame !== cursor || !Number.isInteger(s.durationFrames) || s.durationFrames < 1) throw new Error(`Invalid timing: ${s.id}`);
    if (![s.layoutConcept, s.illustrationKey, s.transitionReason, s.ideaMotion].every((value) => typeof value === 'string' && value.trim())) throw new Error(`Incomplete creative brief: ${s.id}`);
    if (s.contentKind === 'results' && !['provided','illustrative'].includes(s.numericEvidence ?? '')) throw new Error(`Results require an evidence declaration: ${s.id}`);
    if (s.continuesVisualFrom && !scenes.slice(0, i).some((previous) => previous.id === s.continuesVisualFrom)) throw new Error(`Unknown continuation: ${s.id}`);
    const sketch=s.sketchReveal;
    if(s.visualPlan){
      const plan=s.visualPlan;
      if(plan.assetKind!==undefined&&!['generated','real-capture','text-only'].includes(plan.assetKind))throw new Error(`Invalid visual asset kind: ${s.id}`);
      if(!['text','chart','table','illustration','diagram'].includes(plan.target)||!['sketch','ordinary'].includes(plan.treatment)||!plan.reason?.trim())throw new Error(`Invalid visual plan: ${s.id}`);
      if(plan.treatment==='sketch'&&(!sketch?.enabled||sketch.target!==plan.target))throw new Error(`Visual plan requires the selected sketch reveal: ${s.id}`);
      if(plan.treatment==='ordinary'&&sketch?.enabled)throw new Error(`Ordinary visual plan conflicts with sketch reveal: ${s.id}`);
    }
    if(s.emphasisPlan&&(s.emphasisPlan.length>1||s.emphasisPlan.some(e=>!e.text?.trim()||e.text.trim().split(/\s+/).length>8||!e.reason?.trim()||!['highlight','underline','circle'].includes(e.kind)||(e.startFrame!==undefined&&(!Number.isInteger(e.startFrame)||e.startFrame<0||e.startFrame>=s.durationFrames)))))throw new Error(`Choose at most one justified short emphasis per scene: ${s.id}`);
    if(sketch?.enabled){
      if(sketch.importance!=='primary'||!['chart','table','illustration','diagram'].includes(sketch.target)||!SKETCH_DIRECTIONS.includes(sketch.direction)||!Number.isFinite(sketch.startFrame)||!Number.isFinite(sketch.durationFrames)||sketch.startFrame<0||sketch.durationFrames<1||sketch.startFrame+sketch.durationFrames+12>s.durationFrames||!sketch.reason?.trim())throw new Error(`Sketch reveal must target a primary visual with valid timing and reason: ${s.id}`);
      if(sketch.bands!==undefined&&(!Number.isInteger(sketch.bands)||sketch.bands<1||sketch.bands>30))throw new Error(`Invalid sketch bands: ${s.id}`);
      if(sketch.direction==='custom')validateSketchStrokes(sketch.strokes??[]);
    }
    const prev = scenes[i - 1];
    if (prev && !s.continuesVisualFrom && (prev.illustrationKey === s.illustrationKey || prev.layoutConcept === s.layoutConcept)) warnings.push(`${s.id}: revise repeated illustration/layout or declare an intentional continuation`);
    else if (!s.continuesVisualFrom && scenes.slice(0,i).some((previous)=>previous.illustrationKey === s.illustrationKey)) warnings.push(`${s.id}: illustration already used; create another metaphor or declare why it continues`);
    cursor += s.durationFrames;
  }
  if (!scenes.length || cursor !== totalFrames) throw new Error('Scene durations must cover the full audio-derived timeline.');
  return warnings;
}
import {SKETCH_DIRECTIONS,validateSketchStrokes,type SketchDirection,type SketchStroke} from './sweep';
