export type MotionCue=number|{phrase:string;occurrence?:number;edge?:'start'|'end';offset?:number};
export interface FilterReflowIntent {
  behavior:'filter-reflow';version:1;target:string;remove:string[];
  at?:MotionCue;duration?:number;inspectAt?:MotionCue;highlightAt?:MotionCue;
  removeAt?:MotionCue;reflowAt?:MotionCue;completeAt?:MotionCue;
  inspect?:boolean;highlight?:boolean;maxRows?:number;
}
export interface FilterProgram {
  version:1;phases:{inspect:number;highlight:number;remove:number;reflow:number;complete:number};
  tracks:{id:string;removed:boolean;keyframes:{at:number;rank:number;opacity:number}[]}[];
  finalIds:string[];page:number;pages:number;
}
export function compileFilterReflow<T>(scene:T):T;
export function filterRowState(visual:{filterReflow?:FilterProgram},time:number,id:string):{rank:number;opacity:number;lateral:number;removed:boolean}|null;
export function filterTableRows<T>(visual:{rows?:T[];filterReflow?:FilterProgram},time:number):{row:T;rank:number;opacity:number;lateral:number;removed:boolean}[];
