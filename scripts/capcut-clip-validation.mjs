// Extracted unchanged reserved-band check; reused by cached and legacy scene rendering.
import {spawnSync} from 'node:child_process';
export function verifyCaptionBand(file){
 const probe=spawnSync('ffmpeg',['-v','error','-i',file,'-vf','crop=iw*0.833333:ih*0.078125:iw*0.083333:ih*0.796875,scale=180:30,format=gray','-f','rawvideo','-'],{maxBuffer:64*1024*1024,windowsHide:true});
 if(probe.error||probe.status!==0||!probe.stdout?.length)throw Error('Cannot verify Chart caption band: '+(probe.error?.message??probe.stderr?.toString()));
 for(let offset=0;offset<probe.stdout.length;offset+=5400){let dark=0;for(let p=offset;p<Math.min(offset+5400,probe.stdout.length);p++)if(probe.stdout[p]<160)dark++;if(dark>4)throw Error('Chart hybrid clip contains content in the reserved subtitle band at frame '+offset/5400+'. Remove burned-in captions; keep only editable native captions.');}
 return {passed:true,frames:probe.stdout.length/5400};
}
export function probeSceneClip(file,{width,height,fps,duration}){
 const r=spawnSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',file],{windowsHide:true,encoding:'utf8'});if(r.error||r.status!==0)throw Error('Cannot decode scene clip');const data=JSON.parse(r.stdout),video=data.streams.find(s=>s.codec_type==='video');const [a,b]=String(video?.avg_frame_rate??'0/1').split('/').map(Number);
 if(!video||video.width!==width||video.height!==height||Math.abs(a/b-fps)>.01||Math.abs(Number(data.format.duration)-duration)>1/fps+.02||data.streams.some(s=>s.codec_type==='audio'))throw Error('Scene clip dimensions, frame rate, duration or muted audio differ');return {width,height,fps,duration:Number(data.format.duration),muted:true};
}
