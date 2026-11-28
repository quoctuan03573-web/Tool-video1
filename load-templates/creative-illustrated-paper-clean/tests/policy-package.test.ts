import {describe,it,expect} from 'vitest';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const read=(file:string)=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
describe('approved reusable policy ships as one consistent package',()=>{
  it('includes the current policy, canonical doc and portable aligner in install mappings',()=>{
    const manifest=JSON.parse(read('template-package.json'));
    const policy=JSON.parse(read('src/templates/creative/illustrated-paper-clean/template-policy.json'));
    expect(manifest.version).toBe(policy.version);
    expect(read('docs/templates/creative/illustrated-paper-clean.md')).toContain('— v'+manifest.version);
    expect(manifest.files.some((f:any)=>policy.captions.portableAligner.startsWith(f.from+'/'))).toBe(true);
    expect(read(policy.captions.portableAligner)).toContain('export function alignCaptions');
    expect(policy.mainVisual.actualComponentChecked).toBe(true);
    expect(policy.emphasis.actualPlanChecked).toBe(true);
    expect(policy.captions.verbatimRenderCheck).toBe(true);
  });
  it('retains the exact approved hand asset',()=>{
    const policy=JSON.parse(read('src/templates/creative/illustrated-paper-clean/template-policy.json'));
    const bytes=fs.readFileSync(new URL('../public/'+policy.hand.asset,import.meta.url));
    expect(createHash('sha256').update(bytes).digest('hex').toUpperCase()).toBe(policy.hand.sha256);
  });
});
