import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {configureVideoTemp} from './video-workspace.mjs';
const project=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const slug=process.argv[2]??'chart-layout-suite';
const ws=configureVideoTemp(project,slug);
if(fs.existsSync(path.join(ws.base,'config/chart-resolved.json')))throw Error('Choose a fresh regression slug.');
for(const folder of ['config','src','public','output'])fs.mkdirSync(path.join(ws.base,folder),{recursive:true});
const item=(id,label,value=1,at=.15)=>({id,label,value,at,duration:.35});
const visual=(id,type,items,extra={})=>({id,type,items,at:0,...extra});
const theory='Thiết kế bảng hỏi cần rõ nghĩa, chọn đúng đối tượng khảo sát và kiểm tra độ tin cậy. Không có nghĩa là số 0; hệ số 0.4 phải giữ nguyên dạng số.';
const model=visual('network','model',[item('a','Chất lượng dịch vụ'),item('b','Sự hài lòng'),item('c','Ý định quay lại'),item('d','Giá trị cảm nhận'),item('e','Niềm tin'),item('f','Lòng trung thành')],{edges:[['a','c'],['b','c'],['c','d'],['d','e'],['d','f']].map(([from,to],i)=>({id:'edge'+i,from,to,at:.6+i*.15,label:'β = 0.'+(i+3)}))});
const group=visual('efa','grouping',[item('q1','Q1',.81),item('q2','Q2',.78),item('q3','Q3',.76),item('q4','Q4 tải chéo',.42),item('q5','Q5',.82),item('q6','Q6',.73)].map((i,n)=>({...i,group:['g1','g1','g1','g2','g3','g4'][n]})),{groups:[1,2,3,4].map(n=>item('g'+n,'Nhân tố '+n))});
const dynamic=visual('moving','model',[{...item('m1','Trước và sau'),keyframes:[{at:1,duration:.6,x:270,scale:1.08}]},item('m2','Đối tượng bên cạnh')]);
const cases=[
 ['long-model','Mô hình nhiều biến: chất lượng dịch vụ ảnh hưởng đến ý định quay lại như thế nào?',[model],'Mỗi đường nối chỉ hiện khi lời thuyết minh đề cập đến quan hệ đó.'],
 ['vietnamese','Tiếng Việt: nghiêm ngặt, hiệp phương sai, độ tin cậy',[visual('kpi','number',[item('alpha','Cronbach’s Alpha',.4)],{decimals:2,threshold:.6})],theory],
 ['long-bars','Nhãn dài và trục thập phân',[visual('bars','bars',['Chất lượng dịch vụ','Giá trị cảm nhận','Sự hài lòng','Ý định quay lại'].map((s,i)=>item('bar'+i,s,.2+i*.2)),{orientation:'vertical',maxValue:1,threshold:.6})],'Các mốc 0, 0.25, 0.50, 0.75 và 1 phải khác nhau.'],
 ['uneven-efa','Bốn nhóm EFA có số biến không đều',[group],'Chữ giải thích nằm ngoài toàn bộ vùng phân nhóm.'],
 ['long-explanation','Biểu đồ cùng phần giải thích dài',[visual('bars','bars',[item('x','Trước khảo sát',.4),item('y','Sau hiệu chỉnh',.7)],{orientation:'vertical'})],theory],
 ['moving','Chuyển động trong vùng đã kiểm tra',[dynamic],'Thay đổi vị trí và kích thước phải giữ khoảng cách với đối tượng khác.'],
 ['shared','Giữ đối tượng xuyên cảnh',[{...dynamic,id:'next',carryFrom:'moving',items:dynamic.items.map(i=>({...i,keyframes:undefined}))}],'Chuyển cảnh vẫn bảo vệ tiêu đề và phần giải thích.'],
 ['donut','Sáu nhóm dữ liệu mới',[visual('donut','donut',Array.from({length:6},(_,i)=>item('d'+i,'Nhóm khảo sát '+(i+1),10+i*2)))],undefined],
 ['comparison','Nhiều thành phần cùng lúc',[visual('before','number',[item('n','Cỡ mẫu trước lọc',500)]),visual('after','number',[item('n2','Cỡ mẫu sau lọc',150)])],'Hai panel được tính kích thước độc lập bằng nội dung.'],
 ['paper-style','Thiết kế kế thừa Illustrated Paper Clean',[visual('summary','process',[item('one','Thiết kế'),item('two','Khảo sát'),item('three','Kiểm định')],{edges:[{id:'a',from:'one',to:'two',at:.5},{id:'b',from:'two',to:'three',at:1}]})],'Nền giấy, màu mực, font và màu nhấn dùng trực tiếp design tokens gốc.'],
];
const plan={template:'creative/template-chart',fps:30,width:1080,height:1920,scenes:cases.map(([id,title,visuals,text],index)=>({id,title,visuals,start:index*3,duration:3,evidence:'illustrative',theory:text?[{id:'t-'+id,text,at:.8,end:3}]:[]}))};
fs.writeFileSync(path.join(ws.base,'config/chart-resolved.json'),JSON.stringify(plan,null,2));
fs.writeFileSync(path.join(ws.base,'config/chart-subtitles.json'),'[]');
fs.copyFileSync(path.join(project,'docs/templates/creative/template-chart-examples/Root.tsx'),path.join(ws.base,'src/ChartRoot.tsx'));
fs.mkdirSync(path.join(ws.base,'src/visuals'),{recursive:true});fs.writeFileSync(path.join(ws.base,'src/visuals/index.tsx'),"export const customVisuals={};\n");
fs.writeFileSync(path.join(ws.base,'template.txt'),'creative/template-chart\n');
const capcut={captionWords:3,renders:[{entry:'src/ChartRoot.tsx',compositionId:'ChartPreview',output:'public/rendered/layout-demo.mp4',inputProps:{includeTheory:false}}],scenes:[{start:0,media:'public/rendered/layout-demo.mp4',renderMode:'remotion'}]};
fs.writeFileSync(path.join(ws.base,'config/capcut.json'),JSON.stringify(capcut,null,2));
fs.writeFileSync(path.join(ws.base,'config/chart-preparation.json'),JSON.stringify({demo:true,purpose:'Silent regression; no fabricated caption approval'}));
console.log(ws.base);
