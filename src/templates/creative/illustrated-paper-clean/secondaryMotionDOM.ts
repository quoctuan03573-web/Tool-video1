import {readableSecondaryPose,secondaryItemWindow,readableItemPose,GROUP_REVEALS,type RevealMode} from './Choreography';
export function assertSecondaryMotionDOM(root:HTMLElement,frame:number){
 for(const e of root.querySelectorAll<HTMLElement>('[data-paper-ui="card"],[data-paper-ui="text"]')){
  if(!e.closest('[data-paper-secondary],[data-paper-sketch-content],[data-paper-data-figure]'))throw Error('Supporting motion: unwrapped card/text. Wrap the real supporting group in IdeaReveal and register its id/timing; a main/title entrance does not animate notes.');
 }
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 for(let node=walker.nextNode();node;node=walker.nextNode()){
  const e=node.parentElement;if(!node.textContent?.trim()||!e||e.closest('svg,style,script,[data-paper-title-line],[data-paper-secondary],[data-paper-sketch-content],[data-paper-data-figure]'))continue;
  throw Error('Supporting motion: raw text outside title/main has no registered entrance. Wrap the supporting group in IdeaReveal, not a plain div.');
 }
 for(const e of root.querySelectorAll<HTMLElement>('[data-paper-secondary="text"]')){
  const start=Number(e.dataset.paperRevealStart),duration=Number(e.dataset.paperRevealDuration),mode=e.dataset.paperRevealMode as RevealMode;
  if(!Number.isFinite(start)||!Number.isFinite(duration)||duration<1||!mode)throw Error('Supporting motion: missing entrance geometry metadata. Use IdeaReveal.');
  const style=getComputedStyle(e),p=(frame-start)/duration;
  if(p<0){if(style.visibility!=='hidden')throw Error('Supporting motion: content is visible before its planned entrance.');continue;}
  const expected=readableSecondaryPose(mode,p),matrix=new DOMMatrixReadOnly(style.transform==='none'?undefined:style.transform),want=new DOMMatrixReadOnly(expected.transform??undefined);
  if(Math.abs(Number(style.opacity)-(expected.opacity??1))>.015||Math.abs(matrix.e-want.e)>.1||Math.abs(matrix.f-want.f)>.1)throw Error('Supporting motion: rendered entrance differs from its recipe; do not override opacity/transform or substitute an instant appearance.');
  if((GROUP_REVEALS as readonly string[]).includes(mode)){
   const items=Array.from(e.children).filter((child):child is HTMLElement=>child instanceof HTMLElement&&child.hasAttribute('data-paper-reveal-item'));
   if(items.length<2||mode==='label-first'&&items.length!==2)throw Error('Supporting motion: grouped recipe needs real items.');
   items.forEach((item,i)=>{const w=secondaryItemWindow(mode,i,items.length,duration),ip=(frame-start-w.offset)/w.duration,s=getComputedStyle(item),expected=readableItemPose(mode,ip,i),m=new DOMMatrixReadOnly(s.transform==='none'?undefined:s.transform),want=new DOMMatrixReadOnly(expected.transform??undefined);
    if(ip<0){if(s.visibility!=='hidden')throw Error('Supporting motion: item appears before its reading beat.');}
    else if(Math.abs(Number(s.opacity)-(expected.opacity??1))>.015||Math.abs(m.e-want.e)>.1||Math.abs(m.f-want.f)>.1)throw Error('Supporting motion: item entrance differs from its multi-phase recipe.');
   });
  }
  if(mode==='instant'&&((e.textContent?.trim().length??0)>40||e.querySelector('[data-paper-ui="card"],table')))throw Error('Supporting motion: a complete card/paragraph cannot use instant. Select an animated recipe.');
 }
}
