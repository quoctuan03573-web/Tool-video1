export interface SubtitleWord {word:string;start:number;end:number;color?:'teal'|'amber'}
export interface SubtitleGroup {words:SubtitleWord[];start:number;end:number}
export interface SubtitleOptions {phrases?:string[];keywords?:{text:string;color:'teal'|'amber'}[];mode?:'phrase'|'word'|'karaoke'}
export function segmentSubtitles(words:SubtitleWord[],options?:SubtitleOptions):SubtitleGroup[];
