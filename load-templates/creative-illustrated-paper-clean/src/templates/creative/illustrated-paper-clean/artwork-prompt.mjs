import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {assertGeneratedArtwork} from './artwork-policy.mjs';

const profiles={
  'clean-colored-sketch':'Fairly realistic hand-drawn colored sketch: natural proportions and perspective, fine crisp graphite/ink contours, light colored-pencil or restrained watercolor shading localized inside the subjects. Preserve natural skin, object and material colors. Keep visible sketch linework; neither a photograph nor flat vector clipart.',
  'modern-portrait-sketch':'Fairly realistic colored portrait sketch with fine crisp graphite/ink contours and light localized natural color. Use correct identity references; preserve recognizable facial features, age, clothing and relevant period. Change rendering, not identity. Do not force a dark library, modern clothing, technology or sci-fi onto the person.',
  'modern-data-sketch':'Contemporary conceptual data-themed colored sketch, fine crisp pen/pencil contours and light localized color. Natural object and skin colors; restrained blue/teal accents only where useful. Abstract data connections may support the subject but must not imply numerical results.',
  'future-data-sketch':'Bright near-future conceptual data sketch with precise fine lines, restrained abstract data streams and model connections. Subtle geometric depth only if relevant; natural subject colors, no ornamental sci-fi clutter.',
};

/** Produces a prompt for an already-approved image plan; never generates media. */
export function buildArtworkPrompt(input){
  const plan=input?.generatedArtwork??input;
  assertGeneratedArtwork(plan);
  if(!profiles[plan.style])throw Error('This prompt tool supports clean-colored-sketch and modern portrait/data/future sketch profiles only; other image styles need a purpose-specific prompt.');
  if(typeof plan.visualConcept!=='string'||!plan.visualConcept.trim())throw Error('Prompt requires a specific visualConcept, not a reusable subject placeholder.');
  return [
    'Asset type: a new illustration for an educational video. Generate the subject below, not a copy of the reference scene.',
    `Subject and composition: ${plan.visualConcept.trim()}`,
    `Visual purpose: ${plan.purpose.trim()}`,
    `Style/medium: ${profiles[plan.style]}`,
    'Reference role: the packaged house/car images demonstrate linework, localized natural color and isolated composition ONLY. Do not copy their objects unless the script needs them; ignore all reference captions, numbers, logos and interface overlays.',
    'Framing: preferably a 3:2 landscape asset for a LARGE opening hero above the information. The subject/group should occupy about 75-90% of the image width with a modest clean margin; do not make a tiny centered subject surrounded by a huge blank canvas. Include the complete subject, with no embedded text panel or horizontal profile card.',
    'Backdrop: clean neutral WHITE, isolated or minimally contextual subjects, a modest clean margin and only a small soft contact shadow. No global yellow/brown tint; warm colors may occur locally in actual skin, wood or objects.',
    'Constraints: keep important subjects fully visible and readable at mobile size. All titles, captions, labels, numbers, tables and exact charts will be rendered separately in video code. No text, numbers, logos, watermark, drawing hand overlay, fake software UI or statistical output.',
    'Avoid: parchment, yellowed/aged paper, sepia filter, paper stains, heavy grain, vignette, antique framing, retro equipment by default, red stamps, muddy low-contrast colors, forced neon/holograms, flat vector clipart. Do not apply an aging filter after generation.',
  ].join('\n');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
  try{if(process.argv.length!==3)throw Error('Usage: node artwork-prompt.mjs <generated-artwork-plan.json>');console.log(buildArtworkPrompt(JSON.parse(fs.readFileSync(process.argv[2],'utf8'))));}
  catch(error){console.error(error.message);process.exitCode=1;}
}
