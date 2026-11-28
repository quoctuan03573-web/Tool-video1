import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

export async function loadSharedTranscription(root=process.cwd()) {
  const file=path.join(root,'scripts/transcription-core.mjs');
  if(!fs.existsSync(file))throw Error('Update the common workflow first: scripts/transcription-core.mjs API v1 is required. Do not copy an old private transcriber or bypass caption checks.');
  const core=await import(pathToFileURL(file).href);
  if(core.TRANSCRIPTION_API_VERSION!==1||typeof core.runTranscription!=='function'||typeof core.transcribeAndAlign!=='function')throw Error('Incompatible common transcription core. Update the workflow to API v1 before using this template.');
  return core;
}
