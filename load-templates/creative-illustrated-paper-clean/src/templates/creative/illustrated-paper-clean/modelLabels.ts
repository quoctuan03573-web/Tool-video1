export interface LabelNode {id:string;x:number;y:number}
export interface LabelLink {from:string;to:string;label?:string;labelX?:number;labelY?:number;labelWidth?:number;labelFontSize?:number}
export interface LabelBox {x:number;y:number;width:number;height:number;lines:string[];fontSize:number}
export const boxesOverlap=(a:{x:number;y:number;width:number;height:number},b:{x:number;y:number;width:number;height:number},gap=10)=>a.x<b.x+b.width+gap&&a.x+a.width+gap>b.x&&a.y<b.y+b.height+gap&&a.y+a.height+gap>b.y;
const wrap=(text:string,width:number,font:number)=>{
  const max=Math.max(1,Math.floor((width-20)/(font*.55))),lines:string[]=[];
  for(const word of text.normalize('NFC').trim().split(/\s+/)){
    if(Array.from(word).length>max)throw new Error('Model label has an unbroken word too wide for its box. Increase labelWidth.');
    const last=lines.length-1;
    if(last>=0&&Array.from(lines[last]+' '+word).length<=max)lines[last]+=' '+word;else lines.push(word);
  }
  return lines;
};
/** Stable final-state layout: labels never jump when another arrow appears. */
export function layoutModelLabels(nodes:LabelNode[],links:LabelLink[],width:number,height:number):(LabelBox|undefined)[]{
  const used:LabelBox[]=[],obstacles=nodes.map(n=>({x:n.x-100,y:n.y-74,width:200,height:148}));
  return links.map(link=>{
    if(!link.label)return undefined;
    const a=nodes.find(n=>n.id===link.from),b=nodes.find(n=>n.id===link.to);
    if(!a||!b)throw new Error('Model link references an unknown node.');
    const w=link.labelWidth??220,font=link.labelFontSize??36;
    if(![w,font,width,height].every(n=>Number.isFinite(n)&&n>0)||w<font*2)throw new Error('Invalid model label dimensions.');
    const lines=wrap(link.label,w,font),h=lines.length*font*1.25+12;
    const mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
    let preferred={x:mx,y:my};
    const outgoing=links.filter(l=>l.from===link.from&&l.label),incoming=links.filter(l=>l.to===link.to&&l.label);
    const siblings=outgoing.length>1?outgoing:incoming.length>1?incoming:[];
    if(siblings.length){
      const peers=siblings.map(l=>nodes.find(n=>n.id===(outgoing.length>1?l.to:l.from))!).filter(Boolean);
      const spreadX=Math.max(...peers.map(n=>n.x))-Math.min(...peers.map(n=>n.x));
      const spreadY=Math.max(...peers.map(n=>n.y))-Math.min(...peers.map(n=>n.y));
      const peer=outgoing.length>1?b:a;
      preferred=spreadX>=spreadY?{x:peer.x,y:my}:{x:mx,y:peer.y};
    }
    const explicit=link.labelX!==undefined||link.labelY!==undefined;
    if(explicit&&(!Number.isFinite(link.labelX)||!Number.isFinite(link.labelY)))throw new Error('Supply both labelX and labelY as finite coordinates.');
    const candidates=explicit?[{x:link.labelX!,y:link.labelY!}]:[preferred,{x:mx,y:my}];
    if(!explicit){
      const dx=b.x-a.x,dy=b.y-a.y,d=Math.max(1,Math.hypot(dx,dy));
      for(const t of [.5,.65,.35,.8,.2])for(const offset of [64,-64,110,-110,160,-160])candidates.push({x:a.x+dx*t-dy/d*offset,y:a.y+dy*t+dx/d*offset});
    }
    for(const c of candidates){
      const box={x:c.x-w/2,y:c.y-h/2,width:w,height:h,lines,fontSize:font};
      if(box.x<8||box.y<8||box.x+w>width-8||box.y+h>height-8)continue;
      if(obstacles.some(n=>boxesOverlap(box,n,8))||used.some(n=>boxesOverlap(box,n,12)))continue;
      used.push(box);return box;
    }
    throw new Error(`Cannot place model label "${link.label}" without overlap. Spread nodes, enlarge the model or supply labelX/labelY/labelWidth.`);
  });
}
import {regionStroke,type SketchStroke} from './sweep';
/** Same node/link/label geometry as ResearchModel, with no guessing contours. */
export function sketchStrokesForModel(nodes:LabelNode[],links:LabelLink[],width:number,height:number):SketchStroke[]{
  const labels=layoutModelLabels(nodes,links,width,height);
  const strokes:SketchStroke[]=nodes.map(n=>regionStroke(n.x-100,n.y-74,200,148));
  links.forEach((l,i)=>{
    const a=nodes.find(n=>n.id===l.from),b=nodes.find(n=>n.id===l.to);
    if(!a||!b)throw new Error('Unknown model node.');
    const d=Math.hypot(b.x-a.x,b.y-a.y);
    if(d<=180)throw new Error('Model nodes are too close.');
    const ux=(b.x-a.x)/d,uy=(b.y-a.y)/d,ex=b.x-ux*100,ey=b.y-uy*100;
    strokes.push({points:[{x:a.x+ux*100,y:a.y+uy*100},{x:ex,y:ey}],brushWidth:10});
    strokes.push({points:[{x:ex-ux*16-uy*8,y:ey-uy*16+ux*8},{x:ex,y:ey},{x:ex-ux*16+uy*8,y:ey-uy*16-ux*8}],brushWidth:10});
    const label=labels[i];if(label)strokes.push(regionStroke(label.x,label.y,label.width,label.height));
  });
  return strokes;
}
