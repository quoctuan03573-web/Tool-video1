import type {ChartPlan} from './types';
import type {Fact, Primitive} from './storyTypes';
export interface StoryIssue {scene?: string; code:string; message:string; severity:'error'|'warning'; target?:string}
export interface StoryAudit {status:'legacy'|'passed'|'failed';issues:StoryIssue[];metrics:unknown[]}
export function isDefaultEvidenceLabel(text:string):boolean;
export function duplicatesNarration(text:string,narration:string):boolean;
export function flattenPrimitives(nodes?:Primitive[]):Primitive[];
export function factValue(facts:Fact[],id:string):number;
export function formatFact(fact:Fact,value?:number):string;
export function auditStory(plan:ChartPlan):StoryAudit;
export function assertVisualStory(plan:ChartPlan):StoryAudit;
