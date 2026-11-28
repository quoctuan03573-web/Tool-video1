import {validateChoreography,assertSecondaryContract,type ActualSecondary} from './Choreography';
import React,{createContext,useContext,useEffect,useId,useMemo,useRef,useState} from 'react';
import {cancelRender,continueRender,delayRender,useCurrentFrame} from 'remotion';
import {validateSceneBriefs,type SceneBrief} from './motion';
import type {SketchDirection,SketchStroke} from './sweep';
import {assertGeneratedArtwork,OPENING_SKETCH_STYLES} from './artwork-policy.mjs';
import {assertOpeningHeroGeometry,assertOpeningTitleGeometry,type OpeningRect} from './openingLayout';
import {assertDataFiguresDOM} from './dataLayoutDOM';
import {assertFrontendDOM} from './frontendDOM';
export interface ActualSketch {enabled:boolean;importance:'primary'|'secondary';direction:SketchDirection;startFrame:number;durationFrames:number;bands?:number;strokes?:SketchStroke[]}
export interface ActualEmphasis {enabled:boolean;text:string;kind:'highlight'|'underline'|'circle';reason?:string;startFrame:number}
interface TitleTiming {startFrame:number;durationFrames:number}
interface Contract {draws:Map<string,ActualSketch>;titles:Map<string,TitleTiming>;emphases:Map<string,ActualEmphasis>;secondary:Map<string,ActualSecondary>}
const Context=createContext<Contract|null>(null);
const IntrinsicContext=createContext(false);
/** Internal visual primitives may animate their own nodes; these are not supporting cards. */
export const IntrinsicMotionScope:React.FC<{children:React.ReactNode}>=({children})=><IntrinsicContext.Provider value={true}>{children}</IntrinsicContext.Provider>;
export function useReportSketch(actual:ActualSketch){const context=useContext(Context),id=useId();if(context)context.draws.set(id,actual);}
export function useReportTitle(actual:TitleTiming){const context=useContext(Context),id=useId();if(context)context.titles.set(id,actual);}
export function useReportEmphasis(actual:ActualEmphasis){const context=useContext(Context),id=useId();if(context)context.emphases.set(id,actual);}
export function useReportSecondary(actual:ActualSecondary){const context=useContext(Context),intrinsic=useContext(IntrinsicContext),id=useId();if(context&&!(intrinsic&&!actual.id))context.secondary.set(id,actual);}
export function emphasisText(children:React.ReactNode):string{
  if(typeof children==='string'||typeof children==='number')return String(children);
  if(Array.isArray(children))return children.map(emphasisText).join('');
  if(React.isValidElement<{children?:React.ReactNode}>(children))return emphasisText(children.props.children);
  return '';
}
const normalize=(text:string)=>text.normalize('NFC').replace(/\s+/g,' ').trim();
export function assertEmphasisDistribution(briefs:SceneBrief[]){
 if(briefs.length<4)return;
 const count=briefs.filter(b=>b.emphasisPlan?.length).length;
 if(count>Math.ceil(briefs.length*.4))throw Error('Selective emphasis: at most 40% of scenes rounded up may use content emphasis. Do not highlight one phrase in every scene.');
 for(let i=2;i<briefs.length;i++)if(briefs.slice(i-2,i+1).every(b=>b.emphasisPlan?.length))throw Error('Selective emphasis: do not emphasize three consecutive scenes.');
}
export function assertEmphasisContract(brief:SceneBrief,actual:ActualEmphasis[],frame:number){
  const plan=brief.emphasisPlan??[],active=actual.filter(e=>e.enabled);
  if(active.length>1||active.length>plan.length)throw Error(`${brief.id}: unplanned/excess emphasis. Default is plain text.`);
  for(const e of active)if(!plan.some(p=>normalize(p.text)===normalize(e.text)&&p.kind===e.kind&&p.reason===e.reason&&(p.startFrame??0)===e.startFrame))throw Error(`${brief.id}: emphasis text/reason/timing differs from emphasisPlan.`);
  for(const p of plan)if(frame>=(p.startFrame??0)&&!active.some(e=>normalize(e.text)===normalize(p.text)&&e.kind===p.kind))throw Error(`${brief.id}: declared emphasis is missing from the rendered scene.`);
}
export function validatePaperPlans(briefs:SceneBrief[],scenes:{id:string;startFrame:number;durationFrames:number;transition?:SceneBrief["transition"];transitionFrames?:number}[]){
  if(!briefs||briefs.length!==scenes.length)throw Error('PaperTimeline requires sceneBriefs with a visualPlan for every scene.');
  const warnings=validateSceneBriefs(briefs,scenes.reduce((sum,s)=>sum+s.durationFrames,0));
  if(warnings.length)throw Error(warnings.join("; "));
  assertEmphasisDistribution(briefs);
  for(let i=0;i<scenes.length;i++){
    const b=briefs[i],s=scenes[i];
    if(b.id!==s.id||b.startFrame!==s.startFrame||b.durationFrames!==s.durationFrames||!b.visualPlan)throw Error(`Missing/mismatched visualPlan for ${s.id}. Declare sketch or ordinary with a reason.`);
    if(b.continuesVisualFrom&&!b.continuationReason?.trim())throw Error(`${b.id}: an intentional continuation requires continuationReason.`);
    const plan=b.visualPlan;
    if(b.generatedArtwork){
      assertGeneratedArtwork(b.generatedArtwork);
      if(plan.assetKind!=='generated'||plan.target!=='illustration')throw Error(`${b.id}: AI artwork is a generated illustration, never a real screenshot or statistical chart/table.`);
    }
    if(i===0){
      const opening=b.openingPlan;
      if(b.relation!=='opening'||!opening||!['supplied','ai-generated'].includes(opening.mode)||!opening.reason?.trim())throw Error(`${b.id}: first scene requires openingPlan {mode,reason} and relation=opening. Every video requires an opening sketch image; none/code are not supported.`);
      if('userOverride' in opening||'userChoiceRequest' in opening)throw Error(`${b.id}: opening override fields are not supported; an agent-written claim cannot waive the required sketch image.`);
      {
        if(!['supplied','ai-generated'].includes(opening.mode)||plan.target!=='illustration'||plan.assetKind!=='generated')throw Error(`${b.id}: every video requires a reference-style sketch image in the first scene. Text/code/capture cannot replace it in this template.`);
        if(!OPENING_SKETCH_STYLES.includes(opening.artworkStyle??''))throw Error(`${b.id}: openingPlan.artworkStyle must match clean-colored-sketch or modern-portrait-sketch.`);
        if(!opening.assetPath?.trim()||/^(?:[a-z]+:|\/|\\)/i.test(opening.assetPath)||opening.assetPath.split(/[\\/]/).includes('..')||!/\.(?:png|jpe?g|webp)$/i.test(opening.assetPath))throw Error(`${b.id}: openingPlan.assetPath must identify the actual local PNG/JPEG/WebP sketch image, public-relative within this video.`);
        if(opening.assetPath.includes('assets/illustrated-paper-clean/')||opening.assetPath.includes('style-references'))throw Error(`${b.id}: template hand/style references are not the script-specific opening image.`);
        if(b.generatedArtwork&&b.generatedArtwork.style!==opening.artworkStyle)throw Error(`${b.id}: opening artworkStyle differs from generatedArtwork.style.`);
      }
      if(opening.mode==='ai-generated'&&plan.assetKind!=='generated')throw Error(`${b.id}: AI artwork is generated, not a real capture.`);
      if(opening.mode==='ai-generated')assertGeneratedArtwork(b.generatedArtwork);
      else if(b.generatedArtwork)throw Error(`${b.id}: openingPlan source conflicts with generatedArtwork.`);
      if(plan.treatment==='sketch'&&!opening.sketchReason?.trim())throw Error(`${b.id}: opening sketch requires a separate openingPlan.sketchReason tied to the script or explicit user request. Paper style and body coverage do not require drawing at the start.`);
      if(plan.treatment==='ordinary'&&opening.sketchReason!==undefined)throw Error(`${b.id}: ordinary opening must not declare sketchReason.`);
    }else if(b.relation==='opening'||b.openingPlan)throw Error(`${b.id}: only the first scene can be opening; body scenes retain the main-sketch contract.`);
    if(!plan.assetKind)throw Error(`${b.id}: visualPlan requires an explicit assetKind.`);
    if(plan.assetKind==='text-only') {
      if(plan.target!=='text'||!['story','service'].includes(b.contentKind)||plan.treatment!=='ordinary')throw Error(`${b.id}: text-only is only for plain opening/narration/CTA text with target=text. Main models/results/process/comparisons must be generated or real-capture.`);
    } else if(plan.target==='text')throw Error(`${b.id}: target=text is reserved for genuine text-only scenes.`);
  }
  // Hook artwork/motion is an independent choice, never a way to meet body quotas.
  const eligible=briefs.slice(1).filter(b=>b.visualPlan?.assetKind!=='real-capture'&&b.visualPlan?.assetKind!=='text-only');
  const textOnly=briefs.filter(b=>b.visualPlan?.assetKind==='text-only');
  if(briefs.length>=3&&textOnly.length>2)throw Error('Too many text-only exemptions: reserve at most two plain-text scenes for opening/closing; illustrate the main explanation rather than rename all scenes. Real software captures remain exempt.');
  const selected=eligible.filter(b=>b.visualPlan?.treatment==='sketch');
  const required=Math.min(eligible.length,Math.max(2,Math.ceil(eligible.length*0.6)));
  if(selected.length<required)throw Error(`Main-visual sketch use is missing: need ${required} of ${eligible.length} generated body main visuals (at least 60%, minimum two when available). Opening artwork and handwritten titles do not count.`);
  const used=new Set<string>();
  for(const b of briefs.filter(b=>b.visualPlan?.treatment==='sketch')){
    const draw=b.sketchReveal!;
    const signature=JSON.stringify({direction:draw.direction,bands:draw.bands??3,strokes:draw.strokes??[]});
    if(used.has(signature)&&!draw.repetitionReason?.trim())throw Error(`${b.id}: repeated sketch choreography requires a repetitionReason tied to the content, or a different suitable path. Do not randomize unrelated effects.`);
    used.add(signature);
  }
  validateChoreography(briefs,scenes);
}
export function assertSketchContract(brief:SceneBrief,draws:ActualSketch[],titles:TitleTiming[]=[]){
  const active=draws.filter(d=>d.enabled&&d.importance==='primary');
  if(brief.visualPlan?.treatment!=='sketch'){
    if(active.length)throw Error(`${brief.id}: actual sketch conflicts with ordinary visualPlan.`);
    return;
  }
  const expected=brief.sketchReveal;
  if(!expected?.enabled||active.length!==1)throw Error(`${brief.id}: expected exactly one enabled primary SketchReveal in the rendered scene; title handwriting does not satisfy this requirement.`);
  const actual=active[0];
  if(actual.direction!==expected.direction||actual.startFrame!==expected.startFrame||actual.durationFrames!==expected.durationFrames)throw Error(`${brief.id}: SketchReveal timing/direction differs from its plan.`);
  if((actual.bands??3)!==(expected.bands??3)||JSON.stringify(actual.strokes??[])!==JSON.stringify(expected.strokes??[]))throw Error(`${brief.id}: actual SketchReveal bands/strokes differ from its plan.`);
  for(const title of titles)if(actual.startFrame<title.startFrame+title.durationFrames+12&&actual.startFrame+actual.durationFrames+12>title.startFrame)throw Error(`${brief.id}: title hand and main-visual hand overlap. Separate their writing/exit beats.`);
}
/** Inspect the rendered opening, not just its claimed source mode. */
export function assertOpeningMedia(brief:SceneBrief,sources:string[],frame=0){
  if(brief.relation==='opening'&&brief.openingPlan){
    if('userOverride' in brief.openingPlan||'userChoiceRequest' in brief.openingPlan||!['supplied','ai-generated'].includes(brief.openingPlan.mode))throw Error(`${brief.id}: opening override fields/none/code are not supported; the sketch image is required.`);
    if(frame<Math.floor(brief.durationFrames/2))return;
    const asset=brief.openingPlan.assetPath;
    const found=asset&&sources.some(src=>{
      const urls=src.includes('url(')?[...src.matchAll(/url\(["']?([^"')]+)["']?\)/g)].map(m=>m[1]):[src];
      return urls.some(url=>{try{return decodeURIComponent(new URL(url,'http://local/').pathname).endsWith('/'+asset);}catch{return false;}});
    });
    if(!found)throw Error(`${brief.id}: required opening sketch image ${asset??'(missing assetPath)'} is absent from the rendered scene by its midpoint. Metadata/title handwriting alone does not satisfy the image requirement.`);
  }
}
function openingMediaSources(root:HTMLElement):string[]{
  const sources=new Set<string>();
  const record=(src:string|null)=>{
    if(!src)return;
    // Only the exact reusable hand asset is exempt; caller-written attributes are ignored.
    try{if(new URL(src,document.baseURI).pathname.endsWith('/assets/illustrated-paper-clean/writing-hand-reference.png'))return;}catch{}
    sources.add(src);
  };
  root.querySelectorAll('img,image,video,source').forEach(node=>{
    record(node.getAttribute('src'));record(node.getAttribute('href'));record(node.getAttribute('xlink:href'));record(node.getAttribute('poster'));
    if(node.hasAttribute('srcset'))record(node.getAttribute('srcset'));
  });
  root.querySelectorAll('*').forEach(node=>{
    for(const pseudo of [null,'::before','::after']){
      const bg=getComputedStyle(node,pseudo).backgroundImage;
      if(bg.includes('url('))record(bg);
    }
  });
  return [...sources];
}
function assertOpeningHeroDOM(root:HTMLElement,brief:SceneBrief,frame:number){
  if(frame<Math.floor(brief.durationFrames/2))return true;
  const heroes=root.querySelectorAll<HTMLElement>('[data-paper-opening-hero]');
  if(heroes.length!==1)throw Error(`${brief.id}: use exactly one OpeningHero for a large image above information, not a small image beside a text card.`);
  const hero=heroes[0],titleBox=hero.querySelector<HTMLElement>('[data-paper-opening-title]'),imageBox=hero.querySelector<HTMLElement>('[data-paper-opening-image]'),infoBox=hero.querySelector<HTMLElement>('[data-paper-opening-info]');
  const img=imageBox?.querySelector<HTMLImageElement>('img'),canvas=root.closest<HTMLElement>('[data-paper-canvas]');
  if(!titleBox||!imageBox||!infoBox||!img||!canvas)throw Error(`${brief.id}: OpeningHero requires title above image above information, inside IllustratedPaperLayout.`);
  const titleLines=[...titleBox.querySelectorAll<HTMLElement>('[data-paper-title-line]')];
  if(!titleLines.length)return false; // HandwrittenTitle is still measuring the approved font.
  if(!img.complete)return false;
  const src=decodeURIComponent(new URL(img.currentSrc||img.src,document.baseURI).pathname);
  if(!src.endsWith('/'+brief.openingPlan!.assetPath))throw Error(`${brief.id}: OpeningHero must display the declared main image, not an unrelated placeholder.`);
  const c=canvas.getBoundingClientRect();
  const rect=(node:HTMLElement):OpeningRect=>{const r=node.getBoundingClientRect();return {x:(r.left-c.left)*1080/c.width,y:(r.top-c.top)*1920/c.height,width:r.width*1080/c.width,height:r.height*1920/c.height};};
  for(let node:HTMLElement|null=img;node&&node!==canvas;node=node.parentElement){
    const style=getComputedStyle(node);
    if(style.display==='none'||style.visibility==='hidden'||Number(style.opacity)<0.05)throw Error(`${brief.id}: the required opening image is hidden; it must be visible at a readable size.`);
  }
  assertOpeningHeroGeometry(rect(imageBox),rect(infoBox),img.naturalWidth,img.naturalHeight);
  assertOpeningTitleGeometry(rect(titleBox),titleLines.map(rect),rect(imageBox));
  return true;
}
/** Delay first capture until real child components have reported their wiring. */
export const SketchContractScope:React.FC<{brief:SceneBrief;children:React.ReactNode}>=({brief,children})=>{
  const frame=useCurrentFrame();
  const root=useRef<HTMLDivElement>(null);
  const context=useMemo<Contract>(()=>({draws:new Map(),titles:new Map(),emphases:new Map(),secondary:new Map()}),[brief,frame]);
  const [hold]=useState(()=>delayRender(`Check main visual: ${brief.id}`));
  const [released,setReleased]=useState(false);
  useEffect(()=>{
    let done=released,disposed=false;
    const check=()=>{
      if(root.current?.querySelector('[data-paper-sketch-ready="false"]'))return;
      const dataReadyAt=Math.max(brief.transitionFrames??18,...[...context.draws.values()].map(d=>d.startFrame+d.durationFrames+12),...[...context.titles.values()].map(t=>t.startFrame+t.durationFrames+12));
      const settledAt=Math.max(brief.transitionFrames??18,...[...context.draws.values()].map(d=>d.startFrame+d.durationFrames+12),...[...context.titles.values()].map(t=>t.startFrame+t.durationFrames+12),...[...context.secondary.values()].map(s=>s.startFrame+s.durationFrames));
      if(root.current&&frame>=dataReadyAt&&document.fonts.status!=='loaded')return;
      if(root.current&&frame>=dataReadyAt&&document.fonts.status==='loaded'){
        try{assertFrontendDOM(root.current,frame);}catch(error){cancelRender(error instanceof Error?error:new Error(String(error)));return;}
        try{const count=assertDataFiguresDOM(root.current,frame);if(['table','chart'].includes(brief.visualPlan?.target??'')&&!count)throw Error(`Data layout ${brief.id}: table/chart requires a native table or DataFigure with measurable cells/labels; do not relabel data as an illustration to skip QA.`);}catch(error){cancelRender(error instanceof Error?error:new Error(String(error)));return;}
      }
      try{assertSketchContract(brief,[...context.draws.values()],[...context.titles.values()]);assertEmphasisContract(brief,[...context.emphases.values()],frame);assertSecondaryContract(brief,[...context.secondary.values()],frame);if(root.current&&brief.relation==='opening'){assertOpeningMedia(brief,openingMediaSources(root.current),frame);if(!assertOpeningHeroDOM(root.current,brief,frame))return;}if(!done){done=true;continueRender(hold);setReleased(true);}}
      catch(error){cancelRender(error instanceof Error?error:new Error(String(error)));}
    };
    // Capture descendant loads and title measurements before releasing the first frame.
    const host=root.current;
    host?.addEventListener('load',check,true);host?.addEventListener('error',check,true);
    const observer=new MutationObserver(check);
    if(host)observer.observe(host,{childList:true,subtree:true,attributes:true,attributeFilter:['src','srcset','href','poster','style','data-paper-sketch-ready']});
    check();
    void document.fonts.ready.then(()=>{if(!disposed)check();});
    return ()=>{disposed=true;observer.disconnect();host?.removeEventListener('load',check,true);host?.removeEventListener('error',check,true);};
  },[brief,context,hold,released,frame]);
  useEffect(()=>()=>continueRender(hold),[hold]);
  return <Context.Provider value={context}><div ref={root} style={{display:'contents'}}>{children}</div></Context.Provider>;
};
