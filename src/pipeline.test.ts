import { existsSync, mkdtempSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { createPipelineContext, parseGenVideoInput, setupDirectories } from './pipeline';
import { deriveSlug } from './slug';

let tempRoots: string[] = [];

afterEach(() => {
  for (const root of tempRoots) {
    rmSync(root, { recursive: true, force: true });
  }
  tempRoots = [];
});

function createTempRoot() {
  const root = mkdtempSync(join(tmpdir(), 'gen-video-pipeline-'));
  tempRoots.push(root);
  return root;
}

describe('deriveSlug', () => {
  it('removes Vietnamese diacritics before filtering folder names', () => {
    expect(deriveSlug('EFA không xoay cổ mà trên 5 nguyên nhân')).toMatch(
      /^\d{4}-\d{2}-\d{2}-efa-khong-xoay-co-ma-tren-5-nguyen$/,
    );
  });
});

describe('parseGenVideoInput', () => {
  it('supports a one-off Gemini voice without a template flag', () => {
    expect(parseGenVideoInput('/gen-video --gemini Achird noi dung video')).toEqual({
      context: 'noi dung video',
      templateId: 'creative/free-style',
      audioMode: 'voice-only',
      voiceOverride: {
        provider: 'gemini',
        geminiVoice: 'Achird',
        elevenLabsVoiceId: undefined,
      },
    });
  });

  it('keeps provider priority when both provider voices are supplied', () => {
    expect(parseGenVideoInput('/gen-video --gemini Achird --elevenlabs voice-123 noi dung')).toEqual({
      context: 'noi dung',
      templateId: 'creative/free-style',
      audioMode: 'voice-only',
      voiceOverride: {
        provider: undefined,
        geminiVoice: 'Achird',
        elevenLabsVoiceId: 'voice-123',
      },
    });
  });
});

describe('setupDirectories', () => {
  it('writes per-video voice overrides without changing global config', () => {
    const root = createTempRoot();
    const ctx = createPipelineContext(
      '/gen-video --template news/tech-dark --audio=voice-only --elevenlabs voice-123 noi dung video',
      root,
    );

    setupDirectories(ctx);
    expect(existsSync(join(ctx.videosDir, 'public'))).toBe(true);
    expect(existsSync(join(ctx.videosDir, 'src'))).toBe(true);
    expect(existsSync(join(root, 'public', ctx.slug))).toBe(false);

    expect(readFileSync(join(ctx.videosDir, 'context.txt'), 'utf-8')).toBe('noi dung video');
    expect(readFileSync(join(ctx.videosDir, 'template.txt'), 'utf-8')).toBe('news/tech-dark');
    expect(readFileSync(join(ctx.videosDir, 'audio.txt'), 'utf-8')).toBe('voice-only');
    expect(JSON.parse(readFileSync(join(ctx.videosDir, 'voice.json'), 'utf-8'))).toEqual({
      provider: 'elevenlabs',
      elevenLabsVoiceId: 'voice-123',
    });
  });
});
