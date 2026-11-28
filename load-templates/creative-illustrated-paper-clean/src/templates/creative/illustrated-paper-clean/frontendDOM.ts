import {assertSecondaryMotionDOM} from './secondaryMotionDOM';
import {assertSupportingVisibility} from './visibilityDOM';
/** Inspect registered UI after entrances settle, in the live scene only. */
function visibleOverflow(element:HTMLElement,frame:number){
 if(typeof element.getBoundingClientRect!=='function')return true;
 const box=element.getBoundingClientRect();
 const visit=(node:Element):boolean=>{const s=getComputedStyle(node);if(s.display==='none'||s.visibility==='hidden'||Number(s.opacity)<.01||Number(node.getAttribute('data-paper-reveal-end')??0)>frame)return false;const r=node.getBoundingClientRect();if(r.width>0&&r.height>0&&(r.left<box.left-2||r.right>box.right+2||r.top<box.top-2||r.bottom>box.bottom+2))return true;return [...node.children].some(visit);};
 return [...element.children].some(visit);
}
export function assertFrontendDOM(root:HTMLElement,frame=Infinity){
 if(Number.isFinite(frame))assertSecondaryMotionDOM(root,frame);
 for(const element of root.querySelectorAll<HTMLElement>('[data-paper-ui]')){
  let pending=false;for(let p:Element|null=element;p&&p!==root;p=p.parentElement)if(Number(p.getAttribute('data-paper-reveal-end')??0)>frame)pending=true;
  if(pending)continue;
  // Auto-height text may paint Vietnamese accents beyond its line box. Check
  // vertical allocation at its container, not harmless glyph ink overhang.
  if((element.scrollWidth-element.clientWidth>2||(element.dataset.paperUi!=='text'&&element.scrollHeight-element.clientHeight>2))&&visibleOverflow(element,frame))throw Error(`Frontend layout: ${element.dataset.paperUi} overflows. Reflow or split the scene; do not shrink/crop content.`);
  if(element.dataset.paperUi==='text'){
   const style=getComputedStyle(element);
   if(parseFloat(style.fontSize)<32||Number(style.opacity)!==1||style.filter!=='none')throw Error('Frontend layout: text must stay readable (>=32px), opaque and unblurred.');
  }
 }
 if(typeof root.getBoundingClientRect==='function')assertSupportingVisibility(root,frame);
 const canvas=root.closest<HTMLElement>('[data-paper-canvas]');if(!canvas)return;
 const c=canvas.getBoundingClientRect(),scale=c.width/1080;
 for(const shell of root.querySelectorAll<HTMLElement>('[data-paper-ui="content"]')){
  const r=shell.getBoundingClientRect(),x=(r.left-c.left)/scale,y=(r.top-c.top)/scale;
  if(Math.abs(x-72)>2||Math.abs(y-250)>2||Math.abs(r.width/scale-936)>2||Math.abs(r.height/scale-1230)>2)throw Error('Frontend layout: keep the body safe area x72/y250/w936/h1230; subtitles and opening use their own regions.');
 }
}

