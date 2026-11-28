const transparent=(color:string)=>color==='transparent'||/rgba\([^)]*,\s*0(?:\.0+)?\s*\)/.test(color);
const visible=(element:Element,stop:Element)=>{for(let p:Element|null=element;p&&p!==stop;p=p.parentElement){const s=getComputedStyle(p);if(s.display==='none'||s.visibility==='hidden'||Number(s.opacity)<.01)return false;}return true;};
export function exceedsClip(a:{left:number;right:number;top:number;bottom:number},b:{left:number;right:number;top:number;bottom:number},x=true,y=true,tolerance=2){return x&&(a.left<b.left-tolerance||a.right>b.right+tolerance)||y&&(a.top<b.top-tolerance||a.bottom>b.bottom+tolerance);}
/** Full figure bounds, including final rows/notes, must survive every clip ancestor. */
export function assertFigureVisibility(figure:HTMLElement,root:HTMLElement){
 const r=figure.getBoundingClientRect(),canvas=root.closest('[data-paper-canvas]');
 const tolerance=(canvas?canvas.getBoundingClientRect().width/1080:1)*2;
 const outside=(a:DOMRect,b:DOMRect,x=true,y=true)=>exceedsClip(a,b,x,y,tolerance);
 for(let p=figure.parentElement;p;p=p.parentElement){
  const tag=p.tagName.toLowerCase(),s=getComputedStyle(p),svg=tag==='svg'||tag==='foreignobject';
  const clipX=svg||['hidden','clip','auto','scroll'].includes(s.overflowX),clipY=svg||['hidden','clip','auto','scroll'].includes(s.overflowY);
  if((clipX||clipY)&&outside(r,p.getBoundingClientRect(),clipX,clipY))throw Error(`Data visibility: ${figure.dataset.paperDataFigure??'table'} is cut by ancestor ${tag}. Measure the complete table and notes; enlarge/reflow/split, never crop.`);
  if(p===canvas)break;
 }
 if(canvas&&outside(r,canvas.getBoundingClientRect()))throw Error('Data visibility: figure extends outside the canvas.');
 // Later opaque positioned siblings can cover a fully measured figure even
 // with pointer-events:none. Inspect their actual paint boxes, not hit tests alone.
 for(const candidate of root.querySelectorAll<HTMLElement>('*')){
  if(candidate===figure||figure.contains(candidate)||candidate.contains(figure)||!visible(candidate,root))continue;
  if(!(figure.compareDocumentPosition(candidate)&Node.DOCUMENT_POSITION_FOLLOWING))continue;
  const s=getComputedStyle(candidate);if(transparent(s.backgroundColor)&&s.backgroundImage==='none')continue;
  if(s.zIndex!=='auto'&&Number(s.zIndex)<0)continue;
  const b=candidate.getBoundingClientRect();
  if(Math.min(r.right,b.right)-Math.max(r.left,b.left)>tolerance&&Math.min(r.bottom,b.bottom)-Math.max(r.top,b.top)>tolerance)throw Error('Data visibility: a later foreground block covers part of the figure. Place supporting content after the full measured figure, not over its last rows.');
 }
}

/** Supporting text is subject to the same visibility contract as main figures. */
export function assertSupportingVisibility(root:HTMLElement,frame=Infinity){
 for(const text of root.querySelectorAll<HTMLElement>('[data-paper-secondary="text"]')){
  if(getComputedStyle(text).visibility==='hidden')continue;
  const transform=getComputedStyle(text).transform;
  if(transform!=='none'){
   const matrix=new DOMMatrixReadOnly(transform);
   if(!matrix.is2D||Math.abs(matrix.a-1)>.0001||Math.abs(matrix.d-1)>.0001||Math.abs(matrix.b)>.0001||Math.abs(matrix.c)>.0001||Math.abs(matrix.e-Math.round(matrix.e))>.01||Math.abs(matrix.f-Math.round(matrix.f))>.01)throw Error('Supporting visibility: do not scale/skew/rotate readable text; use whole-pixel translation and animate decoration separately.');
  }
  if(getComputedStyle(text).clipPath!=='none')throw Error('Supporting visibility: supporting text cannot be masked, including during entrance.');
 }

 for(const visual of root.querySelectorAll('[data-paper-secondary="visual"]'))if(visual.querySelector('table,[data-paper-ui="text"],[data-paper-ui="card"]'))throw Error('Supporting visibility: text/cards/tables cannot use visual masking to bypass readable entrances.');
 const settled=(element:Element)=>{for(let p:Element|null=element;p&&p!==root;p=p.parentElement){const style=getComputedStyle(p);if(style.visibility==='hidden'||style.display==='none'||Number(style.opacity)<.01)return false;}return true;};
 for(const element of root.querySelectorAll<HTMLElement>('[data-paper-ui="card"],[data-paper-ui="text"],[data-paper-secondary="text"]')){
  if(!settled(element))continue;
  assertFigureVisibility(element,root);
  const canvas=root.closest('[data-paper-canvas]'),tolerance=(canvas?canvas.getBoundingClientRect().width/1080:1)*2;
  const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);
  for(let node=walker.nextNode();node;node=walker.nextNode()){
   if(!node.textContent?.trim()||!node.parentElement||!settled(node.parentElement))continue;
   const range=document.createRange();range.selectNodeContents(node);
   for(const rect of range.getClientRects())for(let parent:HTMLElement|null=node.parentElement;parent&&parent!==root;parent=parent.parentElement){
    const style=getComputedStyle(parent),box=parent.getBoundingClientRect();
    if(exceedsClip(rect,box,['hidden','clip','auto','scroll'].includes(style.overflowX),['hidden','clip','auto','scroll'].includes(style.overflowY),tolerance))throw Error('Supporting visibility: text/last row is clipped by a fixed container. Use intrinsic height, reflow or split; do not crop.');
    if(parent.hasAttribute('data-paper-reveal-end')&&style.clipPath!=='none')throw Error('Supporting visibility: a completed secondary reveal still masks content.');
   }
   range.detach();
  }
 }
}
