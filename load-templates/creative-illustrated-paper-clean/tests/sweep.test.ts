import {describe,it,expect} from 'vitest';
import {makeSweep,sweepPosition,makeSketchStrokes,sketchPose,regionStroke,SKETCH_DIRECTIONS} from '../src/templates/creative/illustrated-paper-clean/sweep';
import {validateSceneBriefs,type SceneBrief} from '../src/templates/creative/illustrated-paper-clean/motion';
describe('primary-visual sketch motion',()=>{
  it('keeps all presets deterministic, bounded and complete with monotonic reveals',()=>{
    for(const direction of SKETCH_DIRECTIONS.filter(d=>d!=='custom')){
      const strokes=makeSketchStrokes(800,520,170,direction,4);
      expect(strokes.every(s=>s.points.every(p=>p.x>=0&&p.x<=800&&p.y>=0&&p.y<=520))).toBe(true);
      let last=strokes.map(()=>0);
      for(let f=0;f<=200;f++){
        const pose=sketchPose(strokes,f/200);
        expect(pose.reveals.every((p,i)=>p>=last[i])).toBe(true);last=pose.reveals;
      }
      expect(sketchPose(strokes,1).reveals).toEqual(strokes.map(()=>1));
      expect(sketchPose(strokes,.42)).toEqual(sketchPose(strokes,.42));
    }
  });
  it('separates rows/columns and lifts between paths without revealing connectors',()=>{
    const rows=makeSketchStrokes(800,520,170,'rows',4);
    expect(rows[0].clip).toEqual({x:0,y:0,width:800,height:130});
    const lift=sketchPose(rows,.24);
    expect(lift.lifted).toBe(true);expect(lift.reveals).toEqual([1,0,0,0]);
    expect(makeSketchStrokes(800,520,170,'right-to-left')[0].points[0].x).toBe(800);
    expect(makeSketchStrokes(800,520,170,'bottom-to-top')[0].points[0].y).toBe(520);
    expect(makeSketchStrokes(800,520,170,'bars-up')[0].points[0].y).toBe(520);
    expect(makeSketchStrokes(800,520,170,'sides-right-first')[0].clip?.x).toBe(400);
  });
  it('follows actual plotted geometry and rejects broken custom paths',()=>{
    const line={points:[{x:20,y:300},{x:110,y:210},{x:220,y:250}],brushWidth:12};
    const strokes=makeSketchStrokes(800,520,170,'custom',3,[regionStroke(0,310,800,50),line]);
    const pose=sketchPose(strokes,.94);
    expect(pose.tip.x).toBeGreaterThan(110);expect(pose.tip.y).toBeGreaterThan(210);
    expect(()=>makeSketchStrokes(800,520,170,'custom')).toThrow();
    expect(()=>makeSketchStrokes(800,520,170,'custom',3,[{points:[{x:NaN,y:0},{x:0,y:5}]}])).toThrow();
    expect(()=>makeSketchStrokes(800,520,170,'custom',3,[{points:[{x:1,y:1},{x:1,y:1}]}])).toThrow();
    expect(()=>makeSketchStrokes(800,520,170,'rows',0)).toThrow();
  });
  it('covers top and bottom with horizontal and diagonal sweeps',()=>{
    for(const direction of ['horizontal','diagonal'] as const){
      const points=makeSweep(800,520,170,direction);
      expect(sweepPosition(points,0)).toEqual({x:0,y:0});
      expect(sweepPosition(points,1).y).toBe(520);
      const seen=sweepPosition(points,0.35);sweepPosition(points,0.9);
      expect(sweepPosition(points,0.35)).toEqual(seen);
      expect(points.every(p=>p.x>=0&&p.x<=800&&p.y>=0&&p.y<=520)).toBe(true);
    }
  });
  it('rejects invalid dimensions and accidental sketching of secondary content',()=>{
    expect(()=>makeSweep(0,500,160,'horizontal')).toThrow();
    const scene:SceneBrief={id:'table',startFrame:0,durationFrames:200,contentKind:'results',numericEvidence:'illustrative',relation:'opening',layoutConcept:'table',illustrationKey:'data-table',transition:'fade',transitionReason:'Opening',ideaMotion:'sketch-main-visual',sketchReveal:{enabled:true,importance:'secondary',target:'table',direction:'horizontal',startFrame:20,durationFrames:100,reason:'Main data'}};
    expect(()=>validateSceneBriefs([scene],200)).toThrow('primary');
    expect(validateSceneBriefs([{...scene,sketchReveal:{...scene.sketchReveal!,importance:'primary'}}],200)).toEqual([]);
    expect(()=>validateSceneBriefs([{...scene,sketchReveal:{...scene.sketchReveal!,importance:'primary',durationFrames:180}}],200)).toThrow('timing');
  });
});
