import fs from 'node:fs';import path from 'node:path';import {build} from 'esbuild';import {chromium} from 'playwright';
import {segmentSubtitles} from '../src/templates/creative/synthetic/subtitles.mjs';import {checksum,atomicJson} from './scene-asset-cache.mjs';
export async function prepareContinuousCaptions(project,base,theme){
 if(!theme)throw Error('Select and implement the new template caption theme/adapter before preparation');
 fs.writeFileSync(path.join(base,'src/Root.tsx'),"import './ContinuousRoot';\n");
 const timeline=JSON.parse(fs.readFileSync(path.join(base,'public/timeline.json'))),groups=segmentSubtitles(timeline.words);
 const bundled=await build({stdin:{contents:`import {layoutTitle} from './src/typography/title-quality.mjs';window.layout=layoutTitle;`,resolveDir:project},bundle:true,write:false});
 const browser=await chromium.launchPersistentContext(path.join(base,'.work/caption-measurement'),{headless:true,executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe'});
 try{const page=await browser.newPage();await page.addScriptTag({content:bundled.outputFiles[0].text});
 const measured=await page.evaluate(async ({groups,theme})=>{await document.fonts.load(`700 ${theme.fontSize}px "${theme.fontFamily}"`,'Tiếng Việt · Ắ Ệ Ữ');await document.fonts.ready;const ctx=document.createElement('canvas').getContext('2d');return groups.map((group,index)=>{const text=group.words.map(w=>w.word).join(' ');const layout=window.layout({text,width:theme.maxWidth,fontSize:theme.fontSize,minFontSize:theme.fontSize,maxLines:2,measure:(text,size)=>{ctx.font=`700 ${size}px "${theme.fontFamily}"`;return ctx.measureText(text).width;}});if(layout.status!=='PASS')throw Error('Subtitle cannot fit: '+text);let cursor=0;return {...group,id:'caption-'+index,lines:layout.lines.map(l=>l.text),words:group.words.map(w=>{const start=text.indexOf(w.word,cursor);cursor=start+w.word.length;const lineIndex=layout.lines.findIndex(l=>start>=l.start&&start<l.end);if(lineIndex<0)throw Error('Caption grouping mismatch');return {...w,lineIndex};})};});},{groups,theme});
 atomicJson(path.join(base,'config/chart-subtitles.json'),measured);atomicJson(path.join(base,'config/native-caption-track.json'),{audioSha256:checksum(path.join(base,'public/voice.mp3')),segments:measured.map(g=>({...g,words:g.words.map(w=>({...w,text:w.word}))}))});
 }finally{await browser.close();}
}
