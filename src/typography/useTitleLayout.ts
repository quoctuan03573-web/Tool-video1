import {useEffect,useState} from 'react';
import {delayRender,continueRender,cancelRender} from 'remotion';
import {layoutTitle,type TitleEmphasis} from './title-quality.mjs';
const cache=new Map<string,ReturnType<typeof layoutTitle>>();
export function useTitleLayout(text:string,fontFamily:string,fontSize:number,width:number,emphasis:TitleEmphasis[]=[],protectedGroups:string[]=[]){
 const key=JSON.stringify([text,fontFamily,fontSize,width,emphasis,protectedGroups]);
 const [handle]=useState(()=>delayRender('Resolve title fonts and semantic wrapping'));
 const [layout,setLayout]=useState(()=>cache.get(key));
 useEffect(()=>{let live=true;async function resolve(){
  await document.fonts.load(`700 ${fontSize}px ${fontFamily}`,text);await document.fonts.ready;
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas title measurement unavailable');
  let result=cache.get(key);if(!result){result=layoutTitle({text,width,fontSize,minFontSize:Math.min(38,fontSize),maxLines:2,emphasis,protectedGroups,measure:(value,size)=>{ctx.font=`700 ${size}px ${fontFamily}`;return ctx.measureText(value).width;}});cache.set(key,result);}
  if(result.status!=='PASS')throw new Error(result.reason);if(live){setLayout(result);continueRender(handle);}
 }resolve().catch(cancelRender);return()=>{live=false;};},[key,handle]);
 return layout;
}
