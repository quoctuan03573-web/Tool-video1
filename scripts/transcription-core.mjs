import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {initializeVideo,videoWorkspace} from './video-workspace.mjs';
import {transcribeAndAlign} from './transcription-attempts.mjs';
import {synchronizeTimelineWithAudio} from './audio-timeline.mjs';
export {transcribeAndAlign};
export const TRANSCRIPTION_API_VERSION=1;

export function loadEnvironment(root) {
  const file=path.join(root,'.env');if(!fs.existsSync(file))return;
  for(const line of fs.readFileSync(file,'utf8').split('\n')){
    const text=line.trim();if(!text||text.startsWith('#'))continue;
    const at=text.indexOf('=');if(at<0)continue;
    const key=text.slice(0,at).trim();if(key&&!(key in process.env))process.env[key]=text.slice(at+1).trim();
  }
}
export function defaultCandidates({groqApiKey,groqModel,sttApiKey,groq,stt}) {
  return [...(groqApiKey?[{provider:'groq',model:groqModel,run:()=>groq(groqModel)}]:[]),...(sttApiKey?[{provider:'stt.ai',model:null,run:stt}]:[])];
}
function createProviders({audioPath,groqApiKey,groqModel,sttApiKey,language,timeoutMs}) {
function validateTimeline(timeline) {
  if (!timeline.segments || !Array.isArray(timeline.segments) || timeline.segments.length === 0) {
    throw new Error('STT provider returned no segments');
  }

  if (!Array.isArray(timeline.words)) {
    timeline.words = [];
  }

  if (timeline.duration === null || timeline.duration === undefined) {
    const lastSegment = timeline.segments[timeline.segments.length - 1];
    const lastWord = timeline.words[timeline.words.length - 1];
    timeline.duration = Math.max(lastSegment?.end ?? 0, lastWord?.end ?? 0);
  }

  for (let i = 0; i < timeline.segments.length; i++) {
    const seg = timeline.segments[i];
    if (typeof seg.start !== 'number' || typeof seg.end !== 'number') {
      throw new Error(`Invariant violation: segment[${i}] has invalid timestamps`);
    }
    if (seg.start > seg.end) {
      throw new Error(`Invariant violation: segment[${i}].start (${seg.start}) > end (${seg.end})`);
    }
    if (i > 0 && seg.start < timeline.segments[i - 1].start) {
      throw new Error(`Invariant violation: segment[${i}].start (${seg.start}) < segment[${i - 1}].start`);
    }
  }

  for (let i = 0; i < timeline.words.length; i++) {
    const w = timeline.words[i];
    if (typeof w.start !== 'number' || typeof w.end !== 'number') {
      throw new Error(`Invariant violation: word[${i}] "${w.word}" has invalid timestamps`);
    }
    // Whisper can return tiny timestamp regressions in otherwise ordered text.
    // Preserve lexical order and clamp only the timing jitter for subtitle safety.
    if (i > 0 && w.start < timeline.words[i - 1].start) {
      w.start = timeline.words[i - 1].start;
    }
    if (w.start > w.end) {
      w.end = w.start;
    }
  }

  return timeline;
}

function normalizeGroqResponse(data) {
  const segments = Array.isArray(data.segments)
    ? data.segments.map((seg) => ({
      start: seg.start,
      end: seg.end,
      text: String(seg.text ?? '').trim(),
    }))
    : [];

  const words = Array.isArray(data.words)
    ? data.words.map((word) => ({
      word: String(word.word ?? '').trim(),
      start: word.start,
      end: word.end,
    }))
    : [];

  return validateTimeline({
    duration: data.duration ?? null,
    segments,
    words,
  });
}

function normalizeSttAiResponse(data) {
  const allWords = [];

  const timeline = {
    duration: data.duration ?? null,
    segments: Array.isArray(data.segments)
      ? data.segments.map((seg) => ({
        start: seg.start,
        end: seg.end,
        text: String(seg.text ?? '').trim(),
      }))
      : [],
    words: [],
  };

  for (const seg of data.segments ?? []) {
    if (Array.isArray(seg.words) && seg.words.length > 0) {
      for (const w of seg.words) {
        allWords.push({
          word: String(w.word ?? '').trim(),
          start: w.start,
          end: w.end,
        });
      }
    }
  }

  timeline.words = allWords;
  return validateTimeline(timeline);
}

async function transcribeWithGroq(model = groqModel) {
  console.log('   Provider: Groq');
  console.log(`   Model:    ${model}`);

  const audioBuffer = fs.readFileSync(audioPath);
  const audioBlob = new Blob([audioBuffer], { type: 'audio/mpeg' });

  const formData = new FormData();
  formData.append('file', audioBlob, 'voice.mp3');
  formData.append('model', model);
  formData.append('language', language);
  formData.append('response_format', 'verbose_json');
  formData.append('temperature', '0');
  formData.append('timestamp_granularities[]', 'word');
  formData.append('timestamp_granularities[]', 'segment');

  const response = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${groqApiKey}`,
    },
    body: formData,
    ...(timeoutMs ? {signal:AbortSignal.timeout(timeoutMs)} : {}),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Groq STT API error ${response.status}: ${errText}`);
  }

  const data = await response.json();
  return normalizeGroqResponse(data);
}

