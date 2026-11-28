import {describe,it,expect} from 'vitest';
import {layoutModelLabels,boxesOverlap} from '../src/templates/creative/illustrated-paper-clean/modelLabels';
const nodes=[{id:'f',x:450,y:130},{id:'a',x:200,y:440},{id:'b',x:450,y:440},{id:'c',x:700,y:440}];
const links=['a','b','c'].map(to=>({from:'f',to,label:'Cùng chiều (+)'}));
describe('research link label layout',()=>{
  it('keeps the reported three-branch labels clear of each other and nodes',()=>{
    const boxes=layoutModelLabels(nodes,links,900,580).map(b=>b!);
    expect(boxes.map(b=>b.x+b.width/2)).toEqual([200,450,700]);
    for(let i=0;i<boxes.length;i++){
      expect(boxes[i].lines).toEqual(['Cùng chiều','(+)']);
      for(let j=0;j<i;j++)expect(boxesOverlap(boxes[i],boxes[j],12)).toBe(false);
      for(const n of nodes)expect(boxesOverlap(boxes[i],{x:n.x-100,y:n.y-74,width:200,height:148},8)).toBe(false);
    }
    expect(layoutModelLabels(nodes,links,900,580)).toEqual(boxes);
  });
  it('also separates incoming fan labels',()=>{
    const incoming=links.map(l=>({from:l.to,to:l.from,label:l.label}));
    const b=layoutModelLabels(nodes,incoming,900,580).map(b=>b!);
    expect(b.map(b=>b.x+b.width/2)).toEqual([200,450,700]);
  });
  it('rejects colliding explicit coordinates and incomplete coordinates',()=>{
    expect(()=>layoutModelLabels(nodes,[{...links[0],labelX:450,labelY:130}],900,580)).toThrow('without overlap');
    expect(()=>layoutModelLabels(nodes,[{...links[0],labelX:200}],900,580)).toThrow('both');
    expect(()=>layoutModelLabels(nodes,[{...links[0],labelX:200,labelY:285},{...links[1],labelX:200,labelY:285}],900,580)).toThrow('without overlap');
  });
  it('fails clearly when long text cannot fit instead of silently overflowing',()=>{
    expect(()=>layoutModelLabels(nodes,[{...links[0],label:'a'.repeat(60)}],900,580)).toThrow('too wide');
    expect(()=>layoutModelLabels(nodes,[{...links[0],labelWidth:NaN}],900,580)).toThrow('dimensions');
    expect(()=>layoutModelLabels(nodes,[{from:'missing',to:'a',label:'(+)' }],900,580)).toThrow('unknown node');
  });
});
