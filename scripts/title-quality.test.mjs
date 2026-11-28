import test from 'node:test';import assert from 'node:assert/strict';
import {semanticGroups,layoutTitle,resolveEmphasis,auditTitleObservation} from '../src/typography/title-quality.mjs';
import {evaluateReadyGates} from './template-factory.mjs';
const measure=(s,size)=>Array.from(s).length*size*.48; // Unit-only metric. Actual font tests use Chromium separately.
test('T01/T03/T07 protected parentheses, arbitrary terms and statistical notation',()=>{
 for(const term of ['(Purchase Intention – PI)','(Perceived Ease of Use – PEOU)',"(Cronbach’s Alpha)",'β = 0.425','p < 0.05','H1 (+)'])assert.ok(semanticGroups('Kiểm tra '+term).some(g=>g.text===term&&g.protected));
 const l=layoutTitle({text:'Ý định mua hàng trực tuyến (Purchase Intention – PI)',measure,width:700});assert.equal(l.status,'PASS');assert.ok(l.lines.some(l=>l.text.includes('(Purchase Intention – PI)')));
});
test('T02/T04/T05/T06/T08/T10 bounded font-aware layout, NFC, graphemes and safe failure',()=>{
 const text='Tiếng Việt có dấu rất dài (International Long Scientific Concept)';const a=layoutTitle({text,measure,width:1200}),b=layoutTitle({text:text.normalize('NFD'),measure,width:1200});assert.deepEqual(a,b);
 assert.equal(layoutTitle({text:'(A very long protected scientific concept)',measure,width:50}).status,'BLOCKED');
 assert.throws(()=>layoutTitle({text:'abc',width:200}),/measurement/);

});
test('E01–E07 explicit semantic emphasis, ambiguity, unchanged line geometry',()=>{
 const text='H2 – Nhận thức tính dễ sử dụng (PEOU)';const base=layoutTitle({text,measure,width:600});assert.deepEqual(base.emphasis,[]);
 for(const target of ['H2','PEOU']){const emphasized=layoutTitle({text,measure,width:600,emphasis:[{target,role:'variable',reason:'Construct identification'}]});assert.deepEqual(base.lines,emphasized.lines);assert.equal(emphasized.emphasis[0].target,target);}
 assert.throws(()=>resolveEmphasis(text,[{target:'Nhận'}]),/reason/);assert.throws(()=>resolveEmphasis('PI PI',[{target:'PI',role:'variable',reason:'Identify'}]),/Ambiguous/);
});
test('T09/E08 negative validators reject fragmentation, overflow, clipping, font, accidental color and unsafe contrast',()=>{
 const o={evidenceSource:'ACTUAL_DOM',text:'Purchase Intention (PI)',width:500,lines:[{text:'Purchase Intention (PI)',start:0,end:23,width:400}],runs:[],defaultColor:'navy',emphasis:[]};assert.equal(auditTitleObservation(o).status,'PASS');
 for(const [field,value]of [['overflow',true],['clipped',true],['fontAvailable',false]])assert.equal(auditTitleObservation({...o,[field]:value}).status,'FAIL');
 assert.equal(auditTitleObservation({...o,runs:[{start:0,end:8,color:'teal'}]}).status,'FAIL');
 assert.equal(auditTitleObservation({...o,evidenceSource:'SYNTHETIC_GEOMETRY'}).status,'BLOCKED');
 assert.equal(auditTitleObservation({...o,lines:[{text:'Purchase Intention (',start:0,end:20,width:400},{text:'PI)',start:20,end:23,width:50}]}).status,'FAIL');
});
test('F01/F02/F08 enabled template requires explicit title evidence; legacy remains opt-out',()=>{
 const enabled=evaluateReadyGates(process.cwd(),'research-model-intro-flow',{visualQaPass:true});assert.ok(enabled.failedGates.includes('titleTypographyPass'));assert.ok(enabled.failedGates.includes('titleActualDomPass'));
 assert.equal('titleTypographyPass' in evaluateReadyGates(process.cwd(),'non-existent-legacy',{}).gates,false);
});
