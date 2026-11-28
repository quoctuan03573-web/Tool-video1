import React from 'react';
import { CHART_STYLE, TEXT } from './design';
import type { SubtitleGroup, SubtitleOptions } from './subtitles.mjs';

export const ChartSubtitles: React.FC<{ groups: SubtitleGroup[]; time: number; mode?: SubtitleOptions['mode'] }> = ({groups,time,mode='karaoke'}) => {
  const group=groups.find(cue=>time>=cue.start&&time<cue.end);
  if (!group) return null;
  let active=0;
  group.words.forEach((word,index)=>{if(time>=word.start)active=index;});
  return <div key={group.start} data-zone="subtitles" style={{position:'absolute',left:90,right:90,top:1530,height:150,display:'grid',placeItems:'center',opacity:Math.min(1,(time-group.start)/.085,(group.end-time)/.07)}}>
    <div data-text="subtitle" style={{fontFamily:CHART_STYLE.captionFont,fontSize:TEXT.caption.size,fontWeight:TEXT.caption.weight,fontSynthesis:'none',lineHeight:1.19,textAlign:'center',maxWidth:'100%',textShadow:'0 1px 4px #fff8e5'}}>
      {group.words.map((word,index)=><React.Fragment key={index}>{index>0?' ':''}<span style={{visibility:mode==='word'&&index>active?'hidden':'visible',color:word.color==='amber'?'#89510D':word.color==='teal'||mode==='karaoke'&&index===active?'#17665D':CHART_STYLE.ink}}>{word.word}</span></React.Fragment>)}
    </div>
  </div>;
};
