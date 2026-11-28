import React from 'react';
import {VisualObject,VisualStage,TextBlock,DataText,CHART_STYLE as S,factValue,formatFact,sampleTrack,type CustomVisuals,type FreeVisualProps} from '../../../../src/templates/creative/template-chart';

/** An example-specific component. New videos can register entirely different components here. */
const EvidenceDial:React.FC<FreeVisualProps>=({time,width,height,facts})=>{
  const value=sampleTrack(0,[{property:'value',at:.8,duration:1,to:{factRef:'alpha'},ease:'smooth'}],time,facts);
  const alpha=facts.find(f=>f.id==='alpha')!,threshold=facts.find(f=>f.id==='threshold')!;
  const point=(n:number,r:number)=>({x:398+Math.cos(Math.PI*(1-n))*r,y:410-Math.sin(Math.PI*(1-n))*r});
  const tip=point(value,315),tickA=point(factValue(facts,'threshold'),335),tickB=point(factValue(facts,'threshold'),375);
  return <VisualStage width={width} height={height}>
    <VisualObject id="dial" graphic box={{x:70,y:80,width:796,height:460}}>
      <svg width="100%" height="100%" viewBox="0 0 796 460">
        <path d="M28 410 A370 370 0 0 1 768 410" fill="none" stroke="#E8E5DB" strokeWidth={25}/>
        <path d="M28 410 A370 370 0 0 1 768 410" fill="none" stroke={S.accent} strokeWidth={25} pathLength={1} strokeDasharray={`${value} 1`}/>
        <line x1={398} y1={410} x2={tip.x} y2={tip.y} stroke={S.ink} strokeWidth={9} strokeLinecap="round"/>
        <circle cx={398} cy={410} r={17} fill={S.ink}/>
        {time>=2.1&&<line x1={tickA.x} y1={tickA.y} x2={tickB.x} y2={tickB.y} stroke={S.ink} strokeWidth={6}/>}
      </svg>
    </VisualObject>
    {time>=.8&&<VisualObject id="dial-value" box={{x:330,y:565,width:280,height:100}}><DataText fact={alpha} value={value} width={280} role="title"/></VisualObject>}
    {time>=2.1&&<VisualObject id="dial-threshold" box={{x:300,y:715,width:380,height:70}}><DataText fact={threshold} prefix="Mốc " width={380} role="label"/></VisualObject>}
    {time>=2.8&&<VisualObject id="dial-action" box={{x:220,y:850,width:520,height:80}}><TextBlock text="Xem lại thang đo" width={520} role="section"/></VisualObject>}
  </VisualStage>;
};
export const customVisuals:CustomVisuals={EvidenceDial};
