/** Shared by the Node planning tool and the browser render guard. */
export const OPENING_SKETCH_STYLES=Object.freeze(['clean-colored-sketch','modern-portrait-sketch']);
export function requiresRealSource(subject){
  return ['software-ui','data-output','chart'].includes(subject);
}
export function assertGeneratedArtwork(plan){
  if(!plan||typeof plan!=='object')throw Error('AI artwork requires generatedArtwork: subject, style, purpose and whySimplerInsufficient. A generic image reason is not enough.');
  if(requiresRealSource(plan.subject))throw Error('Do not generate software screenshots, statistical output tables or charts with AI. Use a real supplied capture, or accurate native text/table/chart from approved content.');
  if(!['concept','portrait','environment'].includes(plan.subject))throw Error('Unknown generatedArtwork.subject');
  if(!['clean-colored-sketch','modern-portrait-sketch','modern-data-sketch','future-data-sketch','clean-editorial','naturalistic','user-requested'].includes(plan.style))throw Error('No default vintage/aged-paper artwork. Clean colored, modern portrait/data/future sketches are allowed without a separate per-video style request; choose a style appropriate to the subject.');
  if(plan.style==='clean-colored-sketch'&&!(typeof plan.visualConcept==='string'&&plan.visualConcept.trim()))throw Error('Clean colored sketches require a specific visualConcept describing the actual subject and composition from this script, not a fixed house/car reference scene.');
  if(plan.style==='modern-portrait-sketch'&&(plan.subject!=='portrait'||!(typeof plan.visualConcept==='string'&&plan.visualConcept.trim())))throw Error('Modern portrait sketches require subject=portrait and a specific visualConcept identifying the intended person and composition.');
  if(['modern-data-sketch','future-data-sketch'].includes(plan.style)&&!(typeof plan.visualConcept==='string'&&plan.visualConcept.trim()))throw Error('Modern data sketches require a specific visualConcept; choose a relevant data/technology metaphor rather than repeat one generic futuristic picture.');
  for(const key of ['purpose','whySimplerInsufficient'])if(typeof plan[key]!=='string'||!plan[key].trim())throw Error(`generatedArtwork requires ${key}; explain its specific value over text, native graphics and supplied media.`);
  if(plan.style==='user-requested'&&!(typeof plan.requestedStyle==='string'&&plan.requestedStyle.trim()))throw Error('A user-requested art style requires the actual requestedStyle. Do not invent a request for retro art.');
}
