import { existsSync, mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { deriveSlug } from './slug';
import { loadConfig, type VideoConfig } from './config';
import { getTemplate } from './templates/registry';

export type PipelineStep = 'setup' | 'planner' | 'spec' | 'coder' | 'render';
export type AudioMode = 'template' | 'full' | 'music' | 'sfx' | 'voice-only';
export type VoiceProvider = 'gemini' | 'elevenlabs';

export const PIPELINE_STEPS: PipelineStep[] = ['setup', 'planner', 'spec', 'coder', 'render'];
const AUDIO_MODES = new Set<AudioMode>(['full', 'music', 'sfx', 'voice-only']);

export interface PipelineContext {
  context: string;
  slug: string;
  config: VideoConfig;
  videosDir: string;
  templateId: string;
  audioMode: AudioMode;
  voiceOverride?: {
    provider?: VoiceProvider;
    geminiVoice?: string;
    elevenLabsVoiceId?: string;
  };
}

export function parseGenVideoInput(input: string) {
  const tokens = input.trim().split(/\s+/).filter(Boolean);
  const contextParts: string[] = [];
  let templateId = 'creative/free-style';
  let audioMode: AudioMode = 'template';
  let geminiVoice: string | undefined;
  let elevenLabsVoiceId: string | undefined;

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];

    if (token === '/gen-video') continue;

    if (token === '--template') {
      const value = tokens[++i];
      if (!value) throw new Error('Error: --template requires a template ID.');
      templateId = value;
      continue;
    }
    if (token.startsWith('--template=')) {
      templateId = token.slice('--template='.length);
      if (!templateId) throw new Error('Error: --template requires a template ID.');
      continue;
    }

    if (token === '--audio') {
      const value = tokens[++i] as AudioMode | undefined;
      if (!value || !AUDIO_MODES.has(value)) {
        throw new Error('Error: --audio must be one of full, music, sfx, or voice-only.');
      }
      if (audioMode !== 'template') throw new Error('Error: repeated --audio value.');
      audioMode = value;
      continue;
    }
    if (token.startsWith('--audio=')) {
      const value = token.slice('--audio='.length) as AudioMode;
      if (!AUDIO_MODES.has(value)) {
        throw new Error('Error: --audio must be one of full, music, sfx, or voice-only.');
      }
      if (audioMode !== 'template') throw new Error('Error: repeated --audio value.');
      audioMode = value;
      continue;
    }

    if (token === '--gemini') {
      const value = tokens[++i];
      if (!value) throw new Error('Error: --gemini requires a voice name.');
      if (geminiVoice) throw new Error('Error: repeated --gemini value.');
      geminiVoice = value;
      continue;
    }
    if (token.startsWith('--gemini=')) {
      const value = token.slice('--gemini='.length);
      if (!value) throw new Error('Error: --gemini requires a voice name.');
      if (geminiVoice) throw new Error('Error: repeated --gemini value.');
      geminiVoice = value;
      continue;
    }

    if (token === '--elevenlabs') {
      const value = tokens[++i];
      if (!value) throw new Error('Error: --elevenlabs requires a voice ID.');
      if (elevenLabsVoiceId) throw new Error('Error: repeated --elevenlabs value.');
      elevenLabsVoiceId = value;
      continue;
    }
    if (token.startsWith('--elevenlabs=')) {
      const value = token.slice('--elevenlabs='.length);
      if (!value) throw new Error('Error: --elevenlabs requires a voice ID.');
      if (elevenLabsVoiceId) throw new Error('Error: repeated --elevenlabs value.');
      elevenLabsVoiceId = value;
      continue;
    }

    if (token.startsWith('--')) {
      throw new Error(`Error: unknown flag ${token}.`);
    }

    contextParts.push(token);
  }

  if (!getTemplate(templateId)) {
    throw new Error(`Error: unknown template ID: ${templateId}`);
  }

  const voiceOverride = geminiVoice || elevenLabsVoiceId
    ? {
        provider: geminiVoice && !elevenLabsVoiceId
          ? 'gemini' as const
          : elevenLabsVoiceId && !geminiVoice
            ? 'elevenlabs' as const
            : undefined,
        geminiVoice,
        elevenLabsVoiceId,
      }
    : undefined;

  return {
    context: contextParts.join(' '),
    templateId,
    audioMode: audioMode === 'template' ? 'voice-only' : audioMode,
    voiceOverride,
  };
}

export function createPipelineContext(input: string, rootDir: string = process.cwd()): PipelineContext {
  const parsed = parseGenVideoInput(input);

  if (!parsed.context.trim()) {
    throw new Error(
      'Error: context is required. Usage: /gen-video [--template <id>] [--audio=<mode>] [--gemini <voice-name>] [--elevenlabs <voice-id>] <context>',
    );
  }

  const slug = deriveSlug(parsed.context);
  const config = loadConfig();
  const videosDir = join(rootDir, 'videos', slug);

  if (existsSync(videosDir)) {
    throw new Error(`Conflict: directory already exists: videos/${slug}`);
  }

  return {
    context: parsed.context,
    slug,
    config,
    videosDir,
    templateId: parsed.templateId,
    audioMode: parsed.audioMode,
    voiceOverride: parsed.voiceOverride,
  };
}

export function setupDirectories(ctx: PipelineContext): void {
  mkdirSync(join(ctx.videosDir, 'output'), { recursive: true });
  mkdirSync(join(ctx.videosDir, 'script'), { recursive: true });
  for (const folder of ['public', 'src', '.work']) mkdirSync(join(ctx.videosDir, folder), { recursive: true });
  writeFileSync(join(ctx.videosDir, 'context.txt'), ctx.context, 'utf-8');
  writeFileSync(join(ctx.videosDir, 'template.txt'), ctx.templateId, 'utf-8');
  writeFileSync(join(ctx.videosDir, 'audio.txt'), ctx.audioMode, 'utf-8');
  if (ctx.voiceOverride) {
    writeFileSync(join(ctx.videosDir, 'voice.json'), JSON.stringify(ctx.voiceOverride, null, 2), 'utf-8');
  }
}

export async function executePipeline(
  context: string,
  stepExecutor: (step: PipelineStep, ctx: PipelineContext) => Promise<void>,
  rootDir: string = process.cwd()
): Promise<string> {
  const ctx = createPipelineContext(context, rootDir);
  setupDirectories(ctx);

  for (const step of PIPELINE_STEPS) {
    await stepExecutor(step, ctx);
  }

  return `Pipeline complete. Output: videos/${ctx.slug}/output/video.mp4`;
}