async function transcribeWithSttAi() {
  console.log('   Provider: api.stt.ai');

  const audioBuffer = fs.readFileSync(audioPath);
  const audioBlob = new Blob([audioBuffer], { type: 'audio/mpeg' });

  const formData = new FormData();
  formData.append('file', audioBlob, 'voice.mp3');
  formData.append('language', language);
  formData.append('speakers', '1');

  const response = await fetch('https://api.stt.ai/v1/transcribe', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${sttApiKey}`,
    },
    body: formData,
    ...(timeoutMs ? {signal:AbortSignal.timeout(timeoutMs)} : {}),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`api.stt.ai error ${response.status}: ${errText}`);
  }

  const data = await response.json();
  return normalizeSttAiResponse(data);
}

  return {groq:transcribeWithGroq,stt:transcribeWithSttAi};
}

export async function runTranscription({root,slug,aligner,profile={}}) {
  if(typeof aligner!=='function')throw Error('A caption aligner is required.');
  // Validate slug/storage and selected-template hooks before any directory,
  // output or request. Profiles are passed explicitly, never loaded globally.
  const location=videoWorkspace(root,slug);
  if(profile.assertSelection)profile.assertSelection(location.base);
  const workspace=initializeVideo(root,slug),audioPath=path.join(workspace.publicDir,'voice.mp3');
  const reportPath=path.join(workspace.publicDir,'timeline.caption-check.json'),rawPath=path.join(workspace.publicDir,'timeline.raw.json');
  if(!fs.existsSync(audioPath))throw Error('voice.mp3 not found at '+audioPath);
  loadEnvironment(root);
  const groqApiKey=process.env.GROQ_API_KEY,groqModel=process.env.GROQ_STT_MODEL||'whisper-large-v3-turbo',sttApiKey=process.env.STT_API_KEY,language=process.env.STT_LANGUAGE||'vi';
  if(!groqApiKey&&!sttApiKey)throw Error('set GROQ_API_KEY or STT_API_KEY in .env');
  const recordAttempts=profile.recordAttempts===true;
  let inputHashes,attemptDir,scriptPath;
  try {
    scriptPath=path.join(workspace.base,'script/script.json');
    if(!fs.existsSync(scriptPath))throw Error('Missing approved script.json. Do not use unchecked STT spelling as subtitles.');
    const scriptBytes=fs.readFileSync(scriptPath),script=JSON.parse(scriptBytes);
    const referenceText=script.script.map(s=>s.text).join(' ');
    if(!referenceText.trim())throw Error('Approved script is empty.');
    const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
    if(recordAttempts){
      inputHashes={audioSha256:hash(fs.readFileSync(audioPath)),scriptSha256:hash(scriptBytes)};
      const sttDir=path.join(workspace.workDir,'stt');fs.mkdirSync(sttDir,{recursive:true});
      attemptDir=fs.mkdtempSync(path.join(sttDir,'run-'));
      fs.writeFileSync(reportPath,JSON.stringify({status:'running',verbatim:false,...inputHashes}));
    }
    const providers=createProviders({audioPath,groqApiKey,groqModel,sttApiKey,language,timeoutMs:profile.timeoutMs});
    const candidates=(profile.makeCandidates??defaultCandidates)({groqApiKey,groqModel,sttApiKey,...providers});
    if(!Array.isArray(candidates)||candidates.length>4)throw Error('STT candidate list must be bounded to at most four attempts.');
    console.log(`\n🎧 Transcribing: ${audioPath}`);console.log(`   Language: ${language}`);
    const attempts=[];
    const aligned=await transcribeAndAlign({candidates,referenceText,aligner,retryOnAlignment:profile.retryOnAlignment===true,
      onAttempt:({index,raw,attempt})=>{
        attempts.push(attempt);
        if(raw){
          fs.writeFileSync(rawPath,JSON.stringify(raw,null,2));
          if(recordAttempts)fs.writeFileSync(path.join(attemptDir,`attempt-${index}.raw.json`),JSON.stringify(raw,null,2));
        }
        if(recordAttempts)fs.writeFileSync(path.join(attemptDir,'attempts.json'),JSON.stringify({...inputHashes,attempts},null,2));
        if(attempt.status!=='passed')console.error(`   ${attempt.provider}/${attempt.model??'default'}: ${attempt.status}`);
      }
    });
    if(recordAttempts&&(hash(fs.readFileSync(audioPath))!==inputHashes.audioSha256||hash(fs.readFileSync(scriptPath))!==inputHashes.scriptSha256))throw Error('Script/audio changed during transcription. Rerun with stable input.');
    const timeline=synchronizeTimelineWithAudio(audioPath,aligned.timeline);
    fs.writeFileSync(path.join(workspace.publicDir,'timeline.json'),JSON.stringify(timeline,null,2));
    const report=recordAttempts?{...aligned.report,status:'passed',...inputHashes,attempts:aligned.attempts}:{...aligned.report,status:'passed'};
    fs.writeFileSync(reportPath,JSON.stringify(report,null,2));
    console.log(`\n✅ Transcription complete\n   Segments: ${timeline.segments.length}\n   Words: ${timeline.words.length}\n   Duration: ${timeline.duration}s\n   Output: ${path.join(workspace.publicDir,'timeline.json')}`);
    return {...aligned,report};
  } catch(error) {
    if(recordAttempts&&error.raw)fs.writeFileSync(rawPath,JSON.stringify(error.raw,null,2));
    if(error.details){
      const report={status:'review_required',verbatim:false,...error.details,...(recordAttempts?{...inputHashes,attempts:error.attempts}:{})};
      fs.writeFileSync(reportPath,JSON.stringify(report,null,2));
      console.error(`Caption check: ${report.missing} missing, ${report.extra} extra, ${report.uncertain} uncertain/critical words.`);
      for(const issue of report.issues.slice(0,8))console.error(`  ${issue.start===undefined?'time unknown':issue.start.toFixed(2)+'s'} [${issue.kind}] script=${JSON.stringify(issue.reference??'')} STT=${JSON.stringify(issue.recognized??'')} context=${JSON.stringify(issue.context)}`);
      console.error(`Details: videos/${slug}/public/timeline.caption-check.json. STT spelling alone is not proof of wrong pronunciation.`);
    }else if(recordAttempts)fs.writeFileSync(reportPath,JSON.stringify({status:'failed',verbatim:false,message:error.message,...inputHashes,attempts:error.attempts},null,2));
    throw error;
  }
}
