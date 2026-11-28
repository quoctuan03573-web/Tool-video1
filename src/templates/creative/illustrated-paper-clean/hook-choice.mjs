import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {assertGeneratedArtwork,OPENING_SKETCH_STYLES} from './artwork-policy.mjs';
function centralPortrait(input){
  const focus=input.portraitFocus;
  if(focus!==undefined&&(!focus||!['main-subject','brief-mention'].includes(focus.role)||typeof focus.name!=='string'||!focus.name.trim()))throw Error('portraitFocus needs name and role=main-subject/brief-mention');
  return focus?.role==='main-subject';
}
/** Every default opening has a reference-style sketch bitmap. Plans only, no generation. */
export function chooseHook(input){
  if(!input||!['supplied','ai-generated',null].includes(input.userChoice))throw Error('Every video requires an opening sketch image: userChoice must be supplied/ai-generated or null. Text/code overrides are not supported.');
  if('userOverride' in input||'userChoiceRequest' in input)throw Error('Opening override fields are not supported. A slash command or agent-written claim cannot waive the required image.');
  for(const key of ['suppliedSuitable','generationAvailable'])if(typeof input[key]!=='boolean')throw Error(key+' must be a real boolean');
  if(input.sketchAddsMeaning!==undefined&&typeof input.sketchAddsMeaning!=='boolean')throw Error('sketchAddsMeaning must be a real boolean');
  const portrait=centralPortrait(input);
  if(input.userChoice==='supplied'&&!input.suppliedSuitable)return {mode:'supplied',createImage:false,needsInput:true,reason:'Requested supplied opening image is missing; obtain it before render, do not silently replace it'};
  const suppliedMatches=input.suppliedSuitable&&OPENING_SKETCH_STYLES.includes(input.suppliedStyle);
  if(input.userChoice==='supplied'&&!suppliedMatches)throw Error('Supplied opening must be a matching clean-colored-sketch or modern-portrait-sketch image, not a photo/capture.');
  if(input.userChoice!=='ai-generated'&&suppliedMatches)return {mode:'supplied',createImage:false,artworkStyle:input.suppliedStyle,reason:'Use the supplied reference-style sketch image; inspect it against the references'};
  if(!input.generationAvailable)return {mode:'ai-generated',createImage:false,needsInput:true,reason:'Every video requires a reference-style sketch opening. No suitable sketch image or generator is available; obtain the image/tool before render. Do not fall back to text, code, a photo or a fake software screenshot'};
  assertGeneratedArtwork(input.generatedArtwork);
  if(!OPENING_SKETCH_STYLES.includes(input.generatedArtwork.style))throw Error('Opening requires clean-colored-sketch or modern-portrait-sketch matching the supplied white-background references. Choose a relevant sketch image, not another style or a fake software output.');
  if(portrait&&input.generatedArtwork.subject!=='portrait')throw Error('A central author/person portrait needs generatedArtwork.subject=portrait, not a generic concept image.');
  if(input.portraitFocus?.role==='brief-mention'&&input.generatedArtwork.subject==='portrait')throw Error('A brief name mention does not define the opening subject; plan a clean-colored-sketch of the actual central idea instead.');
  return {mode:'ai-generated',createImage:true,artworkStyle:input.generatedArtwork.style,reason:'Required reference-style opening image: '+input.generatedArtwork.purpose.trim()};
}
/** Picture style is required; drawing-hand choreography remains independent. */
export function chooseOpening(input){
  if(input?.userSketchChoice!==undefined&&input.userSketchChoice!==null&&typeof input.userSketchChoice!=='boolean')throw Error('userSketchChoice must be true/false/null');
  const decision=chooseHook(input);
  const portraitDefault=centralPortrait(input)&&['supplied','ai-generated'].includes(decision.mode);
  const sketch=!decision.needsInput&&input.userSketchChoice!==false&&(input.userSketchChoice===true||input.sketchAddsMeaning===true||portraitDefault);
  const sketchReason=typeof input.sketchReason==='string'&&input.sketchReason.trim()?input.sketchReason.trim():portraitDefault?'Reveal the portrait of '+input.portraitFocus.name.trim()+' during the author introduction, separately from title writing':undefined;
  if(sketch&&!sketchReason)throw Error('Opening sketch requires a separate sketchReason for the actual hand movement');
  return {...decision,...(input.portraitFocus?{portraitFocus:input.portraitFocus}:{}),...(decision.createImage?{generatedArtwork:input.generatedArtwork}:{}),mainReveal:sketch?'sketch':'ordinary',openingPlan:{mode:decision.mode,reason:decision.reason,...(decision.artworkStyle?{artworkStyle:decision.artworkStyle}:{}),...(input.assetPath?{assetPath:input.assetPath}:{}),...(sketch?{sketchReason}:{})}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  try{if(process.argv.length!==3)throw Error('Usage: node hook-choice.mjs <decision-input.json>');console.log(JSON.stringify(chooseOpening(JSON.parse(fs.readFileSync(process.argv[2],'utf8'))),null,2));}
  catch(error){console.error(error.message);process.exitCode=1;}
}
