import React from 'react';
import {SYNTHETIC_STYLE, TEXT} from './design';
import type {SubtitleGroup, SubtitleOptions} from './subtitles.mjs';

export const SyntheticSubtitles: React.FC<{
  groups: SubtitleGroup[];
  time: number;
  mode?: SubtitleOptions['mode'];
}> = ({groups, time, mode = 'karaoke'}) => {
  const group = groups.find(cue => time >= cue.start && time < cue.end);
  if (!group) return null;
  let active = 0;
  group.words.forEach((word, index) => {
    if (time >= word.start) active = index;
  });
  return (
    <div
      key={group.start}
      data-zone="subtitles"
      style={{
        position: 'absolute',
        left: 84,
        right: 84,
        top: 1528,
        height: 154,
        display: 'grid',
        placeItems: 'center',
        opacity: Math.min(1, (time - group.start) / 0.08, (group.end - time) / 0.065),
      }}
    >
      <div
        data-text="subtitle"
        style={{
          fontFamily: SYNTHETIC_STYLE.captionFont,
          fontSize: TEXT.caption.size,
          fontWeight: TEXT.caption.weight,
          fontSynthesis: 'none',
          lineHeight: 1.22,
          textAlign: 'center',
          maxWidth: '100%',
          padding: '8px 20px',
          borderRadius: 16,
          backgroundColor: 'rgba(249, 243, 229, 0.86)',
          boxShadow: '0 2px 10px rgba(34, 49, 43, 0.07)',
        }}
      >
        {group.words.map((word, index) => {
          const isCurrent = index === active;
          const color =
            word.color === 'amber'
              ? '#A85512'
              : word.color === 'teal' || (mode === 'karaoke' && isCurrent)
                ? '#14635A'
                : SYNTHETIC_STYLE.ink;
          return (
            <React.Fragment key={index}>
              {index > 0 ? ' ' : ''}
              <span
                style={{
                  display: 'inline-block',
                  visibility: mode === 'word' && index > active ? 'hidden' : 'visible',
                  color,
                  textDecoration: word.color ? 'underline 3px rgba(23, 102, 93, 0.28)' : undefined,
                }}
              >
                {word.word}
              </span>
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

export const ChartSubtitles = SyntheticSubtitles;

