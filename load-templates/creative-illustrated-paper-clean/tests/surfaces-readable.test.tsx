import React from 'react';
import {it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {PAPER_SURFACES,PAPER_SURFACE_PALETTES,selectPaperSurface,PaperSurfaceContext,surfaceForRole} from '../src/templates/creative/illustrated-paper-clean/surfaces';
import {PaperCard,PaperText} from '../src/templates/creative/illustrated-paper-clean/Frontend';
import {REVEAL_MODES,readableSecondaryPose} from '../src/templates/creative/illustrated-paper-clean/Choreography';
it('keeps supporting text/last rows whole in every entrance at all sampled phases',()=>{
 for(const mode of REVEAL_MODES)for(const p of [0,.1,.5,.9,1])expect(readableSecondaryPose(mode,p).clipPath).toBeUndefined();
 for(const mode of REVEAL_MODES)expect(readableSecondaryPose(mode,1)).toEqual({});
});
it('inherits semantic colors, allows an explicit warning, and keeps section fill separate from text highlight',()=>{
 const html=renderToStaticMarkup(<PaperSurfaceContext.Provider value={surfaceForRole('cta')}><PaperCard variant={0}><PaperText>Giải pháp</PaperText></PaperCard><PaperCard tone="warning">Cảnh báo</PaperCard></PaperSurfaceContext.Provider>);
 expect(html).toContain('data-paper-tone="success"');expect(html).toContain(PAPER_SURFACES.success.background);
 expect(html).toContain('data-paper-tone="warning"');expect(html).not.toContain('font-weight:800');
});
it('provides distinct quiet surfaces with strong contrast against the common ink',()=>{
 const luminance=(hex:string)=>{const c=hex.slice(1).match(/../g)!.map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;};
 expect(new Set(Object.values(PAPER_SURFACES).map(s=>s.background)).size).toBe(9);
 for(const surface of Object.values(PAPER_SURFACE_PALETTES).flat())expect((luminance(surface.background)+.05)/(luminance('#25352E')+.05)).toBeGreaterThan(7);
});

it('offers eight stable variants per semantic role without per-frame randomness',()=>{
 for(const tone of ['info','note','warning','danger','success','quote','data'] as const){
  expect(new Set(PAPER_SURFACE_PALETTES[tone].map(s=>s.background)).size).toBe(8);
  const auto=new Set(Array.from({length:60},(_,i)=>selectPaperSurface(tone,'card-'+i).variant));expect(auto.size).toBe(8);
  expect(selectPaperSurface(tone,'stable-card')).toEqual(selectPaperSurface(tone,'stable-card'));
  expect(selectPaperSurface(tone,'stable-card',3).background).toBe(PAPER_SURFACE_PALETTES[tone][3].background);
 }
 expect(()=>selectPaperSurface('note','test',9 as any)).toThrow();
});
it('never scales or rotates readable glyphs, including unfold and center entrances',()=>{
 for(const mode of REVEAL_MODES)for(const p of [0,.03,.25,.5,.9,1]){
  const pose=readableSecondaryPose(mode,p);expect(pose.transform??'').not.toMatch(/scale|rotate|perspective|skew/);
  if(pose.transform)expect(pose.transform).toMatch(/^translate\(-?\d+px,-?\d+px\)$/);
 }
});

it('makes entrances perceptible then holds fully opaque without changing revealed text',()=>{
 expect(readableSecondaryPose('slide-left',0)).toMatchObject({opacity:0,transform:'translate(64px,0px)'});
 expect(readableSecondaryPose('slide-left',.25).opacity).toBeGreaterThan(0);
 expect(readableSecondaryPose('slide-left',.25).opacity).toBeLessThan(1);
 expect(readableSecondaryPose('slide-left',.55).opacity).toBe(1);
 expect(readableSecondaryPose('iris-reveal',.25).transform).toBe('translate(0px,0px)');
 expect(readableSecondaryPose('unfold-down',0).transform).toBe('translate(0px,64px)');
 expect(readableSecondaryPose('slide-left',1)).toEqual({});
});

it('keeps horizontal card travel inside the72px canvas margins and unfold notes below earlier blocks',()=>{
 for(const mode of ['slide-left','slide-right','fade','wipe-left','wipe-right'] as const){const match=readableSecondaryPose(mode,0).transform!.match(/translate\((-?\d+)/);expect(Math.abs(Number(match![1]))).toBeLessThan(72);}
 expect(readableSecondaryPose('unfold-down',0).transform).toBe('translate(0px,64px)');
});
