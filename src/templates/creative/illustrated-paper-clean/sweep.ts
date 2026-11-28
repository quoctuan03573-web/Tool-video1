const clamp=(value:number)=>Math.max(0,Math.min(1,value));
export const SKETCH_DIRECTIONS = ['horizontal','diagonal','left-to-right','right-to-left','top-to-bottom','bottom-to-top','rows','columns','bars-up','curve','arc','zigzag','sides-left-first','sides-right-first','custom'] as const;
export type SketchDirection = typeof SKETCH_DIRECTIONS[number];
export interface SweepPoint {x:number;y:number}
export interface SketchStroke {points:SweepPoint[];brushWidth?:number;clip?:{x:number;y:number;width:number;height:number}}
/** Clipped wide stroke: nearby rows/columns remain hidden. */
export function regionStroke(x:number,y:number,width:number,height:number,axis:'horizontal'|'vertical'='horizontal',reverse=false):SketchStroke {
  if(![x,y,width,height].every(Number.isFinite)||width<=0||height<=0)throw new Error('Invalid region coordinates.');
  const points=axis==='horizontal'?[{x,y:y+height/2},{x:x+width,y:y+height/2}]:[{x:x+width/2,y},{x:x+width/2,y:y+height}];
  return {points:reverse?points.reverse():points,brushWidth:(axis==='horizontal'?height:width)+2,clip:{x,y,width,height}};
}
const strokeLength=(points:SweepPoint[])=>points.slice(1).reduce((sum,p,i)=>sum+Math.hypot(p.x-points[i].x,p.y-points[i].y),0);
export function validateSketchStrokes(strokes:SketchStroke[]):void {
  if(!strokes.length||strokes.length>100)throw new Error('Sketch needs 1–100 strokes.');
  for(const s of strokes){
    if(s.points.length<2||s.points.length>1000||!s.points.every(p=>[p.x,p.y].every(Number.isFinite))||strokeLength(s.points)<=0)throw new Error('Each sketch stroke needs a finite, nonzero path.');
    if(s.brushWidth!==undefined&&(!Number.isFinite(s.brushWidth)||s.brushWidth<=0))throw new Error('Invalid stroke brush width.');
    if(s.clip&&(![s.clip.x,s.clip.y,s.clip.width,s.clip.height].every(Number.isFinite)||s.clip.width<=0||s.clip.height<=0))throw new Error('Invalid stroke clip.');
  }
}
export function makeSketchStrokes(width:number,height:number,brushWidth:number,direction:SketchDirection,bands=3,custom?:SketchStroke[]):SketchStroke[] {
  if(![width,height,brushWidth].every(n=>Number.isFinite(n)&&n>0))throw new Error('Sketch reveal needs positive dimensions.');
  if(!SKETCH_DIRECTIONS.includes(direction))throw new Error('Unsupported sketch direction.');
  if(direction==='custom'){validateSketchStrokes(custom??[]);return custom!;}
  if(!Number.isInteger(bands)||bands<1||bands>30)throw new Error('Sketch bands must be an integer from 1 to 30.');
  if(['rows','columns','bars-up','sides-left-first','sides-right-first'].includes(direction)){
    const vertical=direction!=='rows',count=direction.startsWith('sides-')?2:bands;
    const strokes=Array.from({length:count},(_,i)=>vertical?regionStroke(i*width/count,0,width/count,height,'vertical',direction==='bars-up'):regionStroke(0,i*height/count,width,height/count));
    return direction==='sides-right-first'?strokes.reverse():strokes;
  }
  if(['left-to-right','right-to-left','top-to-bottom','bottom-to-top','curve','arc'].includes(direction)){
    const vertical=direction==='top-to-bottom'||direction==='bottom-to-top',w=vertical?height:width,h=vertical?width:height;
    const step=brushWidth*0.65,rows=Math.ceil(h/step);
    if(rows>99)throw new Error('Sketch brush is too small; use broad strokes.');
    const strokes=Array.from({length:rows+1},(_,row)=>{
      const base=Math.min(h,row*step),curved=direction==='curve'||direction==='arc',samples=curved?40:1;
      return {points:Array.from({length:samples+1},(_,j)=>{
        const t=j/samples,x=w*t,bend=direction==='curve'?Math.sin(t*Math.PI*2)*step*0.18:direction==='arc'?Math.sin(t*Math.PI)*step*0.22:0;
        const y=Math.max(0,Math.min(h,base+bend));
        return vertical?{x:y,y:direction==='bottom-to-top'?height-x:x}:{x:direction==='right-to-left'?width-x:x,y};
      })};
    });
    return strokes;
  }
  if(direction==='zigzag'){
    const step=brushWidth*0.6,rows=Math.ceil(height/step);
    if(rows>99)throw new Error('Sketch brush is too small; use broad strokes.');
    const points:SweepPoint[]=[{x:0,y:0}];
    for(let i=0;i<=rows;i++){
      const y=Math.min(height,i*step),right=i%2===0;
      points.push({x:width/2,y:Math.min(height,y+step*0.3)},{x:right?width:0,y});
      if(i<rows)points.push({x:right?width:0,y:Math.min(height,(i+1)*step)});
    }
    return [{points}];
  }
  return [{points:makeSweep(width,height,brushWidth,direction)}];
}
/** Drawing and pen-up travel share one deterministic clock. No reveal during lifts. */
export function sketchPose(strokes:SketchStroke[],progress:number){
  const p=clamp(progress),reveals=strokes.map(()=>0),gap=strokes.length>1?Math.min(0.025,0.2/(strokes.length-1)):0;
  if(p>=1)return {tip:sweepPosition(strokes[strokes.length-1].points,1),lifted:true,reveals:strokes.map(()=>1)};
  const lengths=strokes.map(s=>strokeLength(s.points)),total=lengths.reduce((a,b)=>a+b,0),drawing=1-gap*(strokes.length-1);
  let cursor=0;
  for(let i=0;i<strokes.length;i++){
    const duration=drawing*lengths[i]/total;
    reveals[i]=clamp((p-cursor)/duration);
    if(p<cursor+duration)return {tip:sweepPosition(strokes[i].points,reveals[i]),lifted:false,reveals};
    if(i<strokes.length-1&&p<cursor+duration+gap){
      const t=(p-cursor-duration)/gap,a=sweepPosition(strokes[i].points,1),b=strokes[i+1].points[0];
      return {tip:{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t},lifted:true,reveals};
    }
    cursor+=duration+gap;
  }
  return {tip:sweepPosition(strokes[strokes.length-1].points,1),lifted:true,reveals:strokes.map(()=>1)};
}
export function makeSweep(width:number,height:number,brushWidth:number,direction:SketchDirection):SweepPoint[] {
  if (![width,height,brushWidth].every(n=>Number.isFinite(n)&&n>0) || !['horizontal','diagonal'].includes(direction)) throw new Error('Sketch reveal needs positive dimensions and a supported direction.');
  const points:SweepPoint[]=[{x:0,y:0}];
  const step=brushWidth*(direction==='diagonal'?0.4:0.8);
  const rows=Math.ceil(height/step);
  if(rows>100)throw new Error('Sketch brush is too small; use broad strokes for the main visual.');
  if(direction==='horizontal') {
    for(let i=0;i<=rows;i++) {
      const y=Math.min(height,i*step);
      const startX=i%2?width:0,endX=i%2?0:width;
      if(i>0)points.push({x:startX,y});
      points.push({x:endX,y});
    }
  } else {
    for(let i=1;i<=rows+2;i++)points.push({x:i%2?width:0,y:Math.min(height,i*step)});
  }
  return points;
}
export function sweepPosition(points:SweepPoint[],progress:number):SweepPoint {
  if(points.length<2)throw new Error('Sweep path needs at least two points.');
  const lengths=points.slice(1).map((p,i)=>Math.hypot(p.x-points[i].x,p.y-points[i].y));
  let distance=lengths.reduce((a,b)=>a+b,0)*clamp(progress);
  for(let i=0;i<lengths.length;i++){
    if(distance<=lengths[i]&&lengths[i]>0){const p=distance/lengths[i];return {x:points[i].x+(points[i+1].x-points[i].x)*p,y:points[i].y+(points[i+1].y-points[i].y)*p};}
    distance-=lengths[i];
  }
  return points[points.length-1];
}
