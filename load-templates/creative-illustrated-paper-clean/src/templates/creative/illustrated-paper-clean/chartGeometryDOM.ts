/** Screen-space segment/rectangle intersection: no diagonal bounding-box guesses. */
export function segmentHitsRect(a:{x:number;y:number},b:{x:number;y:number},r:{left:number;right:number;top:number;bottom:number},padding=0){
 let lo=0,hi=1;const dx=b.x-a.x,dy=b.y-a.y;
 for(const [v,d,min,max] of [[a.x,dx,r.left-padding,r.right+padding],[a.y,dy,r.top-padding,r.bottom+padding]]){
  if(Math.abs(d)<1e-9){if(v<min||v>max)return false;continue;}
  let t0=(min-v)/d,t1=(max-v)/d;if(t0>t1)[t0,t1]=[t1,t0];lo=Math.max(lo,t0);hi=Math.min(hi,t1);if(lo>hi)return false;
 }
 return true;
}
/** Native chart text must have real space, never a backing patch over data. */
export function assertChartLabelsDOM(figure:HTMLElement,scale=1){
 const texts=[...figure.querySelectorAll<SVGTextElement>('svg text')].filter(t=>getComputedStyle(t).visibility!=='hidden'&&getComputedStyle(t).display!=='none');
 for(const text of texts){
  const r=text.getBoundingClientRect(),svg=text.ownerSVGElement;if(!svg)continue;
  const outer=svg.getBoundingClientRect(),gap=4*scale;
  if(r.left<outer.left-gap||r.right>outer.right+gap||r.top<outer.top-gap||r.bottom>outer.bottom+gap)throw Error(`Chart label "${text.textContent?.trim()}" is clipped by its SVG. Reserve a legend band and axis margins.`);
  for(const mark of svg.querySelectorAll<SVGGeometryElement>('path,line,polyline,polygon,circle,ellipse')){
   if(mark.closest('defs,clipPath,mask,[data-paper-entrance-decoration]'))continue;
   const style=getComputedStyle(mark);if(style.display==='none'||style.visibility==='hidden'||Number(style.opacity)<.01||(style.stroke==='none'&&style.fill==='none'))continue;
   const box=mark.getBoundingClientRect(),pad=8*scale+parseFloat(style.strokeWidth||'0')*scale/2;
   if(box.right+pad<r.left||box.left-pad>r.right||box.bottom+pad<r.top||box.top-pad>r.bottom)continue;
   const matrix=mark.getScreenCTM();if(!matrix)continue;
   const length=mark.getTotalLength(),steps=Math.max(1,Math.ceil(length/3));
   let previous=mark.getPointAtLength(0).matrixTransform(matrix);
   for(let i=1;i<=steps;i++){
    const next=mark.getPointAtLength(length*i/steps).matrixTransform(matrix);
    if(segmentHitsRect(previous,next,r,pad))throw Error(`Chart label "${text.textContent?.trim()}" crosses a plotted stroke/marker. Move the label into a separate HTML legend or enlarge/reflow the plot; do not cover data with a white patch.`);
    previous=next;
   }
  }
 }
}
