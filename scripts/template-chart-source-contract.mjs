const normalize=text=>String(text).normalize('NFC').replace(/\s+/g,' ').trim();
export function verifyStorySources(plan,{script,inputFacts=[],demo=false}){
  if((plan.schemaVersion??1)<2)return {status:'legacy'};
  if(demo){
    if(plan.scenes.some(s=>s.narration?.kind!=='authored-demo'))throw Error('DEMO_NARRATION_STATUS: identify authored test timing.');
    return {status:'authored-demo',audioAlignmentVerified:false};
  }
  const blocks=Array.isArray(script)?script:Array.isArray(script?.script)?script.script:script?.text?[script]:null;
  if(!blocks)throw Error('APPROVED_SCRIPT_SCHEMA: expected spoken script blocks.');
  const spoken=normalize(blocks.filter(b=>typeof b.text==='string').map(b=>b.text).join(' '));
  if(!spoken)throw Error('APPROVED_SCRIPT_EMPTY');
  for(const scene of plan.scenes)if(!spoken.includes(normalize(scene.narration?.text??'')))throw Error('NARRATION_SOURCE_MISMATCH '+scene.id);
  if(!Array.isArray(inputFacts)||new Set(inputFacts.map(f=>f.id)).size!==inputFacts.length)throw Error('SOURCE_FACTS_SCHEMA');
  for(const fact of plan.facts??[]){
    const source=inputFacts.find(entry=>entry.id===fact.id);
    if(source){
      if(source.value!==fact.value||source.kind!==fact.kind||(source.unit??'')!==(fact.unit??'')||Boolean(source.synthetic)!==Boolean(fact.synthetic)||source.source!==fact.source||(source.quote??'')!==(fact.quote??'')||(source.decimals??null)!==(fact.decimals??null))throw Error('SOURCE_FACT_MISMATCH '+fact.id);
    }else if(fact.kind!=='synthetic'&&!fact.synthetic){
      const quote=fact.quote??'';
      const values=[...quote.matchAll(/[-+]?\d+(?:[.,]\d+)?/g)].map(hit=>Number(hit[0].replace(',','.')));
      if(!quote||!spoken.includes(normalize(quote))||!values.includes(fact.value))throw Error('SOURCE_FACT_EVIDENCE '+fact.id+': provide a checked source fact or exact approved quote containing this value.');
    }
  }
  return {status:'matched-approved-input',facts:(plan.facts??[]).length,scenes:plan.scenes.length};
}
