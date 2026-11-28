import fs from 'node:fs';
import path from 'node:path';
import {configureVideoTemp} from './video-workspace.mjs';
import {sceneFor} from './filter-reflow-fixtures.mjs';
async function make(slug,kind,raw,source) {
  const ws=configureVideoTemp(process.cwd(),slug);
  for(const rel of ['src/ChartRoot.tsx','src/visuals/index.tsx','src/generatedAssets.ts','config/chart-preparation.json','config/chart-subtitles.json','audio.txt','template.txt']) {
    const p=path.join(ws.base,rel);fs.mkdirSync(path.dirname(p),{recursive:true});if(fs.existsSync(path.join(source,rel)))fs.copyFileSync(path.join(source,rel),p);
  }
  const {resolvePlan}=await import(`../src/templates/creative/${kind}/timing.mjs`);
  const resolved=resolvePlan(raw,{}),put=(file,data)=>fs.writeFileSync(path.join(ws.base,file),JSON.stringify(data,null,2));
  put('config/chart-plan.json',raw);put('config/chart-resolved.json',resolved);
  put('config/capcut.json',{renders:resolved.scenes.map(s=>({entry:'src/ChartRoot.tsx',compositionId:'ChartScene',output:'public/rendered/'+s.id+'.mp4',inputProps:{sceneId:s.id}})),scenes:resolved.scenes.map(s=>({start:s.start,media:'public/rendered/'+s.id+'.mp4',renderMode:'remotion'})),theory:[]});
}
for(const kind of ['synthetic','template-chart']){
  const source='videos/phase3a-'+kind;
  await make('phase3a-legacy-'+kind,kind,JSON.parse(fs.readFileSync(source+'/config/legacy-plan.json')),source);
}
const scenes=[sceneFor(20,['r1','r7','r12','r20']),sceneFor(3,['r1','r2','r3']),sceneFor(3,[]),sceneFor(3,['r2'])];
let origin=0;
for(const [i,s]of scenes.entries()){
  s.id=['twenty-rows','all-removed','none-removed','long-labels'][i];s.start=origin;s.duration=[12,3,2,4][i];origin+=s.duration;
  s.behaviors[0].at=.2;s.behaviors[0].duration=s.duration-.4;
  s.title=['Kiểm tra từng nhóm cảm biến','Loại toàn bộ hàng đã chỉ định','Giữ nguyên các hàng hợp lệ','Nhãn dài vẫn cần đọc rõ'][i];
  if(i===3){s.visuals[0].rows[0].label='Cảm biến nhiệt độ đặt ngoài trời cần theo dõi định kỳ';s.visuals[0].rows[1].label='Bộ nhận tín hiệu có kết quả chưa ổn định';}
  s.director.beats=[{at:0,reveal:['sensors'],why:'Quan sát dữ liệu đầu vào'},{at:Math.min(1,s.duration/2),reveal:['sensors'],why:'Thực hiện chính quyết định lọc đã khai báo'}];
}
await make('phase3a-stress-chart','template-chart',{schemaVersion:2,template:'creative/template-chart',width:1080,height:1920,fps:30,facts:[],publication:{audience:'demo'},scenes},'videos/phase3a-template-chart');
console.log('Prepared legacy baselines and stress cases without voice or fabricated caption approval');
