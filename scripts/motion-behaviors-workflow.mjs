// New narrated /gen-video input: source and timing come from a real verified take.
import fs from 'node:fs';import path from 'node:path';import {captionTokens} from './caption-align.mjs';
const root=process.cwd(),base=path.join(root,'videos/2026-11-21-phase4a-bakery-gemini');
const read=p=>JSON.parse(fs.readFileSync(path.join(base,p),'utf8'));
const script=read('script/script.json'),timeline=read('public/timeline.json'),check=read('public/timeline.caption-check.json');
if(check.status!=='passed'&&check.status!=='verified'&&check.status!=='approved'&&check.status!=='match'){
 if(!check.verbatim)throw Error('Do not build a narrated plan before caption verification');
}
const words=timeline.captions.flatMap(c=>c.words),offsets=[];let n=0;for(const block of script.script){offsets.push(n);n+=captionTokens(block.text).length;}if(n!==words.length)throw Error('Block word alignment mismatch');
const starts=offsets.map((i,n)=>n===0?0:words[i].start),durations=starts.map((s,i)=>(starts[i+1]??timeline.duration)-s);
const actor=(id,label,value,factRef)=>({id,label,at:0,duration:.25,...(value===undefined?{}:{value,factRef,decimals:0})});
const v=(id,type,items)=>({id,type,at:0,items});
const b=(behavior,target,extra)=>({behavior,version:1,target,...extra});
const custom=v('basket','custom',[]);Object.assign(custom,{renderer:'BakeryBasket',description:'Original hand-drawn basket and receipts enter one by one',preferredHeight:460,stage:{height:460,nodes:[]}});
const comparison=v('orders','bars',[actor('pending','Đơn cần chuẩn bị',80,'pending-before')]);comparison.unit=' đơn';
const classify=v('menu','grouping',[actor('cake','Bánh ngọt'),actor('bread','Bánh mì'),actor('tea','Trà')]);classify.groups=[actor('food','Món ăn'),actor('drink','Đồ uống')];
const procedure=v('process','process',[actor('receive','Tiếp nhận'),actor('prepare','Chuẩn bị'),actor('deliver','Giao hàng')]);procedure.edges=[{id:'receive-prepare',from:'receive',to:'prepare',at:0},{id:'prepare-deliver',from:'prepare',to:'deliver',at:0}];
const source=v('receipts','grouping',[actor('receipt-a','Nhóm bánh',6,'cakes'),actor('receipt-b','Nhóm nước',4,'drinks')]);source.groups=[actor('stack','Hai thẻ tổng hợp')];source.items.forEach(i=>i.group='stack');source.unit=' đơn';
const destination=v('sales','bars',[actor('cakes','Nhóm bánh',6,'cakes'),actor('drinks','Nhóm nước',4,'drinks')]);destination.unit=' đơn';
const focus=v('summary','bars',[actor('cakes','Nhóm bánh',6,'cakes'),actor('drinks','Nhóm nước',4,'drinks')]);focus.unit=' đơn';
custom.type='artwork';custom.src='illustrations/bakery-basket.svg';custom.alt='Giỏ hàng với ba phiếu đặt món, phác họa bằng nét mực và màu giấy ấm';custom.duration=1.2;
const visuals=[[custom],[comparison],[classify],[procedure],[source,destination],[focus]],titles=['Từ giỏ hàng đến dữ liệu','Hai trạng thái · Chưa kết luận nguyên nhân','Đúng món · Đúng nhóm','Theo dấu một đơn hàng','Thẻ tổng hợp thành cột','Đọc lần lượt · Hiểu toàn cảnh'];
const scenes=visuals.map((visuals,i)=>{const duration=durations[i];return {id:'bakery-'+i,start:starts[i],duration,title:titles[i],evidence:i===0||i===3?'conceptual':'illustrative',narration:{kind:'approved',text:script.script[i].text},director:{coreMeaning:titles[i],visualIntent:'Giữ danh tính và diễn giải đúng lời thuyết minh của ví dụ tiệm bánh.',rationale:'Minh họa tiến triển theo nhịp lời đọc, không sao chép narration thành đoạn chữ.',beats:[0,.3,.6].map((f,j)=>({at:duration*f,reveal:visuals.map(v=>v.id),why:['Dẫn vào đối tượng','Thực hiện thay đổi đã nói','Giữ quan hệ để quan sát'][j]}))},visuals};});
scenes[1].behaviors=[b('compare-transform','orders',{at:{phrase:'giảm từ'},duration:2.2,changes:[{id:'pending',from:80,to:45,toFactRef:'pending-after'}]})];
scenes[2].behaviors=[b('group-classify','menu',{at:.5,duration:Math.min(3,durations[2]-.8),assignments:{cake:'food',bread:'food',tea:'drink'}})];
scenes[3].behaviors=[b('reveal-connect','process',{at:.2,duration:Math.min(4,durations[3]-.5),nodes:['receive','prepare','deliver'],edges:['receive-prepare','prepare-deliver'],flow:true})];
const handoffAt=durations[4]*.25,handoffDuration=2;source.end=handoffAt+handoffDuration+.1;destination.at=handoffAt+handoffDuration*.4;destination.items.forEach(i=>i.at=destination.at);
scenes[4].behaviors=[b('object-to-data','receipts',{at:handoffAt,duration:handoffDuration,destination:'sales',mapping:[{source:'receipt-a',mark:'cakes'},{source:'receipt-b',mark:'drinks'}]})];
scenes[5].behaviors=[b('focus-explain','summary',{at:.4,duration:durations[5]-.7,steps:[{targets:['cakes'],duration:(durations[5]-.7)/2,zoom:1.04},{targets:['drinks'],duration:(durations[5]-.7)/2,zoom:1.04}]})];
const facts=[['pending-before',80],['pending-after',45],['cakes',6],['drinks',4]].map(([id,value])=>({id,label:id,value,unit:' đơn',decimals:0,kind:'synthetic',synthetic:true,source:'Explicit hypothetical bakery teaching example; not measured business results'}));
// Author additional audio-led explanatory beats, rather than weakening rhythm guards.
custom.type='composition';delete custom.src;custom.stage={height:700,nodes:[{id:'basket-body',kind:'image',at:0,duration:.5,src:'illustrations/bakery-body.svg',alt:'Giỏ nhận đơn',layout:{x:0,y:0,width:936,height:700}},...[1,3.3,5.6].map((at,i)=>({id:'receipt-'+i,kind:'image',at,duration:.5,src:'illustrations/receipt.svg',alt:'Phiếu đặt món',layout:{x:315+i*110,y:240-(i%2)*20,width:85,height:120},overlapWith:['basket-body'],overlapReason:'Phiếu đặt món nằm trong giỏ minh họa',tracks:[{property:'y',at,duration:.5,to:300}]}))]};
const focusIntent=(target,at,duration,ids)=>b('focus-explain',target,{at,duration,steps:ids.map(id=>({targets:[id],duration:duration/ids.length}))});
scenes[1].behaviors.push(focusIntent('orders',.4,1.8,['pending']),focusIntent('orders',5,Math.max(.8,durations[1]-5.2),['pending','pending']));
scenes[2].behaviors.push(focusIntent('menu',4,Math.max(.8,durations[2]-4.2),['cake','tea']));
scenes[3].behaviors.push(focusIntent('process',3.7,Math.max(.8,durations[3]-3.9),['receive-prepare','prepare-deliver']));
scenes[4].behaviors.push(focusIntent('receipts',.4,1.6,['receipt-a']));
scenes[4].behaviors.push(focusIntent('sales',handoffAt+handoffDuration+.1,Math.max(.8,durations[4]-handoffAt-handoffDuration-.3),['cakes','drinks']));
scenes[5].behaviors=[focusIntent('summary',.4,durations[5]-.7,['cakes','drinks','cakes','drinks'])];
const plan={schemaVersion:2,template:'creative/template-chart',fps:30,width:1080,height:1920,facts,publication:{audience:'demo'},scenes};
const put=(rel,value)=>{const p=path.join(base,rel);fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,typeof value==='string'?value:JSON.stringify(value,null,2));};
put('public/illustrations/receipt.svg','<svg xmlns="http://www.w3.org/2000/svg" width="85" height="120" viewBox="0 0 85 120"><rect x="2" y="2" width="81" height="116" rx="10" fill="#F6EFDF" stroke="#377F83" stroke-width="4"/><path d="M15 30 H70 M15 55 H70 M15 80 H55" stroke="#377F83" stroke-width="4"/></svg>');
put('public/illustrations/bakery-body.svg','<svg xmlns="http://www.w3.org/2000/svg" width="936" height="700" viewBox="0 0 936 700"><path d="M220 330 L280 510 Q468 550 656 510 L716 330 Z" fill="#F3D99B" stroke="#25352E" stroke-width="7"/><path d="M310 330 Q468 140 626 330" fill="none" stroke="#BC623D" stroke-width="12"/></svg>');
put('public/illustrations/bakery-basket.svg','<svg xmlns="http://www.w3.org/2000/svg" width="936" height="700" viewBox="0 0 936 700"><path d="M220 330 L280 510 Q468 550 656 510 L716 330 Z" fill="#F3D99B" stroke="#25352E" stroke-width="7"/><path d="M310 330 Q468 140 626 330" fill="none" stroke="#BC623D" stroke-width="12"/><g fill="#F6EFDF" stroke="#377F83" stroke-width="4"><rect x="315" y="240" width="85" height="120" rx="10" transform="rotate(-8 357 300)"/><rect x="425" y="220" width="85" height="120" rx="10"/><rect x="535" y="240" width="85" height="120" rx="10" transform="rotate(8 577 300)"/></g><path d="M440 250 H495 M440 275 H495 M440 300 H480 M330 270 H380 M550 270 H600" stroke="#377F83" stroke-width="4"/></svg>');
put('config/chart-plan.json',plan);put('config/source-facts.json',facts);
put('src/visuals/index.tsx',`import React from 'react';export const customVisuals={BakeryBasket:({time,width,height}:any)=><svg data-object="basket" data-graphic="hand-drawn-basket" width={width} height={height} viewBox="0 0 936 460"><path d="M220 200 L280 380 Q468 420 656 380 L716 200 Z" fill="#F3D99B" stroke="#25352E" strokeWidth="7"/><path d="M310 200 Q468 10 626 200" fill="none" stroke="#BC623D" strokeWidth="12"/>{[0,1,2].map(i=><g key={i} opacity={Math.min(1,Math.max(0,time-i*.6))} transform={\`translate(\${330+i*100} \${180-Math.max(0,1-(time-i*.6))*70}) rotate(\${(i-1)*8})\`}><rect width="80" height="110" rx="10" fill="#F6EFDF" stroke="#377F83" strokeWidth="4"/><path d="M15 30 H65 M15 52 H65 M15 74 H50" stroke="#377F83" strokeWidth="4"/></g>)}</svg>};`);
put('.work/full-workflow-intent.json',{command:'/gen-video --template creative/template-chart --gemini Achird',source:'New authored Vietnamese script with actual TTS/STT',voiceOverride:'per-video only',globalDefaultsChanged:false,captionCheck:check.status,wordCount:words.length,duration:timeline.duration});
console.log(JSON.stringify({scenes:scenes.length,duration:timeline.duration,captionStatus:check.status}));
