import {alignCaptions} from './caption-align.mjs';
import {loadSharedTranscription} from './shared-transcription.mjs';
export {recognitionCandidates} from './caption-profile.mjs';
export async function transcribeAndAlign(options) {
  const core=await loadSharedTranscription();
  return core.transcribeAndAlign({...options,aligner:alignCaptions,retryOnAlignment:true});
}
