// Shared CLI: neutral transport/storage; retain the existing common aligner
// and configured provider fallback. Template profiles are opt-in, never global.
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {alignCaptions} from './caption-align.mjs';
import {runTranscription} from './transcription-core.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const [, ,slug,...extra]=process.argv;
try {
  if(!slug||extra.length)throw Error('Usage: node scripts/transcribe.mjs <slug>');
  await runTranscription({root,slug,aligner:alignCaptions});
}catch(error){console.error(`\n❌ Transcription failed: ${error.message}`);process.exitCode=1;}
