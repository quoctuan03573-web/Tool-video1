export interface MotionIntent {behavior:'filter-reflow'|'compare-transform'|'group-classify'|'reveal-connect'|'object-to-data'|'focus-explain';version:1;target:string;at?:number|object;duration?:number;after?:number;[key:string]:any}
export const behaviorRegistry:Record<string,any>;
export function discoverBehaviors():{id:string;version:number;description:string}[];
export function routeMotion(input?:any):{path:string;missing:string[];modelCalls:number;reason:string};
export function compileMotionBehaviors<T>(scene:T):T;
export function classifyPosition(program:any,id:string,time:number,metrics:any):{x:number;y:number;progress:number};
export function focusCameraAt(cues:any,time:number):{zoom:number;x:number;y:number};

export {compileHandoffTrack,sampleHandoffTrack} from './continuous-quality.mjs';
