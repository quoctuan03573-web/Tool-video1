import {spawnSync} from 'node:child_process';
import fs from 'node:fs';

export const AUDIO_TIMEBASE = 'microseconds';
export const MAX_TAIL_PADDING_US = 500_000; // 0.5s bounded end hold

export function secToUs(seconds) {
  if (!Number.isFinite(seconds)) return 0;
  return Math.round(seconds * 1_000_000);
}

export function usToSec(us) {
  return Number((us / 1_000_000).toFixed(6));
}

/**
 * Aligns integer microseconds to a frame boundary (ceiling) without cumulative rounding drift.
 */
export function alignUsToFrameCeil(durationUs, fps = 30) {
  const frames = Math.max(1, Math.ceil((durationUs * fps) / 1_000_000));
  const alignedUs = Math.round((frames * 1_000_000) / fps);
  return {frames, alignedUs};
}

/**
 * Measures true decoded audio duration (immune to VBR MP3 header mis-estimation)
 * alongside container metadata duration via ffprobe + ffmpeg null decode.
 */
export function probeAudioTimeline(audioPath, {fps = 30} = {}) {
  if (!fs.existsSync(audioPath)) {
    throw new Error(`Audio file not found: ${audioPath}`);
  }

  // 1. Container & stream metadata via ffprobe
  const probe = spawnSync(
    'ffprobe',
    ['-v', 'error', '-show_entries', 'format=duration,bit_rate,format_name:stream=duration,codec_name,sample_rate,start_time', '-of', 'json', audioPath],
    {encoding: 'utf8', windowsHide: true},
  );
  if (probe.error || probe.status !== 0) {
    throw new Error(`ffprobe failed on ${audioPath}: ${probe.stderr || probe.error?.message}`);
  }
  const meta = JSON.parse(probe.stdout);
  const stream = meta.streams?.[0] ?? {};
  const containerDurationSec = Number(meta.format?.duration ?? stream.duration ?? 0);
  const containerDurationUs = secToUs(containerDurationSec);

  // 2. True decoded PCM duration via ffmpeg null decode (exact sample count, immune to VBR header drift)
  const dec = spawnSync(
    'ffmpeg',
    ['-v', 'info', '-i', audioPath, '-f', 'null', '-'],
    {encoding: 'utf8', windowsHide: true},
  );
  let decodedDurationUs = containerDurationUs;
  if (!dec.error && dec.status === 0) {
    const matches = [...String(dec.stderr ?? '').matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)];
    if (matches.length > 0) {
      const m = matches[matches.length - 1];
      const decSec = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
      if (Number.isFinite(decSec) && decSec > 0) {
        decodedDurationUs = secToUs(decSec);
      }
    }
  }

  // Prefer the exact ffprobe stream/format duration when within 15ms of decoded null time (ffprobe has microsecond precision vs ffmpeg's 10ms time= printout),
  // otherwise trust decodedDurationUs (e.g., broken/missing VBR header).
  const canonicalDurationUs =
    Math.abs(containerDurationUs - decodedDurationUs) <= 15_000 && containerDurationUs > 0
      ? containerDurationUs
      : Math.max(decodedDurationUs, containerDurationUs);

  const {frames, alignedUs} = alignUsToFrameCeil(canonicalDurationUs, fps);

  return {
    timebase: AUDIO_TIMEBASE,
    codec: stream.codec_name ?? 'unknown',
    sampleRate: Number(stream.sample_rate ?? 0) || null,
    encoderDelaySec: Number(stream.start_time ?? 0) || 0,
    containerDurationUs,
    decodedDurationUs,
    canonicalDurationUs,
    canonicalDurationSec: usToSec(canonicalDurationUs),
    fps,
    frameCount: frames,
    frameAlignedDurationUs: alignedUs,
    containerVsDecodedDeltaMs: Number(((containerDurationUs - decodedDurationUs) / 1000).toFixed(3)),
  };
}

