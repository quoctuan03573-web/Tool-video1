// Template wrapper: common service/storage, selected template policy only.
import fs from 'node:fs';
import path from 'node:path';
import {videoWorkspace} from './video-workspace.mjs';
import {assertPaperTemplate} from './template-scope.mjs';
import {alignCaptions} from './caption-align.mjs';
import {captionProfile} from './caption-profile.mjs';
import {loadSharedTranscription} from './shared-transcription.mjs';
const root=fs.realpathSync(process.cwd());
const [, ,slug,...extra]=process.argv;
try {
  if(!slug||extra.length)throw Error('Usage: node src/templates/creative/illustrated-paper-clean/transcribe.mjs <slug>');
  if(!fs.existsSync(path.join(root,'src/templates/registry.ts')))throw Error('Run template transcription from the host project root.');
  assertPaperTemplate(videoWorkspace(root,slug).base);
  const core=await loadSharedTranscription(root);
  await core.runTranscription({root,slug,aligner:alignCaptions,profile:captionProfile});
}catch(error){console.error(`\n❌ ${error.details?'Caption alignment needs audio review':'Transcription failed'}: ${error.message}`);process.exitCode=1;}
