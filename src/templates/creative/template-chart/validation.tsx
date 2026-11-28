import React, {useLayoutEffect} from 'react';
import {cancelRender,useVideoConfig} from 'remotion';
import type {ChartScene} from './types';
import type {SceneLayout} from './sceneLayout';
import {wrapText} from './typography';
import {duplicatesNarration,isDefaultEvidenceLabel,flattenPrimitives} from './director.mjs';
export interface LayoutIssue {scene: string; time: number; component: string; kind: string; severity: 'error'; withText?:string; box: number[]}
function intersects(a: DOMRect, b: DOMRect, gap = 1) {
  return a.left < b.right-gap && b.left < a.right-gap && a.top < b.bottom-gap && b.top < a.bottom-gap;
}
export const LayoutValidation: React.FC<{scene: ChartScene; time: number; layout: SceneLayout; mode?: 'strict'|'report';storyVersion?:number;facts?:import('./storyTypes').Fact[]}> = ({scene,time,layout,mode='strict',storyVersion=1,facts=[]}) => {
  const {fps}=useVideoConfig();
  useLayoutEffect(() => {
    const issues: LayoutIssue[] = [];
    const canvas = document.querySelector('[data-chart-canvas]')!;
    if (!canvas) return;
    const bounds = canvas.getBoundingClientRect();
    const visible = (element: Element) => {
      let current: Element | null = element;
      if (element.closest('[data-chart-outgoing]')) return false;
      while (current && current !== canvas) {
        const style = getComputedStyle(current);
        if (Number(style.opacity) < .02 || style.visibility === 'hidden' || style.display === 'none') return false;
        current = current.parentElement;
      }
      return true;
    };
    const issue = (element: Element, kind: string) => {
      const b = element.getBoundingClientRect();
      issues.push({scene:scene.id,time,component:element.getAttribute('data-text') ?? element.getAttribute('data-object') ?? element.getAttribute('data-zone') ?? element.tagName,kind,severity:'error',box:[(b.x-bounds.x)*1080/bounds.width,(b.y-bounds.y)*1920/bounds.height,b.width*1080/bounds.width,b.height*1920/bounds.height]});
    };
    const zones = [...canvas.querySelectorAll('[data-zone]')].filter(visible);
    for (let i=0;i<zones.length;i++) for(let j=i+1;j<zones.length;j++) {
      if (intersects(zones[i].getBoundingClientRect(),zones[j].getBoundingClientRect())) issue(zones[j],'zone-overlap');
    }
    const allowPair=(a:Element,b:Element)=>{
      if(a===b||a.contains(b)||b.contains(a))return true;
      const explicit=(source:Element,target:Element)=>Boolean(source.getAttribute('data-overlap-reason')?.trim()&&source.getAttribute('data-overlap-with')?.split(/\s+/).includes(target.getAttribute('data-object')??''));
      return explicit(a,b)||explicit(b,a);
    };
    const objects = [...canvas.querySelectorAll('[data-object]')].filter(visible);
    for(let i=0;i<objects.length;i++) for(let j=i+1;j<objects.length;j++) {
      if(!allowPair(objects[i],objects[j]) && intersects(objects[i].getBoundingClientRect(),objects[j].getBoundingClientRect())) issue(objects[j],'object-overlap');
    }
    const rawCustomText=[...canvas.querySelectorAll('[data-custom-visual] *')].filter(element=>element instanceof HTMLElement&&visible(element)&&!element.closest('[data-text]')&&[...element.childNodes].some(node=>node.nodeType===3&&node.textContent?.trim()));
    for(const element of rawCustomText)issue(element,'unmeasured-custom-text');
    const texts = [...new Set([...canvas.querySelectorAll('[data-text], svg text'),...rawCustomText])].filter(e=>!e.closest('[data-numeric-reel]')).filter(visible);
    for(const element of texts) {
      const box=element.getBoundingClientRect();
      const zone=element.closest('[data-zone]')?.getBoundingClientRect();
      const owner=element.closest('[data-object]')?.getBoundingClientRect();
      if(owner&&(box.left<owner.left-2||box.right>owner.right+2||box.top<owner.top-2||box.bottom>owner.bottom+2))issue(element,'text-outside-object');
      const text=element.querySelector('tspan')?[...element.querySelectorAll('tspan')].map(t=>t.textContent).join(' '):element.textContent??'';
      if(!element.closest('[data-zone="subtitles"]')&&isDefaultEvidenceLabel(text))issue(element,'default-evidence-overlay');
      const numeric=[...text.matchAll(/[-+]?\d+(?:[.,]\d+)|[-+]?\d+\s*%/g)].map(m=>Number(m[0].replace('%','').replace(',','.').trim()));
      const freeText=element.closest('[data-free-stage],[data-custom-visual]');
      if(storyVersion>=2&&freeText&&Number.parseFloat(getComputedStyle(element).fontSize)<28)issue(element,'unreadable-text-size');
      if(storyVersion>=2&&freeText&&numeric.length&&!element.closest('[data-fact-ref]')&&!scene.director?.textExceptions?.some(e=>e.target===(element.getAttribute('data-text')??'')&&e.reason?.trim())&&numeric.some(n=>!facts.some(f=>Math.abs(f.value-n)<1e-8)))issue(element,'unsourced-numeric-label');
      if(storyVersion>=2&&duplicatesNarration(text,scene.narration?.text??'')&&!scene.director?.textExceptions?.some(e=>e.target===(element.getAttribute('data-text')??'')&&e.reason?.trim()))issue(element,'narration-as-visual');
      if (zone && (box.left < zone.left-2 || box.right > zone.right+2 || box.top < zone.top-2 || box.bottom > zone.bottom+2)) issue(element,'text-outside-region');
      if(box.left<bounds.left-1||box.right>bounds.right+1||box.top<bounds.top-1||box.bottom>bounds.bottom+1) issue(element,'outside-canvas');
      if(element instanceof HTMLElement && (element.scrollWidth>element.clientWidth+1)) issue(element,'text-overflow');
    }
    for(let i=0;i<texts.length;i++)for(let j=i+1;j<texts.length;j++) {
      const a=texts[i],b=texts[j];
      const ownerA=a.closest('[data-object]'),ownerB=b.closest('[data-object]');
      if(a.closest('[data-number-transition="interpolating"]')===b.closest('[data-number-transition="interpolating"]')&&a.closest('[data-number-transition="interpolating"]'))continue;
      if(a.contains(b)||b.contains(a)||ownerA&&ownerB&&allowPair(ownerA,ownerB)&&ownerA!==ownerB)continue;
      if(intersects(a.getBoundingClientRect(),b.getBoundingClientRect(),2)){issue(b,'text-overlap');issues[issues.length-1].withText=a.textContent??'';}
    }
    for(const label of [...canvas.querySelectorAll('[data-edge-label]')].filter(visible)){
      const box=label.getBoundingClientRect();
      for(const path of [...canvas.querySelectorAll('path[data-edge-path]')].filter(visible) as SVGPathElement[]){
        const matrix=path.getScreenCTM();if(!matrix)continue;
        const length=path.getTotalLength();
        if(Array.from({length:65},(_,i)=>path.getPointAtLength(length*i/64)).some(p=>{const q=new DOMPoint(p.x,p.y).matrixTransform(matrix);return q.x>box.left-2&&q.x<box.right+2&&q.y>box.top-2&&q.y<box.bottom+2;}))issue(label,'connector-through-label');
      }
    }
    for(const element of objects){
      const box=element.getBoundingClientRect(),zone=element.closest('[data-zone]')?.getBoundingClientRect();
      if(zone&&(box.left<zone.left-2||box.right>zone.right+2||box.top<zone.top-2||box.bottom>zone.bottom+2))issue(element,'object-outside-region');
    }
    if(storyVersion>=2){
      for(const zone of zones.filter(z=>z.getAttribute('data-zone')==='visual')){
        const visual=scene.visuals.find(v=>v.id===zone.getAttribute('data-visual'));
        if(!visual||!['composition','custom'].includes(visual.type))continue;
        const nodes=flattenPrimitives(visual.stage?.nodes);
        const first=visual.type==='custom'?visual.at:Math.min(Infinity,...nodes.filter(n=>!['text','label','group','container','mask'].includes(n.kind)).map(n=>n.at));
        const cueBoundary=nodes.some(n=>time>=n.at&&time-n.at<1.1/fps);
        if(time>first+.65&&!cueBoundary&&!scene.director?.textOnly&&![...zone.querySelectorAll('[data-graphic]')].some(visible))issue(zone,'missing-graphic-contract');
        if(visual.type==='custom')for(const graphic of zone.querySelectorAll('svg,img,canvas,video'))if(visible(graphic)&&!graphic.closest('[data-object]'))issue(graphic,'unbounded-custom-graphic');
      }
    }
    const objectStates=objects.map(element=>{const r=element.getBoundingClientRect();return {id:element.getAttribute('data-object'),box:[(r.x-bounds.x)*1080/bounds.width,(r.y-bounds.y)*1920/bounds.height,r.width*1080/bounds.width,r.height*1920/bounds.height],opacity:Number(getComputedStyle(element).opacity),transform:getComputedStyle(element).transform,value:element.querySelector('[data-number-value]')?.getAttribute('data-number-value')};});
    if(mode==='report' || issues.length) console.log('CHART_LAYOUT '+JSON.stringify({scene:scene.id,time,layout,objectStates,visualContent:{graphicCount:[...canvas.querySelectorAll('[data-graphic]')].filter(visible).length,visibleText:texts.map(e=>e.querySelector('tspan')?[...e.querySelectorAll('tspan')].map(t=>t.textContent).join(' '):e.textContent??'')},theory:(scene.theory??[]).map(block=>({...block,lines:wrapText(block.text,888,'theory').lines,box:layout.theory})),issues}));
    if(issues.length && mode==='strict') cancelRender(new Error('LAYOUT_VALIDATION '+JSON.stringify(issues)));
  },[scene,time,layout,mode,storyVersion,fps,facts]);
  return null;
};
