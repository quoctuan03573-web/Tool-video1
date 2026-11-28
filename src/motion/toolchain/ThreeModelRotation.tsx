import React from 'react';
import {BoxGeometry, Euler, PerspectiveCamera, Vector3} from 'three';
import {useCurrentFrame} from 'remotion';

export const ThreeModelRotation: React.FC<{
  startFrame: number; durationFrames: number; radians?: number;
}> = ({startFrame, durationFrames, radians = Math.PI}) => {
  const frame = useCurrentFrame();
  const progress = Math.max(0, Math.min(1, (frame - startFrame) / Math.max(1, durationFrames)));
  const angle = 0.45 + radians * progress * progress * (3 - 2 * progress);
  const camera = new PerspectiveCamera(36, 900 / 700, 0.1, 30);
  camera.position.set(0, 0, 7.8);
  camera.updateMatrixWorld();
  const euler = new Euler(-0.32, angle, 0.10);
  const box = new BoxGeometry(2.6, 2.0, 2.0).toNonIndexed();
  const vertex = box.getAttribute('position');
  const normal = box.getAttribute('normal');
  const light = new Vector3(1, 2, 4).normalize();
  const project = (point: Vector3) => {
    const ndc = point.clone().project(camera);
    return `${(ndc.x * 450 + 450).toFixed(3)},${(350 - ndc.y * 350).toFixed(3)}`;
  };
  const faces = Array.from({length: 6}, (_, i) => {
    const offset = i * 6;
    const corners = [0, 1, 4, 2].map(j => new Vector3().fromBufferAttribute(vertex, offset + j).applyEuler(euler));
    const faceNormal = new Vector3().fromBufferAttribute(normal, offset).applyEuler(euler);
    const visible = faceNormal.dot(camera.position.clone().sub(corners[0])) > 0;
    const shade = Math.max(0.26, faceNormal.dot(light));
    return {visible, index: i, depth: corners.reduce((sum,p)=>sum+p.z,0),
      points: corners.map(project).join(' '), color:`hsl(${i % 2 ? '175' : '156'} 40% ${31 + 28 * shade}%)`};
  });
  box.dispose();
  return <svg width={900} height={700} viewBox="0 0 900 700" aria-label="Mô hình hình học ba chiều">
    <ellipse cx={450} cy={650} rx={260} ry={24} fill="#14554d" opacity={0.16}/>
    <g data-qa-id="three-model" data-qa-role="visual" data-angle={angle}>
      {faces.filter(f=>f.visible).sort((a,b)=>a.depth-b.depth).map(f =>
        <polygon key={f.index} points={f.points} fill={f.color} stroke="#153d37" strokeWidth={3.5} strokeLinejoin="round"/>)}
    </g>
  </svg>;
};
