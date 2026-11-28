interface SupportingScene {id:string;startFrame:number;secondaryPlan?:{id:string;mode:string;startFrame:number}[]}
export function secondaryFamily(mode:string):string;
export interface DiversityReport {ok:boolean;full:{blocks:number;animatedBlocks:number;requiredFamilies:number;familyCounts:Record<string,number>;longestRuns:Record<string,number>};body:DiversityReport['full'];ordered:{sceneId:string;id:string;mode:string;family:string;at:number}[];violations:{scope:string;code:string;message:string}[]}
export function auditSecondaryDiversity(briefs:SupportingScene[]):DiversityReport;
export function assertSecondaryDiversity(briefs:SupportingScene[]):DiversityReport;
