import React from 'react';
import {RMIF_PALETTE as P} from './theme';

export interface KaraokeWordItem {
  id: string;
  text: string;
  start: number;
  end: number;
  segmentId?: string;
  lineIndex: number;
  wordIndex: number;
}

export interface KaraokeSegmentSpec {
  id: string;
  start: number;
  end: number;
  lines: string[];
  words: KaraokeWordItem[];
  karaokeMode?: 'word' | 'phrase' | 'off';
  phraseWindowSize?: number;
}

export interface AcademicKaraokeSubtitleProps {
  segment?: KaraokeSegmentSpec | null;
  timeSec: number;
  fontFamily?: string;
  fontSizePx?: number;
  textColor?: string;
  activeTextColor?: string;
  activeBgColor?: string;
  plateBgColor?: string;
  showPlate?: boolean;
  topPx?: number;
  stableRegion?:boolean;
}

/**
 * Word-synchronized Academic Karaoke Subtitle renderer.
 * - Times New Roman Bold (700) with full Vietnamese diacritics support.
 * - Default dark navy ink (#203239); active spoken word in deep teal (#006C65)
 *   with soft rounded warm-yellow highlight (#F7D773 @ 0.78 alpha over #FFF9EB, WCAG >= 4.75:1).
 * - Zero layout shift: every word box reserves identical padding & baseline geometry
 *   so highlighting NEVER shifts horizontal position, baseline, or line wrapping.
 */
export const AcademicKaraokeSubtitle: React.FC<AcademicKaraokeSubtitleProps> = ({
  segment,
  timeSec,
  fontFamily = '"Times New Roman", Georgia, serif',
  fontSizePx = 46,
  textColor = P.subtitleText,
  activeTextColor = P.subtitleHighlight,
  activeBgColor = P.subtitleHighlightBg,
  plateBgColor = P.subtitlePlate,
  showPlate = true,
  topPx = 1548,
  stableRegion = false,
}) => {
  if ((!segment || !Array.isArray(segment.words) || segment.words.length === 0) && !stableRegion) {
    return null;
  }

  const words = segment?.words??[];
  const mode = segment?.karaokeMode ?? 'word';

  // Resolve strictly at most 1 active word (or 1 phrase bucket in 'phrase' mode) at timeSec
  let activeIdx = -1;
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const nextStart = i + 1 < words.length ? words[i + 1].start : (segment?.end??timeSec) + 0.001;
    if (timeSec >= w.start && timeSec < Math.min(nextStart,w.end)) {
      activeIdx = i;
      break;
    }
  }

  const activeSet = new Set<number>();
  if (activeIdx >= 0 && mode !== 'off') {
    if (mode === 'phrase') {
      const win = Math.max(1, Math.min(5, segment?.phraseWindowSize ?? 2));
      const startBucket = Math.floor(activeIdx / win) * win;
      for (let k = startBucket; k < Math.min(words.length, startBucket + win); k++) {
        activeSet.add(k);
      }
    } else {
      activeSet.add(activeIdx);
    }
  }

  // Group words strictly by their frozen precomputed lineIndex so wrapping NEVER changes
  const lineCount = Math.max(1, ...words.map(w => (w.lineIndex ?? 0) + 1));
  const lines: KaraokeWordItem[][] = Array.from({length: lineCount}, () => []);
  for (const w of words) {
    const li = Math.max(0, Math.min(lineCount - 1, w.lineIndex ?? 0));
    lines[li].push(w);
  }

  const activeWordText = activeIdx >= 0 ? words[activeIdx].text : '';

  return (
    <div
      style={{
        position: 'absolute',
        left: 72,
        right: 72,
        top: topPx,
        display: 'flex',
        justifyContent: 'center',
        pointerEvents: 'none',
        zIndex: 40,
      }}
    >
      <div
        data-qa-id="academic-karaoke-subtitle"
        data-qa-role="subtitle"
        data-active-word-index={String(activeIdx)}
        data-active-word-text={activeWordText}
        data-active-count={String(activeSet.size)}
        style={{
          maxWidth: stableRegion?936:880,
          width:stableRegion?936:undefined,
          height:stableRegion?164:undefined,
          justifyContent:stableRegion?'center':undefined,
          padding: showPlate ? '14px 26px' : '8px 14px',
          borderRadius: 18,
          backgroundColor: showPlate ? plateBgColor : 'transparent',
          border: showPlate ? '1.5px solid rgba(0, 108, 101, 0.22)' : 'none',
          boxShadow: showPlate ? '0 6px 18px rgba(32, 50, 57, 0.08)' : 'none',
          fontFamily,
          fontSize: fontSizePx,
          fontWeight: 700,
          lineHeight: 1.38,
          color: textColor,
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 4,
        }}
      >
        {lines.map((lineWords, li) => (
          <div
            key={`kline-${li}`}
            data-qa-line-index={String(li)}
            style={{
              display: 'flex',
              flexWrap: 'nowrap',
              justifyContent: 'center',
              alignItems: 'baseline',
              whiteSpace: 'nowrap',
            }}
          >
            {lineWords.map(w => {
              const isActive = activeSet.has(w.wordIndex);
              return (
                <span
                  key={w.id}
                  data-qa-word-index={String(w.wordIndex)}
                  data-qa-word-active={isActive ? 'true' : 'false'}
                  style={{
                    display: 'inline-block',
                    padding: '2px 7px',
                    margin: '0 1px',
                    borderRadius: 10,
                    lineHeight: 1.26,
                    verticalAlign: 'baseline',
                    color: isActive ? activeTextColor : textColor,
                    backgroundColor: isActive ? activeBgColor : 'transparent',
                  }}
                >
                  {w.text}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
