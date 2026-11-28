import React from 'react';
import {gsap} from 'gsap';
import {useCurrentFrame} from 'remotion';

type Point = [number, number];

export const GsapPathMotion: React.FC<{
  from: Point; control: Point; to: Point; startFrame: number; durationFrames: number; color?: string;
}> = ({from, control, to, startFrame, durationFrames, color = '#12685E'}) => {
  const frame = useCurrentFrame();
  const motion = {position: 0};
  const timeline = gsap.timeline({paused: true});
  timeline.to(motion, {position: 1, duration: 1, ease: 'power2.inOut'});
  timeline.seek(Math.max(0, Math.min(1, (frame - startFrame) / Math.max(1, durationFrames))));
  timeline.kill();
  const t = motion.position, u = 1 - t;
  const point = (axis: 0 | 1) => u * u * from[axis] + 2 * u * t * control[axis] + t * t * to[axis];
  return <svg viewBox="0 0 900 540" width={900} height={540} aria-label="Chuyển động theo đường dẫn">
    <path d={`M ${from.join(' ')} Q ${control.join(' ')} ${to.join(' ')}`}
      fill="none" stroke={color} strokeOpacity={0.32} strokeWidth={3} strokeDasharray="8 14"/>
    {[from,to].map(([x,y],i) => <circle key={i} cx={x} cy={y} r={40} fill={color} fillOpacity={0.18}/>)}
    <circle data-qa-id="gsap-path-marker" data-qa-role="visual"
      cx={point(0)} cy={point(1)} r={25} fill={color} stroke="#fffaf0" strokeWidth={6}/>
  </svg>;
};
