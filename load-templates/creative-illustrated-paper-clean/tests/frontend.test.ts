import {it,expect} from 'vitest';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {PAPER_UI,PaperContent,PaperStack,PaperGrid,PaperCard,PaperText} from '../src/templates/creative/illustrated-paper-clean/Frontend';
import {assertFrontendDOM} from '../src/templates/creative/illustrated-paper-clean/frontendDOM';
it('keeps shared body geometry and role typography consistent with safe areas',()=>{
 expect(PAPER_UI.body.left*2+PAPER_UI.body.width).toBe(1080);expect(PAPER_UI.body.top+PAPER_UI.body.height).toBe(1480);
 expect(Math.min(...Object.values(PAPER_UI.text))).toBeGreaterThanOrEqual(32);
 const html=renderToStaticMarkup(React.createElement(PaperContent,null,React.createElement(PaperStack,null,React.createElement(PaperGrid,null,React.createElement(PaperCard,null,React.createElement(PaperText,null,'Nội dung'))))));
 expect(html).toContain('minmax(0,1fr)');expect(html).toContain('box-sizing:border-box');expect(html).toContain('data-paper-ui="content"');
});
it('blocks overflowing registered containers instead of accepting cropped content',()=>{
 const root={querySelectorAll:()=>[{dataset:{paperUi:'card'},scrollWidth:500,clientWidth:400,scrollHeight:100,clientHeight:100,getAttribute:()=>null,parentElement:null}],closest:()=>null};
 expect(()=>assertFrontendDOM(root as unknown as HTMLElement)).toThrow('overflows');
 root.querySelectorAll=()=>[{dataset:{paperUi:'card'},scrollWidth:400,clientWidth:400,scrollHeight:100,clientHeight:100,getAttribute:()=>null,parentElement:null}];
 expect(()=>assertFrontendDOM(root as unknown as HTMLElement)).not.toThrow();
});
