import {writeCompactBrief, reuseCompactBrief, markBriefCache, normalizeCompactPlan} from './ai-context.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {configureVideoTemp} from './video-workspace.mjs';
import {auditStory} from '../src/templates/creative/template-chart/director.mjs';

const project=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const [slug,mode]=process.argv.slice(2);
if(!slug||!/^[a-z0-9][a-z0-9-]*$/.test(slug)||mode&&!['--audit','--full'].includes(mode))throw Error('Usage: node scripts/template-chart-direct.mjs <slug> [--audit|--full]');
const ws=configureVideoTemp(project,slug);
if (!mode && reuseCompactBrief(ws.base,project)) {console.log(path.join(ws.base,'config/visual-director-brief.json'));process.exit(0);}
const read=relative=>JSON.parse(fs.readFileSync(path.join(ws.base,relative),'utf8').replace(/^\uFEFF/,''));
fs.mkdirSync(path.join(ws.base,'config'),{recursive:true});
if(mode==='--audit'){
  const result=auditStory(normalizeCompactPlan(read(fs.existsSync(path.join(ws.base,'config/chart-resolved.json'))?'config/chart-resolved.json':'config/chart-plan.json')));
  const file=path.join(ws.workDir,'qa/visual-story-audit.json');fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(result,null,2));
  console.log(file);if(result.status==='failed')process.exitCode=1;
}else{
  const script=read('script/script.json'),timeline=read('public/timeline.json');
  const factsFile=path.join(ws.base,'config/source-facts.json');
  const brief={schemaVersion:2,role:'AI Visual Director',instructions:'Read docs/templates/creative/template-chart-visual-director.md. The AI agent authors the visual plan; this helper does not call an LLM or choose scene presets.',
    inputs:{approvedScript:script,alignedTimeline:timeline,sourceFacts:fs.existsSync(factsFile)?read('config/source-facts.json'):[]},
    deliverables:['config/chart-plan.json','src/visuals/index.tsx for genuinely new components when needed'],
    creativeFreedom:'Compose arbitrary primitives, relationships, nested groups, masks and state changes, or implement an original custom component. Built-in charts are optional tools.',
    invariants:['Narration, subtitle and visual content remain separate','No automatic narration-to-paragraph conversion','No default provenance footer','Retain source values and correlation/causality distinctions','Measured text, safe areas, deterministic motion and runtime bounds validation','Prioritize Visual Example / Situation -> Transformation / Explanation -> Table/Chart/KPI Summary over static Title -> Table/Chart slideshows','Maintain micro-beat pacing (0.35-0.8s) with reveal -> highlight -> transform -> compare -> resolve and cross-scene/intra-scene carryFrom continuity'],
    perBeatQuestions:['Before choosing a table/chart, can this be illustrated with a visual example, situation, object interaction or visual metaphor?','What should the viewer understand?','What spatial or state change (scan, filter, reflow, group move, number emergence) explains it?','What should be visible only at this cue?','Which exact source fact supports a quantitative claim?'],
  };
  const output=path.join(ws.base,'config/visual-director-brief.json');if (mode === '--full') fs.writeFileSync(output, JSON.stringify(brief,null,2));
  else writeCompactBrief(ws.base, project, brief);console.log(output);
}

if (!mode) markBriefCache(ws.base,project);
