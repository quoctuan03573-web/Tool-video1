import type {CSSProperties} from 'react';
export const PAGE_TRANSITIONS=['fade','slide-up','slide-down','slide-left','slide-right','wipe-left','wipe-right','page-left','page-right','wipe-up','wipe-down','page-up','page-down','roll-up','roll-down','peel-top-right','peel-bottom-left'] as const;
export type PageTransition=typeof PAGE_TRANSITIONS[number];
export type PaperOverlayKind='page-left'|'page-right'|'page-up'|'page-down'|'roll-up'|'roll-down'|'peel-top-right'|'peel-bottom-left';
export const isPaperOverlay=(kind:string):kind is PaperOverlayKind=>kind.startsWith('page-')||kind.startsWith('roll-')||kind.startsWith('peel-');
export const transitionFamily=(kind:PageTransition)=>kind.startsWith('page-')?'page':kind.startsWith('roll-')?'roll':kind.startsWith('peel-')?'peel':kind.startsWith('slide-')?'slide':'wipe';
export function paperRelations(kind:PageTransition):readonly string[]{
  return kind.startsWith('page-')?['new-chapter','previous-step']:kind.startsWith('roll-')?['new-chapter','contrast']:['new-chapter','contrast','previous-step'];
}
const clamp=(p:number)=>Math.max(0,Math.min(1,p));
/** Stylized corner peel, clipping one diagonal half-plane of the outgoing sheet. */
export function peelPolygon(kind:'peel-top-right'|'peel-bottom-left',progress:number):string{
  const p=clamp(progress),threshold=kind==='peel-top-right'?100-200*p:-100+200*p;
  const input=[[0,0],[100,0],[100,100],[0,100]],out:number[][]=[];
  const side=(a:number[])=>kind==='peel-top-right'?threshold-a[0]+a[1]:a[0]-a[1]-threshold;
  for(let i=0;i<input.length;i++){
    const a=input[i],b=input[(i+1)%input.length],sa=side(a),sb=side(b);
    if(sa>=0)out.push(a);
    if((sa>=0)!==(sb>=0)){const t=sa/(sa-sb);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
  }
  return `polygon(${(out.length?out:[[0,0],[0,0],[0,0]]).map(([x,y])=>`${x}% ${y}%`).join(',')})`;
}
export function paperOverlayStyle(kind:PaperOverlayKind,progress:number):CSSProperties{
  const p=clamp(progress);
  if(kind==='page-left'||kind==='page-right')return {transformOrigin:kind==='page-left'?'left center':'right center',transform:`rotateY(${(kind==='page-left'?-1:1)*105*p}deg)`,backfaceVisibility:'hidden'};
  if(kind==='page-up'||kind==='page-down')return {transformOrigin:kind==='page-up'?'center top':'center bottom',transform:`rotateX(${(kind==='page-up'?1:-1)*105*p}deg)`,backfaceVisibility:'hidden'};
  if(kind==='roll-up')return {clipPath:`inset(0 0 ${100*p}% 0)`};
  if(kind==='roll-down')return {clipPath:`inset(${100*p}% 0 0 0)`};
  return {clipPath:peelPolygon(kind,p)};
}
