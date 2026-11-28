import React from 'react';
import {AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {PAPER_COLORS, PAPER_FONTS} from './tokens';
import {IntrinsicIdeaReveal as IdeaReveal, type RevealMode} from './IdeaMotion';
import {assertCaptionFidelity} from './captionFidelity';
import {FittedSvgBox, type ContainmentRole} from '../../shared/TextContainment';

const progress = (frame: number, start: number, duration: number) => interpolate(frame, [start, start + Math.max(1, duration)], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
export interface PaperWord {word: string; start: number; end: number}
export interface PaperCaption {start: number; end: number; words: PaperWord[]}

/** Frame-based text reveal with invisible glyphs preserving the final line breaks. */
export const WrittenText: React.FC<{text: string; startFrame?: number; durationFrames?: number; fontSize?: number; color?: string; mode?: 'characters' | 'words' | 'instant' | 'fade'; style?: React.CSSProperties}> = ({text, startFrame = 0, durationFrames = 30, fontSize = 64, color = PAPER_COLORS.ink, mode = 'words', style}) => {
  const frame = useCurrentFrame();
  // NFC keeps Vietnamese combining accents together during reveal.
  const glyphs = mode === 'words' ? text.normalize('NFC').split(/(\s+)/) : Array.from(text.normalize('NFC'));
  const count = Math.floor(progress(frame, startFrame, durationFrames) * glyphs.length);
  const p = progress(frame, startFrame, durationFrames);
  return <div aria-label={text} style={{fontSize, lineHeight: 1.28, fontWeight: 600, color, whiteSpace: 'pre-wrap', overflowWrap: 'break-word', ...style, opacity: 1, clipPath: mode === 'fade' ? `inset(0 ${100*(1-p)}% 0 0)` : style?.clipPath}}>{glyphs.map((glyph, i) => <span key={i} style={{visibility: frame >= startFrame && (mode === 'instant' || mode === 'fade' || i < count) ? 'visible' : 'hidden'}}>{glyph}</span>)}</div>;
};

/** Draw one SVG stroke; normalized pathLength avoids DOM measurements. */
export const InkPath: React.FC<{d: string; startFrame?: number; durationFrames?: number; color?: string; strokeWidth?: number}> = ({d, startFrame = 0, durationFrames = 24, color = PAPER_COLORS.ink, strokeWidth = 5}) => {
  const frame = useCurrentFrame();
  return <path d={d} fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - progress(frame, startFrame, durationFrames)} />;
};

/** Illustration reveal is a wipe, not a claim to trace the contours of a bitmap. */
export const PaperImage: React.FC<{src: string; startFrame?: number; durationFrames?: number; mode?: RevealMode; style?: React.CSSProperties}> = ({src, startFrame = 0, durationFrames = 40, mode = 'fade', style}) => {
  return <IdeaReveal contentKind="visual" mode={mode} startFrame={startFrame} durationFrames={durationFrames} style={{width: '100%', height: '100%'}}><Img src={staticFile(src)} style={{width: '100%', height: '100%', objectFit: 'contain', ...style}} /></IdeaReveal>;
};

/** Input timestamps are global seconds from timeline.json. No fetching or render races. */
export const PaperCaptions: React.FC<{captions: PaperCaption[]}> = ({captions}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const time = frame / fps;
  const caption = captions.find((item) => time >= item.start && time < item.end);
  if (!caption) return null;
  return <div style={{position: 'absolute', left: 90, right: 90, bottom: 280, minHeight: 130, display: 'flex', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', alignContent: 'center', gap: '8px 12px', fontFamily: PAPER_FONTS.body, fontSize: 42, fontWeight: 600, lineHeight: 1.35, color: PAPER_COLORS.ink}}>{caption.words.map((word, i) => <span key={i} style={{visibility: time >= word.start ? 'visible' : 'hidden', background: time >= word.start && time < word.end ? PAPER_COLORS.highlight : 'transparent', borderRadius: 5, padding: '2px 4px'}}>{word.word}</span>)}</div>;
};

export interface PaperSceneProps {children: React.ReactNode; durationFrames: number; transitionFrames?: number}
/** Use inside a Sequence. The background stays opaque at scene boundaries. */
export const PaperScene: React.FC<PaperSceneProps> = ({children, durationFrames, transitionFrames = 10}) => {
  const frame = useCurrentFrame();
  const edge = Math.max(1, Math.min(transitionFrames, Math.floor(durationFrames / 4)));
  const reveal = progress(frame, 0, edge);
  return <AbsoluteFill style={{clipPath: `inset(0 ${100*(1-reveal)}% 0 0)`, transform: `translateY(${12 * (1 - reveal)}px)`}}>{children}</AbsoluteFill>;
};

/** Pixel-perfect self-sizing tag/node in Clear's exact paper + terracotta/ink design system. */
export const PaperFittedTag: React.FC<{
  cx: number;
  cy: number;
  text: string;
  role?: ContainmentRole;
  accent?: boolean;
  fontSize?: number;
  opacity?: number;
  maxWidth?: number;
}> = ({cx, cy, text, role = 'badge', accent = false, fontSize = 28, opacity = 1, maxWidth = 760}) => (
  <FittedSvgBox
    cx={cx}
    cy={cy}
    text={text}
    role={role}
    fontSize={fontSize}
    fontFamily={PAPER_FONTS.body}
    fontWeight={700}
    fill={accent ? PAPER_COLORS.accent : PAPER_COLORS.paper}
    stroke={accent ? PAPER_COLORS.accent : PAPER_COLORS.ink}
    strokeWidth={3}
    textColor={accent ? PAPER_COLORS.paper : PAPER_COLORS.ink}
    maxWidth={maxWidth}
    opacity={opacity}
  />
);

/** Keep voice, music, and the project's existing watermark in Video.tsx/VideoContent.tsx. */
export const IllustratedPaperLayout: React.FC<{children: React.ReactNode; captions?: PaperCaption[]; approvedScript?:string; showSubtitles?: boolean}> = ({children, captions = [], approvedScript, showSubtitles = process.env.SHOW_SUBTITLES !== 'false'}) => {
  const {width, height} = useVideoConfig();
  if(showSubtitles)assertCaptionFidelity(captions,approvedScript);
  const scale = Math.min(width / 1080, height / 1920);
  return <AbsoluteFill style={{backgroundColor: PAPER_COLORS.paper, overflow: 'hidden'}}><div data-paper-canvas style={{position: 'absolute', width: 1080, height: 1920, left: (width - 1080 * scale) / 2, top: (height - 1920 * scale) / 2, transform: `scale(${scale})`, transformOrigin: 'top left', fontFamily: PAPER_FONTS.body, color: PAPER_COLORS.ink}}>{children}{showSubtitles && <PaperCaptions captions={captions} />}</div></AbsoluteFill>;
};
