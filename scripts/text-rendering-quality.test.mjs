import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {test} from 'node:test';
import {extractActualDomSnapshotsFromChromium,auditRenderedTypography} from './dom-layout-verify.mjs';
import {auditFrozenCaptionIntegrity} from './subtitle-quality-guard.mjs';
import {auditStableLayoutAndJitter} from './production-quality-gates.mjs';

const cues = [
  {id:'before',start:0,end:1,lines:['đo phụ'],words:[
    {word:'đo',start:0,end:.4,lineIndex:0},{word:'phụ',start:0,end:1,lineIndex:0},
  ]},
  {id:'after',start:1,end:2,lines:['phần quan trọng'],words:[
    {word:'phần',start:1,end:1.2,lineIndex:0},{word:'quan',start:1.2,end:1.4,lineIndex:0},{word:'trọng',start:1.4,end:2,lineIndex:0},
  ]},
];

test('aligned duplicate timestamps are valid, altered text or word order is detected',()=>{
  const words=cues.flatMap(cue=>cue.words);
  assert.equal(auditFrozenCaptionIntegrity(cues,words).status,'PASS');
  for (const bad of ['phầnquan trọng','phần phần quan trọng','quan trọng','phần quan tr�ng']) {
    const changed=structuredClone(cues);
    changed[1].lines[0]=bad;
    assert.equal(auditFrozenCaptionIntegrity(changed,words).status,'FAIL');
  }
  assert.equal(auditFrozenCaptionIntegrity(cues,words.slice(1)).status,'FAIL');
  assert.equal(auditFrozenCaptionIntegrity(cues,[words[1],words[0],...words.slice(2)]).status,'FAIL');
  assert.equal(auditFrozenCaptionIntegrity(cues,[]).status,'NO_DATA');
});

test('stable layout can scan source without measuring frame windows',()=>{
  const sourceOnly=auditStableLayoutAndJitter({sourceCode:'const noop = 0;',frameWindows:[]});
  assert.equal(sourceOnly.status,'PASS');
  assert.equal(sourceOnly.sourceChecked,true);
  assert.equal(sourceOnly.checkedWindows,0);
  assert.equal(auditStableLayoutAndJitter({sourceCode:'',frameWindows:[]}).status,'NO_DATA');
});

test('real Chromium karaoke stays exact across duplicate timestamps and custom SVG reports distortion',async()=>{
  const projectRoot=process.cwd();
  const scratch=path.join(projectRoot,'.test-work');
  fs.mkdirSync(scratch,{recursive:true});
  const base=fs.mkdtempSync(path.join(scratch,'text-rendering-'));
  const renderer=JSON.stringify(path.join(projectRoot,'src/motion/ContinuousCaptions.tsx'));
  const root=(negative) => `
    import React from 'react';
    import {registerRoot,Composition,useCurrentFrame} from 'remotion';
    import {ContinuousCaptions} from ${renderer};
    const cues=${JSON.stringify(cues)};
    const Fixture=()=>{const time=useCurrentFrame()/30;return <>
      <svg width="1080" height="450">
        <g transform="${negative?'scale(.65 1)':'translate(0 0)'}">
          <text data-font-probe="true" x="100" y="150" fontFamily="Arial" fontSize="42">Bảng số liệu · β · R² · −2,5%</text>
        </g>
      </svg>
      <ContinuousCaptions groups={cues} time={time} ink="#203239" accent="#17665D" font="Arial"/>
      ${negative?'<div data-qa-id="duplicate" style={{display:"none"}}>ignored</div>':''}
    </>};
    registerRoot(()=> <Composition id="Fixture" component={Fixture} width={1080} height={1920} fps={30} durationInFrames={60}/>);
  `;
  const plan={fps:30,width:1080,height:1920,compositionId:'Fixture'};
  const frames=[0,10,29,30,31,37,45];
  for (const negative of [false,true]) {
    fs.writeFileSync(path.join(base,'Root.tsx'),root(negative));
    const snapshot=await extractActualDomSnapshotsFromChromium({projectRoot,base,plan,entryRel:'Root.tsx',textEvidence:true,requestedFrames:frames});
    assert.equal(snapshot.ok,true,snapshot.reason);
    assert.equal(snapshot.frames[3].captionText,'phần quan trọng');
    assert.equal(snapshot.frames[3].cueIds.length,1);
    const highlightedWords=snapshot.frames.map(frame=>frame.textObjects
      .filter(word=>word.role==='subtitle' && word.color==='rgb(23, 102, 93)')
      .map(word=>word.text));
    assert.deepEqual(highlightedWords,[['đo','phụ'],['đo','phụ'],['phụ'],['phần'],['phần'],['quan'],['trọng']]);
    const report=auditRenderedTypography(snapshot.frames,{captions:cues,fontEvidence:snapshot.fontEvidence});
    assert.equal(report.status,negative?'FAIL':'PASS',JSON.stringify(report.findings));
    assert.ok(report.faces.some(f=>/Arial/.test(f)));
    assert.ok(report.checkedKaraokeWindows>0);
    if (negative) assert.ok(report.findings.some(f=>f.code==='NON_UNIFORM_GLYPH_TRANSFORM'));
    const contaminated=structuredClone(snapshot.frames);
    contaminated[3].captionText='đophần quan trọng';
    contaminated[3].captionLines=['đophần quan trọng'];
    contaminated[3].cueIds.push('before');
    assert.ok(auditRenderedTypography(contaminated,{captions:cues}).findings.some(f=>f.code==='CAPTION_TEXT_INTEGRITY'));
    fs.writeFileSync(path.join(base,negative?'negative.json':'positive.json'),JSON.stringify(report,null,2));
  }
  assert.equal(auditRenderedTypography([]).status,'NO_DATA');
  console.log('Typography fixture evidence: '+base);
});
