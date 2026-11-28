import {assertChartLabelsDOM} from './chartGeometryDOM';
import {assertDataLayout,type DataLayoutSnapshot} from './dataLayout';
import {assertFigureVisibility} from './visibilityDOM';
/** Live scopes only call this after all registered motion has settled. Frozen
 * outgoing sheets have no scope, so page rotation never becomes a false failure. */
export function assertDataFiguresDOM(root:HTMLElement,frame=Infinity){
 const canvas=root.closest<HTMLElement>('[data-paper-canvas]');
 const scale=canvas?canvas.getBoundingClientRect().width/1080:1;
 const figures=[...root.querySelectorAll<HTMLElement>('table,[data-paper-data-figure]')].filter(e=>!e.parentElement?.closest('table,[data-paper-data-figure]'));
 for(const [index,figure] of figures.entries()){
  let pending=false;
  for(let p:Element|null=figure;p&&p!==root;p=p.parentElement){const end=p.getAttribute('data-paper-reveal-end');if(end!==null&&frame<Number(end))pending=true;}
  if(pending)continue;
  assertFigureVisibility(figure,root);
  assertChartLabelsDOM(figure,scale);
  // Do not depend on caller-written label markers to notice small SVG text.
  const allText=[...figure.querySelectorAll<SVGTextElement>('svg text')];
  for(const text of allText){if(parseFloat(getComputedStyle(text).fontSize)<32)throw Error('Data layout: SVG labels must be >=32px. Reflow/split rather than shrink.');}
  const walker=document.createTreeWalker(figure,NodeFilter.SHOW_TEXT);
  for(let node=walker.nextNode();node;node=walker.nextNode()){
   if(!node.textContent?.trim()||!node.parentElement)continue;
   const style=getComputedStyle(node.parentElement);
   if(style.visibility==='hidden'||style.display==='none')continue;
   if(parseFloat(style.fontSize)<32)throw Error(`Data layout: text "${node.textContent.trim().slice(0,45)}" is below 32px. Use fewer columns/reflow; do not shrink labels.`);
  }
  const bounds=figure.getBoundingClientRect(),cells=[...figure.querySelectorAll<HTMLElement>('th,td,[data-paper-cell]')];
  const tables=figure.matches('table')?[figure as HTMLTableElement]:[...figure.querySelectorAll('table')];
  const columns:NonNullable<DataLayoutSnapshot['columns']>=[];
  for(const [t,table] of tables.entries()){
   const rows=[...table.rows];
   const count=rows[0]?.cells.length??0;
   if(rows.some(row=>row.cells.length!==count||[...row.cells].some(c=>c.colSpan!==1||c.rowSpan!==1)))throw Error('Data layout: use one explicit column grid; merged/ragged rows require a separately validated layout.');
   for(let c=0;c<count;c++){const rects=rows.map(row=>row.cells[c].getBoundingClientRect());columns.push({id:`${t}:${c}`,centers:rects.map(r=>(r.left+r.width/2)/scale),widths:rects.map(r=>r.width/scale)});}
  }
  const grids=new Map<string,DOMRect[]>();
  for(const e of figure.querySelectorAll('[data-paper-column]')){const key=e.getAttribute('data-paper-column')!;grids.set(key,[...(grids.get(key)??[]),e.getBoundingClientRect()]);}
  for(const [id,rects] of grids)columns.push({id,centers:rects.map(r=>(r.left+r.width/2)/scale),widths:rects.map(r=>r.width/scale)});
  const rounds=[...figure.querySelectorAll<HTMLElement|SVGElement>('[data-paper-round-mark],circle')].map((e,i)=>{
   const r=e.getBoundingClientRect(),cell=e.closest('th,td,[data-paper-cell]')?.getBoundingClientRect();
   return {id:`mark-${i}`,width:r.width/scale,height:r.height/scale,...(cell&&e.hasAttribute('data-paper-round-mark')?{dx:(r.left+r.width/2-cell.left-cell.width/2)/scale,dy:(r.top+r.height/2-cell.top-cell.height/2)/scale}:{})};
  });
  assertDataLayout({id:figure.dataset.paperDataFigure||`table-${index}`,width:bounds.width/scale,height:bounds.height/scale,overflowX:figure.scrollWidth-figure.clientWidth,overflowY:figure.scrollHeight-figure.clientHeight,columns,rounds,
   cells:cells.map((e,i)=>({id:`cell-${i}`,fontSize:parseFloat(getComputedStyle(e).fontSize),overflowX:e.scrollWidth-e.clientWidth,overflowY:e.scrollHeight-e.clientHeight})),
   labels:[...figure.querySelectorAll('[data-paper-label],svg text')].filter(e=>!e.parentElement?.closest('[data-paper-label]')).map((e,i)=>{const r=e.getBoundingClientRect();return {id:e.getAttribute('data-paper-label')||`label-${i}`,rect:{x:(r.left-bounds.left)/scale,y:(r.top-bounds.top)/scale,width:r.width/scale,height:r.height/scale}};}),
   nonUniformScale:figure.offsetWidth>0&&figure.offsetHeight>0&&Math.abs((bounds.width/figure.offsetWidth)/(bounds.height/figure.offsetHeight)-1)>.03,
   stretchedSvg:[...figure.querySelectorAll('svg')].some(e=>e.getAttribute('preserveAspectRatio')?.trim().startsWith('none'))});
 }
 return figures.length;
}
