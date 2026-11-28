export interface SubtitleWord {
  word: string;
  start: number;
  end: number;
  color?: 'teal' | 'amber';
}
export interface SubtitleGroup {
  start: number;
  end: number;
  words: SubtitleWord[];
}
export interface SubtitleOptions {
  mode?: 'karaoke' | 'word' | 'phrase';
  keywords?: {text: string; color?: 'teal' | 'amber'}[];
  phrases?: string[];
}
export function segmentSubtitles(words: SubtitleWord[], options?: SubtitleOptions): SubtitleGroup[];

