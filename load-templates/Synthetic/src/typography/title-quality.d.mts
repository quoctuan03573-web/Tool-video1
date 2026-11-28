export interface TitleEmphasis {target:string;reason:string;role:string;start?:number;color?:string}
export function semanticGroups(text:string,protectedGroups?:string[]):Array<{text:string;start:number;end:number;protected:boolean}>;
export function resolveEmphasis(text:string,entries?:TitleEmphasis[]):Array<TitleEmphasis&{start:number;end:number}>;
export interface TitleLayout {text:string;lines:Array<{text:string;start:number;end:number;width:number}>;fontSize:number;lineHeight?:number;height?:number;emphasis:Array<TitleEmphasis&{start:number;end:number}>;status:string;reason?:string;measurement?:string}
export function layoutTitle(options:{text:string;measure:(text:string,size:number)=>number;width:number;fontSize?:number;minFontSize?:number;maxLines?:number;lineHeight?:number;protectedGroups?:string[];emphasis?:TitleEmphasis[]}):TitleLayout;
export function auditTitleObservation(o:any):{status:string;findings:Array<{rule:string;severity:string}>};
export const TITLE_QUALITY_VERSION:string;
export function titleRuns(line:{text:string;start:number;end:number},emphasis?:Array<TitleEmphasis&{start:number;end:number}>):Array<{text:string;start:number;end:number;emphasis?:TitleEmphasis}>;
export function collectTitleObservations(root?:Document|Element):any[];
