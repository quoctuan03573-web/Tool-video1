import React from 'react';

type Word = {word: string; start: number; end: number; lineIndex?: number};
type Cue = {id?: string; start: number; end: number; lines?: string[]; words: Word[]};

export function activeCaptionIndex(groups: Cue[], time: number): number {
  let low = 0;
  let high = groups.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (groups[middle].start <= time) low = middle + 1;
    else high = middle;
  }
  const index = low - 1;
  return index >= 0 && time < groups[index].end + .25 ? index : -1;
}

/** Timestamps need not be unique. Use source order for word identity and remount on cue changes. */
export const ContinuousCaptions: React.FC<{
  groups: Cue[]; time: number; ink: string; accent: string; font?: string;
}> = ({groups, time, ink, accent, font = 'Times New Roman'}) => {
  const index = activeCaptionIndex(groups, time);
  const cue = groups[index];
  const lines = cue ? (cue.lines ?? ['']).map((_, line) =>
    cue.words.filter(word => (word.lineIndex ?? 0) === line)) : [];
  return (
    <div data-qa-id="subtitle-region" data-qa-role="subtitle" style={{
      position: 'absolute', left: 90, top: 1530, width: 900, height: 190,
      display: 'grid', placeItems: 'center', fontFamily: font, fontSize: 46,
      fontWeight: 700, fontSynthesis: 'none', lineHeight: 1.2, color: ink, textAlign: 'center',
    }}>
      {cue && <div key={index} data-caption-id={cue.id ?? index}>
        {lines.map((words, line) => (
          <div key={line} data-caption-line={line} style={{whiteSpace: 'pre'}}>
            {words.map((word, position) => (
              <React.Fragment key={position}>
                {position > 0 ? ' ' : ''}
                <span style={{color: time >= word.start && time < word.end ? accent : ink}}>
                  {word.word}
                </span>
              </React.Fragment>
            ))}
          </div>
        ))}
      </div>}
    </div>
  );
};
