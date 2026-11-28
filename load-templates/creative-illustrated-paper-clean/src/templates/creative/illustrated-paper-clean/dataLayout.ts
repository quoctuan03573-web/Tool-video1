export interface DataRect {x:number;y:number;width:number;height:number}
export interface DataLayoutSnapshot {
 id:string;width:number;height:number;overflowX?:number;overflowY?:number;
 cells?:{id:string;fontSize:number;overflowX:number;overflowY:number}[];
 columns?:{id:string;centers:number[];widths:number[]}[];
 rounds?:{id:string;width:number;height:number;dx?:number;dy?:number}[];
 labels?:{id:string;rect:DataRect}[];
 stretchedSvg?:boolean;nonUniformScale?:boolean;
}
/** Coordinates are unscaled composition pixels, measured after entrance settles. */
export function assertDataLayout(s:DataLayoutSnapshot){
 const fail=(reason:string):never=>{throw Error(`Data layout ${s.id}: ${reason}. Reflow/widen/split the data figure; never shrink, crop, stretch or disable the guard.`);};
 if(!s.id||!Number.isFinite(s.width)||!Number.isFinite(s.height)||s.width<=0||s.height<=0)fail('missing or empty data figure');
 if((s.overflowX??0)>2||(s.overflowY??0)>2)fail('content overflows its allocated figure');
 if(s.stretchedSvg)fail('preserveAspectRatio=none distorts data geometry');
 if(s.nonUniformScale)fail('nonuniform scaling stretches the data figure');
 for(const c of s.cells??[]){if(c.fontSize<32)fail(`${c.id} uses unreadably small text (<32px)`);if(c.overflowX>2||c.overflowY>2)fail(`${c.id} clips/overflows text`);}
 for(const c of s.columns??[]){if(c.centers.length>1&&Math.max(...c.centers)-Math.min(...c.centers)>2)fail(`column ${c.id} header/body centers differ`);if(c.widths.length>1&&Math.max(...c.widths)-Math.min(...c.widths)>2)fail(`column ${c.id} uses inconsistent widths`);}
 for(const mark of s.rounds??[]){if(mark.width<=0||mark.height<=0||Math.abs(mark.width-mark.height)>Math.max(1,Math.min(mark.width,mark.height)*.03))fail(`${mark.id} circular marker is stretched`);if(Math.abs(mark.dx??0)>2||Math.abs(mark.dy??0)>2)fail(`${mark.id} selection is off its cell center`);}
 const labels=s.labels??[];
 for(const label of labels){const r=label.rect;if(r.x< -2||r.y< -2||r.x+r.width>s.width+2||r.y+r.height>s.height+2)fail(`label ${label.id} extends outside the figure`);}
 for(let i=0;i<labels.length;i++)for(let j=i+1;j<labels.length;j++){
  const a=labels[i].rect,b=labels[j].rect;
  if(Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>2&&Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)>2)fail(`labels ${labels[i].id}/${labels[j].id} overlap`);
 }
}