/**
 * Normalizes an STT timeline object against the real probed audio file so
 * timeline.duration, spokenEndUs, tailSilenceUs, and CapCut duration stay in lockstep.
 */
export function synchronizeTimelineWithAudio(audioPath, timeline, {fps = 30} = {}) {
  const probe = probeAudioTimeline(audioPath, {fps});
  const words = Array.isArray(timeline.words) ? timeline.words : [];
  // Audio cannot play past the true decoded PCM duration; if STT word-end slightly overshoots
  // due to Whisper chunk-boundary rounding, clamp only the overshoot to canonicalDurationUs.
  const canonicalUs = probe.canonicalDurationUs;
  const canonicalSec = usToSec(canonicalUs);
  const clampedWords = words.map(w => ({
    ...w,
    start: Math.min(w.start, canonicalSec),
    end: Math.min(w.end, canonicalSec),
  }));
  const lastWord = clampedWords.length > 0 ? clampedWords[clampedWords.length - 1] : null;
  const spokenEndUs = lastWord ? secToUs(lastWord.end) : 0;
  const tailSilenceUs = Math.max(0, canonicalUs - spokenEndUs);

  const sttReportedUs = secToUs(timeline.duration ?? 0);
  const deltaMs = Number(((canonicalUs - sttReportedUs) / 1000).toFixed(3));

  return {
    ...timeline,
    words: clampedWords,
    duration: canonicalSec,
    audioSync: {
      timebase: AUDIO_TIMEBASE,
      codec: probe.codec,
      sampleRate: probe.sampleRate,
      encoderDelaySec: probe.encoderDelaySec,
      containerDurationUs: probe.containerDurationUs,
      decodedDurationUs: probe.decodedDurationUs,
      sttReportedDurationUs: sttReportedUs,
      spokenEndUs,
      tailSilenceUs,
      canonicalDurationUs: canonicalUs,
      fps,
      frameCount: alignUsToFrameCeil(canonicalUs, fps).frames,
      frameAlignedDurationUs: alignUsToFrameCeil(canonicalUs, fps).alignedUs,
      sttVsCanonicalDeltaMs: deltaMs,
    },
  };
}

/**
 * Verifies end-of-audio safety invariants:
 * - No final syllable clipped (spokenEndUs <= timelineDurationUs)
 * - No subtitle exceeding timeline
 * - Bounded tail padding (<= 500ms)
 */
export function verifyAudioEndSafety({decodedDurationUs, spokenEndUs, lastSubtitleEndUs, timelineDurationUs}) {
  const issues = [];
  if (timelineDurationUs <= 0) {
    issues.push({code: 'NON_POSITIVE_TIMELINE', message: 'Timeline duration must be > 0.'});
  }
  if (spokenEndUs > timelineDurationUs + 10_000) {
    issues.push({
      code: 'FINAL_SYLLABLE_CLIPPED',
      message: `Spoken content ends at ${usToSec(spokenEndUs)}s, exceeding timeline ${usToSec(timelineDurationUs)}s by ${((spokenEndUs - timelineDurationUs) / 1000).toFixed(1)}ms.`,
    });
  }
  if (lastSubtitleEndUs > timelineDurationUs + 10_000) {
    issues.push({
      code: 'SUBTITLE_EXCEEDS_TIMELINE',
      message: `Last subtitle ends at ${usToSec(lastSubtitleEndUs)}s > timeline ${usToSec(timelineDurationUs)}s.`,
    });
  }
  if (timelineDurationUs - decodedDurationUs > MAX_TAIL_PADDING_US) {
    issues.push({
      code: 'EXCESSIVE_TAIL_PADDING',
      message: `Timeline extends ${((timelineDurationUs - decodedDurationUs) / 1000).toFixed(1)}ms beyond decoded audio (max ${MAX_TAIL_PADDING_US / 1000}ms).`,
    });
  }
  return {ok: issues.length === 0, issues};
}

