/** Lightweight, font-measured title layout. No positional color defaults. */
export const TITLE_QUALITY_VERSION='1.0.0';
export function titleRuns(line,emphasis=[]){
 const cuts=new Set([line.start,line.end]);
 for(const m of line.text.matchAll(/\S+|\s+/gu)){cuts.add(line.start+m.index);cuts.add(line.start+m.index+m[0].length);}
 for(const e of emphasis)for(const x of [e.start,e.end])if(x>line.start&&x<line.end)cuts.add(x);
 const points=[...cuts].sort((a,b)=>a-b);
 return points.slice(0,-1).map((start,i)=>({text:line.text.slice(start-line.start,points[i+1]-line.start),start,end:points[i+1],emphasis:emphasis.find(e=>start>=e.start&&points[i+1]<=e.end)}));
}
export function semanticGroups(input, protectedGroups=[]) {
 const text=input.normalize('NFC');
 const patterns=[...protectedGroups.map(x=>x.normalize('NFC').replace(/[.*+?^${}()|[\]\\]/g,'\\$&')),String.raw`\([^()]*\)`,String.raw`[ββαχR]\s*[²³]?\s*=\s*[−-]?\d+(?:[.,]\d+)?`,String.raw`p\s*[<=>≤≥]\s*\d+(?:[.,]\d+)?`,String.raw`H\d+\s*\([+−-]\)`];
 const re=new RegExp(patterns.filter(Boolean).join('|')+'|\\S+','gu');
 return Array.from(text.matchAll(re),m=>({text:m[0],start:m.index,end:m.index+m[0].length,protected:/\s/.test(m[0])||/^\(/.test(m[0])}));
}
export function resolveEmphasis(text, entries=[]) {
 const normalized=text.normalize('NFC');
 return entries.map(e=>{
  if(!e.target||!e.reason?.trim()||!e.role)throw new Error('Title emphasis requires target, semantic role and reason');
  const target=e.target.normalize('NFC'),start=e.start??normalized.indexOf(target);
  if(start<0||normalized.slice(start,start+target.length)!==target)throw new Error('Title emphasis target/range mismatch');
  if(e.start===undefined&&normalized.indexOf(target,start+target.length)!==-1)throw new Error('Ambiguous title emphasis requires explicit start');
  const boundaries=new Set([0,...Array.from(new Intl.Segmenter('vi',{granularity:'grapheme'}).segment(normalized),g=>g.index+g.segment.length)]);
  if(!boundaries.has(start)||!boundaries.has(start+target.length))throw new Error('Title emphasis splits grapheme');
  return {...e,target,start,end:start+target.length};
 });
}
export function layoutTitle({text,measure,width,fontSize=44,minFontSize=38,maxLines=3,lineHeight=1.16,protectedGroups=[],emphasis=[]}) {
 if(typeof measure!=='function')throw new Error('Actual font measurement callback required');
 const normalized=text.normalize('NFC'),groups=semanticGroups(normalized,protectedGroups);
 const spans=resolveEmphasis(normalized,emphasis);
 for(let size=fontSize;size>=minFontSize;size-=1){
  const n=groups.length,dp=Array.from({length:maxLines+1},()=>Array(n+1).fill(null));dp[0][0]={score:0,lines:[]};
  for(let count=1;count<=maxLines;count++)for(let end=1;end<=n;end++)for(let start=0;start<end;start++){
   const prev=dp[count-1][start];if(!prev)continue;
   const slice=groups.slice(start,end),line=normalized.slice(slice[0].start,slice.at(-1).end),pixels=measure(line,size);
   if(pixels>width+.1)continue;
   let cost=(width-pixels)**2/width;
   if(start>0&&/^\(/.test(groups[start].text))cost-=30;
   if(slice.some(x=>x.text==='→')&&slice[0].text!=='→'&&slice.at(-1).text!=='→')cost-=12;
   if(/^[)\],.;:–—]/u.test(line)||/[→(]$/u.test(line))cost+=2000;
   if(end===n&&pixels<width*.22&&start>0)cost+=1000;
   const score=prev.score+cost+80;
   if(!dp[count][end]||score<dp[count][end].score)dp[count][end]={score,lines:[...prev.lines,{text:line,start:slice[0].start,end:slice.at(-1).end,width:pixels}]};
  }
  const candidates=dp.map(row=>row[n]).filter(Boolean).sort((a,b)=>a.score-b.score);
  if(candidates.length)return {text:normalized,lines:candidates[0].lines,fontSize:size,lineHeight,height:candidates[0].lines.length*size*lineHeight,emphasis:spans,measurement:'CANVAS_FONT_METRICS',status:'PASS'};
 }
 return {text:normalized,lines:[],fontSize:minFontSize,emphasis:spans,status:'BLOCKED',reason:'TITLE_CANNOT_FIT_PROTECTED_GROUPS_WITHIN_READABLE_BOUNDS'};
}
export function auditTitleObservation(o){
 const findings=[];
 const add=(rule,severity='ERROR')=>findings.push({rule,severity});
 if(o.evidenceSource!=='ACTUAL_DOM')return {status:'BLOCKED',findings:[{rule:'TITLE_ACTUAL_DOM_REQUIRED',severity:'ERROR'}]};
 if(o.overflow)add('TITLE_OVERFLOW');
 if(o.clipped)add('TITLE_CLIPPING');
 if(o.fontAvailable===false)add('TITLE_FONT_UNAVAILABLE');
 if(o.textContrast!==undefined&&o.textContrast<4.5)add('TITLE_UNSAFE_TEXT_CONTRAST');
 const text=o.text.normalize('NFC');
 for(const g of semanticGroups(text,o.protectedGroups))if(g.protected){const hits=o.lines.filter(l=>l.start<g.end&&l.end>g.start);if(hits.length>1)add('TITLE_PROTECTED_GROUP_FRAGMENTED');}
 for(const line of o.lines){
  if(text.slice(line.start,line.end)!==line.text.normalize('NFC'))add('TITLE_CONTENT_MISMATCH');
  if(line.start>0&&!/\s/.test(text[line.start-1])&&!/\s/.test(text[line.start]))add('TITLE_MID_WORD_SPLIT');
  if(/^[)\],.;:]/.test(line.text)||(o.lines.length>1&&/^[–—-]?\s*[A-Z]{1,6}\)?$/.test(line.text)))add('TITLE_ORPHAN_ACRONYM');
 }
 if(o.lines.length>1&&o.lines.at(-1).width<o.width*.22)add('TITLE_SHORT_FINAL_LINE','WARNING');
 for(const run of o.runs??[])if(run.color!==o.defaultColor){const match=(o.emphasis??[]).some(e=>run.start>=e.start&&run.end<=e.end&&e.reason&&e.role);if(!match)add('TITLE_UNJUSTIFIED_COLOR');if(run.contrast!==undefined&&run.contrast<4.5)add('TITLE_UNSAFE_EMPHASIS_CONTRAST');}
 return {status:findings.some(f=>f.severity==='ERROR')?'FAIL':'PASS',findings};
}
/** Browser-only collector; serialized into QA harnesses, never synthetic geometry. */
export function collectTitleObservations(root=document){
 return Array.from(root.querySelectorAll('[data-title-quality]')).filter(el=>!el.closest('[data-title-carry="true"]')).map(el=>{
  const cs=getComputedStyle(el),layout=JSON.parse(el.getAttribute('data-title-layout')),rect=el.getBoundingClientRect();
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),family=el.dataset.titleFont,probe='iiiiWWWWmmmm012345';
  const width=font=>{ctx.font=`700 ${layout.fontSize}px ${font}`;return ctx.measureText(probe).width;};
  const available=document.fonts.check(`700 ${layout.fontSize}px "${family}"`)&&(['monospace','serif'].some(f=>Math.abs(width(`"${family}",${f}`)-width(f))>.1));
  let bg='rgb(255,255,255)';for(let p=el;p;p=p.parentElement){const value=getComputedStyle(p).backgroundColor;if(value!=='rgba(0, 0, 0, 0)'&&value!=='transparent'){bg=value;break;}}
  const luminance=value=>{const rgb=value.match(/[\d.]+/g)?.slice(0,3).map(Number)??[255,255,255];const linear=rgb.map(c=>{const s=c/255;return s<=.04045?s/12.92:((s+.055)/1.055)**2.4;});return linear[0]*.2126+linear[1]*.7152+linear[2]*.0722;};
  const contrast=color=>{const a=luminance(color),b=luminance(bg);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);};
  const lines=Array.from(el.querySelectorAll('[data-title-line]')).map(line=>{const b=line.getBoundingClientRect();return {text:line.textContent,start:Number(line.dataset.titleLineStart),end:Number(line.dataset.titleLineEnd),width:layout.lines[Number(line.dataset.titleLine)].width,box:{x:b.x,y:b.y,width:b.width,height:b.height}};});
  const runs=Array.from(el.querySelectorAll('[data-title-run-start]')).map(node=>({start:Number(node.dataset.titleRunStart),end:Number(node.dataset.titleRunEnd),color:getComputedStyle(node).color,contrast:contrast(getComputedStyle(node).color),box:{x:node.offsetLeft,y:node.offsetTop,width:node.offsetWidth,height:node.offsetHeight}}));
  return {evidenceSource:'ACTUAL_DOM',text:layout.text,width:el.clientWidth,lines,runs,emphasis:layout.emphasis,defaultColor:cs.color,textContrast:contrast(cs.color),font:cs.fontFamily,fontAvailable:available,fontSize:layout.fontSize,overflow:el.scrollWidth>el.clientWidth+1,clipped:lines.some(l=>l.width>el.clientWidth+1||l.box.y+l.box.height>rect.y+rect.height+1),box:{x:rect.x,y:rect.y,width:rect.width,height:rect.height}};
 });
}
