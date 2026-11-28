import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {expect,it} from 'vitest';
import {assertGeneratedArtwork} from '../src/templates/creative/illustrated-paper-clean/artwork-policy.mjs';
// @ts-expect-error Node planning helper
import {chooseOpening} from '../src/templates/creative/illustrated-paper-clean/hook-choice.mjs';
// @ts-expect-error Node prompt helper
import {buildArtworkPrompt} from '../src/templates/creative/illustrated-paper-clean/artwork-prompt.mjs';
import {validatePaperPlans} from '../src/templates/creative/illustrated-paper-clean/SketchContract';
import type {SceneBrief} from '../src/templates/creative/illustrated-paper-clean/motion';
const artwork={subject:'concept',style:'clean-colored-sketch',visualConcept:'Two contemporary objects representing the actual choice in this script, isolated with white space between them',purpose:'Make the opening choice tangible',whySimplerInsufficient:'Prose names the choices but does not provide the same immediate visual context'};
const input={userChoice:null,suppliedSuitable:false,generationAvailable:true,generatedArtwork:artwork};
it('retains meaningful contextual opening images while respecting explicit no-image/no-hand and supplied assets',()=>{
  expect(chooseOpening(input)).toMatchObject({mode:'ai-generated',mainReveal:'ordinary',generatedArtwork:artwork});
  expect(chooseOpening({...input,sketchAddsMeaning:true,sketchReason:'Reveal the two choices in spoken order'})).toMatchObject({mode:'ai-generated',mainReveal:'sketch'});
  expect(()=>chooseOpening({...input,userChoice:'none',userChoiceRequest:'This video should open only with text'})).toThrow('requires an opening sketch image');
  expect(()=>chooseOpening({...input,userChoice:'code',userChoiceRequest:'Open this particular video with a native diagram'})).toThrow('requires an opening sketch image');
  expect(chooseOpening({...input,suppliedSuitable:true,suppliedStyle:'clean-colored-sketch'})).toMatchObject({mode:'supplied',createImage:false});
  expect(chooseOpening({...input,userSketchChoice:false,sketchAddsMeaning:true})).toMatchObject({mainReveal:'ordinary'});
});
it('requires an image despite old optional flags and blocks fake software rather than falling back to text',()=>{
  for(const patch of [{imageValue:undefined},{imageValue:'decoration'},{aiAddsMeaning:false}])expect(chooseOpening({...input,...patch})).toMatchObject({mode:'ai-generated',createImage:true});
  expect(chooseOpening({...input,generationAvailable:false})).toMatchObject({mode:'ai-generated',needsInput:true,createImage:false});
  expect(()=>chooseOpening({...input,generatedArtwork:{...artwork,subject:'software-ui'}})).toThrow('Do not generate software');
});
it('accepts the style in the shared browser render guard and requires a concrete visual concept',()=>{
  expect(()=>assertGeneratedArtwork(artwork)).not.toThrow();
  expect(()=>assertGeneratedArtwork({...artwork,visualConcept:''})).toThrow('specific visualConcept');
  const brief:SceneBrief={id:'opening',startFrame:0,durationFrames:180,contentKind:'story',relation:'opening',openingPlan:{mode:'ai-generated',artworkStyle:'clean-colored-sketch',assetPath:'illustrations/opening.png',reason:artwork.purpose},layoutConcept:'object-choice',illustrationKey:'specific-choice',transition:'fade',transitionReason:'Open',ideaMotion:'reveal',visualPlan:{target:'illustration',assetKind:'generated',treatment:'ordinary',reason:artwork.purpose},generatedArtwork:artwork as SceneBrief['generatedArtwork'],secondaryPlan:[],secondaryOmissionReason:'Isolated opening choice fixture'};
  expect(()=>validatePaperPlans([brief],[brief])).not.toThrow();
});
it('creates a subject-specific prompt with white background and localized natural color, without forcing data motifs',()=>{
  const prompt=buildArtworkPrompt(artwork);
  expect(prompt).toContain(artwork.visualConcept);
  expect(prompt).toContain('WHITE');expect(prompt).toContain('localized');expect(prompt).toContain('natural skin');
  expect(prompt).toContain('All titles, captions');expect(prompt).toContain('Do not apply an aging filter');
  expect(prompt).not.toContain('Abstract data connections may support');
  expect(buildArtworkPrompt({...artwork,visualConcept:'A contemporary survey setting'})).not.toBe(prompt);
  expect(()=>buildArtworkPrompt({...artwork,subject:'chart'})).toThrow('Do not generate software');
  expect(()=>buildArtworkPrompt({...artwork,style:'clean-editorial'})).toThrow('supports clean-colored-sketch');
});
it('ships real reference files and actual generation provenance, never just broken temp paths',()=>{
  const base=new URL('../public/assets/illustrated-paper-clean/style-references/',import.meta.url);
  const manifest=JSON.parse(fs.readFileSync(new URL('reference-manifest.json',base),'utf8'));
  expect(manifest.assets).toHaveLength(4);
  for(const asset of manifest.assets){
    const bytes=fs.readFileSync(new URL(asset.file,base));
    expect(createHash('sha256').update(bytes).digest('hex')).toBe(asset.sha256);
  }
  const sample=manifest.assets.find((asset:any)=>asset.kind==='ai-generated');
  expect(sample.tool).toBe('image_gen.imagegen');expect(sample.prompt).toContain('WHITE');
  expect(sample.model).toBe(null);
});

it('accepts the documented plan envelope without relaxing fake-chart validation',()=>{
 expect(buildArtworkPrompt(input)).toBe(buildArtworkPrompt(artwork));
 expect(()=>buildArtworkPrompt({...input,generatedArtwork:{...artwork,subject:'chart'}})).toThrow('Do not generate software');
});
