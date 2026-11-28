import React,{useEffect,useState} from 'react';
import {delayRender,continueRender,cancelRender,useCurrentFrame} from 'remotion';

// Export-only wrapper. The original, fully verified template renders without alteration.
// In a plate, hide selected rows only AFTER their original entrance is complete.
export const NativeExportFrame:React.FC<{children:React.ReactNode;targets:any[];sceneId:string;capture?:boolean;captureEndpoint?:string}>=({children,targets,sceneId,capture=false,captureEndpoint})=>{
  const frame=useCurrentFrame();
  const [handle]=useState(()=>capture?delayRender('Capturing native row geometry'):null);
  const chosen=targets.filter(t=>t.sceneId===sceneId&&(!capture||frame===t.handoffFrame));
  const css=!capture?chosen.filter(t=>frame>=t.handoffFrame).map(t=>`[data-visual="${t.visualId}"] [data-object="${t.rowId}"]{visibility:hidden!important}`).join('\n'):'';
  useEffect(()=>{
    if(!capture)return;
    let stopped=false;
    const captureRows=async()=>{
      const canvas=document.querySelector('[data-chart-canvas]');
      if(!canvas)return false;
      const rows=chosen.map(t=>({target:t,element:canvas.querySelector(`[data-visual="${t.visualId}"] [data-object="${t.rowId}"]`) as SVGGElement|null}));
      if(rows.some(r=>!r.element))return false;
      const root=canvas.getBoundingClientRect(),sx=1080/root.width,sy=1920/root.height;
      const snapshots=[];
      for(const {target,element}of rows){
        const el=element!,matrix=el.getScreenCTM()!,bounds=el.getBoundingClientRect();
        const texts=[...el.querySelectorAll('text')].map((text,index)=>{
          const b=text.getBoundingClientRect(),style=getComputedStyle(text),lines=[...text.querySelectorAll('tspan')].map(s=>s.textContent??'');
          return {index,text:lines.length?lines.join('\n'):text.textContent,lines:lines.length?lines:[text.textContent],fontFamily:style.fontFamily,fontWeight:style.fontWeight,fontPx:parseFloat(style.fontSize),color:style.fill,box:{x:(b.x-root.x)*sx,y:(b.y-root.y)*sy,width:b.width*sx,height:b.height*sy}};
        });
        const raster=async(removeText:number[])=>{
          const clone=el.cloneNode(true) as SVGGElement;clone.removeAttribute('transform');clone.removeAttribute('opacity');
          [...clone.querySelectorAll('text')].forEach((text,index)=>{if(removeText.includes(index))text.remove();});
          const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920"><g transform="matrix(${matrix.a*sx} ${matrix.b*sy} ${matrix.c*sx} ${matrix.d*sy} ${(matrix.e-root.x)*sx} ${(matrix.f-root.y)*sy})">${new XMLSerializer().serializeToString(clone)}</g></svg>`;
          const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));
          try {const img=new Image();await new Promise<void>((resolve,reject)=>{img.onload=()=>resolve();img.onerror=()=>reject(Error('SVG rasterization failed'));img.src=url;});const c=document.createElement('canvas');c.width=1080;c.height=1920;const ctx=c.getContext('2d')!;ctx.drawImage(img,0,0);return c.toDataURL('image/png');}finally{URL.revokeObjectURL(url);}
        };
        const editable=texts.filter(t=>target.nativeText&&t.lines.length===1&&t.fontFamily.includes('Segoe UI')&&Number(t.fontWeight)===600&&t.fontPx>0);
        snapshots.push({...target,box:{x:(bounds.x-root.x)*sx,y:(bounds.y-root.y)*sy,width:bounds.width*sx,height:bounds.height*sy},texts,editableTextIndices:editable.map(t=>t.index),png:await raster(editable.map(t=>t.index)),fullPng:await raster([])});
      }
      if(!captureEndpoint?.startsWith('http://127.0.0.1:'))throw Error('Native capture requires a local receiver');
      const response=await fetch(captureEndpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sceneId,frame,rows:snapshots})});
      if(!response.ok)throw Error('Native capture receiver rejected the snapshot');
      if(!stopped&&handle!==null)continueRender(handle);return true;
    };
    let tries=0;const retry=async()=>{try{if(await captureRows())return;if(++tries>100)throw Error('Native capture did not find measured rows');if(!stopped)setTimeout(retry,50);}catch(error){cancelRender(error as Error);}};retry();
    return()=>{stopped=true;};
  },[capture,frame,sceneId]);
  return <>{children}{css&&<style>{css}</style>}</>;
};
