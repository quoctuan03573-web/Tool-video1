import React from 'react';
import type {SceneBrief} from './motion';

export type PaperAudioMode = 'voice-only';
export interface PaperTransitionCue {sceneId: string; src: string; durationFrames: number; volume?: number; reason: string}
export interface PaperAudioPlan {mode: PaperAudioMode; cues: PaperTransitionCue[]; templateSfxEnabled?: boolean; omissionReason?: string}
export const PAPER_SFX_DEFAULT_VOLUME = 0;
export const PAPER_SFX_MAX_VOLUME = 0;

export function transitionSfxGain(_frame: number, _durationFrames: number, _volume = 0) {
  return 0;
}

export function validateTransitionAudio(
  mode: string,
  cues: PaperTransitionCue[],
  _briefs: SceneBrief[],
  _fps: number,
  _templateSfxEnabled = false,
  _omissionReason?: string,
) {
  if (mode !== 'voice-only') {
    throw Error(`SFX_AND_BGM_PERMANENTLY_REMOVED: audio mode "${mode}" is no longer supported; production is narration-only (voice-only).`);
  }
  if (cues && cues.length > 0) {
    throw Error('SFX_AND_BGM_PERMANENTLY_REMOVED: transition SFX cues are permanently removed; omit all cues.');
  }
}

/**
 * Permanent Narration-Only Contract: transition SFX playback has been permanently removed.
 * Visual transitions remain 100% active; audio is owned solely by the canonical narration track.
 */
export const PaperTransitionAudio: React.FC<PaperAudioPlan & {sceneBriefs: SceneBrief[]}> = ({
  mode,
  cues,
  sceneBriefs,
}) => {
  validateTransitionAudio(mode, cues, sceneBriefs, 30);
  return null;
};
