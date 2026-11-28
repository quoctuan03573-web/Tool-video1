export const MOTION_QUALITY_VERSION:string;
export const BOUNDARY_KINDS:string[];
export function smooth(x:number):number;
export interface ScalarEvent {start:number;end:number;to:number;id?:string}
export function compileHandoffTrack(initial:number,events?:ScalarEvent[]):any;
export function sampleHandoffTrack(track:any,t:number):{value:number;velocity:number};
export function motionValue(initial:number,events:ScalarEvent[],t:number):number;
export function cueWeight(cue:{start:number;end:number}|null,t:number,fade?:number):number;
export function contentHandoff<T extends {start:number}>(cues:T[],t:number,duration?:number):{current:T|null;previous:T|null;index:number;progress:number;localTime:number};
export function titleMotion(kind:string,time:number,wordIndex?:number):{reveal:number;translateY:number;underline:number;badgeScale:number;emphasis:number};
export function selectStableSubtitle<T extends {start:number;end:number}>(segments:T[],t:number,holdGap?:number):T|null;
export function classifyBoundaries(input:any):any[];
export function directVisualIntent(input?:any):any;
export function motionQualityCapabilities(mode?:string):any;
export function compilePersistentWorkspace(plan:any):any;
export function evaluatePersistentWorkspace(compiled:any,time:number):any[];
export function workspaceCheckpoint(plan:any,start:number,end:number):any;
