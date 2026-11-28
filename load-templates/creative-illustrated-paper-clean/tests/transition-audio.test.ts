import {expect,it} from 'vitest';
import {transitionSfxGain,validateTransitionAudio,type PaperTransitionCue} from '../src/templates/creative/illustrated-paper-clean/TransitionAudio';
import type {SceneBrief} from '../src/templates/creative/illustrated-paper-clean/motion';
const briefs=[{id:'hook',startFrame:0,durationFrames:200},{id:'body',startFrame:200,durationFrames:200}] as SceneBrief[];
const cue:PaperTransitionCue={sceneId:'body',src:'sfx/checked-short.mp3',durationFrames:18,reason:'One meaningful chapter change'};
it('applies a deterministic quiet envelope with silent endpoints instead of an abrupt cut',()=>{
  expect(transitionSfxGain(0,18)).toBe(0);expect(transitionSfxGain(17,18)).toBe(0);
  expect(transitionSfxGain(-1,18)).toBe(0);expect(transitionSfxGain(18,18)).toBe(0);
  const end=transitionSfxGain(16,18),middle=transitionSfxGain(9,18);
  expect(end).toBeGreaterThan(0);expect(end).toBeLessThan(middle);expect(middle).toBe(0.12);
  expect(transitionSfxGain(1,18)).toBe(transitionSfxGain(16,18));
  expect(transitionSfxGain(9,18)).toBe(middle); // seek backwards, then forward
  expect(()=>transitionSfxGain(3,18,0.65)).toThrow('0.18');
});
it('honors SFX-disabled audio modes and allows justified omission instead of decorative cues',()=>{
  for(const mode of ['music','voice-only','template'] as const){expect(()=>validateTransitionAudio(mode,[],briefs,30)).not.toThrow();expect(()=>validateTransitionAudio(mode,[cue],briefs,30)).toThrow('disables');}
  for(const mode of ['full','sfx'] as const){expect(()=>validateTransitionAudio(mode,[cue],briefs,30)).not.toThrow();expect(()=>validateTransitionAudio(mode,[],briefs,30,false,'All scene changes are quiet continuations')).not.toThrow();}
});
it('rejects the legacy buzzing asset, unbounded gain and poorly clipped cue timing',()=>{
  expect(()=>validateTransitionAudio('sfx',[{...cue,src:'assets/creative/sfx/soft-whoosh.wav'}],briefs,30)).toThrow('180 Hz');
  for(const name of ['tech-ping','cursor-click'])expect(()=>validateTransitionAudio('sfx',[{...cue,src:`assets/creative/sfx/${name}.wav`}],briefs,30)).toThrow('UI ping/click');
  expect(()=>validateTransitionAudio('sfx',[{...cue,volume:0.65}],briefs,30)).toThrow('0.18');
  expect(()=>validateTransitionAudio('sfx',[{...cue,durationFrames:2}],briefs,30)).toThrow('six frames');
  expect(()=>validateTransitionAudio('sfx',[{...cue,durationFrames:90}],briefs,30)).toThrow('two seconds');
});
it('rejects duplicate/opening cues and remote/nonlocal sources',()=>{
  expect(()=>validateTransitionAudio('sfx',[cue,cue],briefs,30)).toThrow('at most one');
  expect(()=>validateTransitionAudio('sfx',[{...cue,sceneId:'hook'}],briefs,30)).toThrow('real scene boundary');
  for(const src of ['https://example.com/a.wav','../escape.wav','C:\\sound.wav'])expect(()=>validateTransitionAudio('sfx',[{...cue,src}],briefs,30)).toThrow('local public-relative');
});
