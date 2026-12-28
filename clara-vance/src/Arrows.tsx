import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';
import * as THREE from 'three';
import { cue, scene, shots } from './shots';
import { H, POSTS, TOP } from './rig';

// Red-pencil arrows pinned to the 3D posts: same camera maths as the plate underneath.
const cam = new THREE.PerspectiveCamera(37, 9 / 16, 0.5, 60);
const cb = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
export const Arrows: React.FC = () => {
  const s = scene('ground'), f = useCurrentFrame() - s.start;
  const carry = cue('ground', 'ground', 'carry'), sink = cue('ground', 'ground', 'sinks');
  if (f < sink - 4 || f > s.dur - 2) return null;
  const c = shots.ground.cam(f), st = shots.ground.at(f).rig!;
  cam.fov = c.fov ?? 39; cam.updateProjectionMatrix(); cam.position.set(c.p[0], c.p[1], c.p[2]); cam.lookAt(c.l[0], c.l[1], c.l[2]); cam.updateMatrixWorld();
  const px = (i: number, y: number) => { const v = new THREE.Vector3(POSTS[i], y, 0.2).project(cam); return [(v.x + 1) * 540, (1 - v.y) * 960]; };
  const side = interpolate(f, [carry - 12, carry + 2], [0, 1], cb), down = interpolate(f, [sink - 4, sink + 7], [0, 1], cb);
  const stroke = { fill: 'none', stroke: '#e0452c', strokeWidth: 15, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  const [mx, my] = px(2, TOP - st.sink![2] + H * 0.72), [, my2] = px(2, TOP - st.sink![2] + H * 0.2);
  return (
    <AbsoluteFill><svg viewBox="0 0 1080 1920" style={{ filter: 'drop-shadow(0 3px 5px rgba(20,8,2,.7))' }}>
      <g {...stroke} opacity={interpolate(f, [carry - 16, carry - 10], [1, 0], cb)}>{down > 0.02 ? <path d={`M ${mx + 46} ${my} L ${mx + 44} ${my2}`} pathLength={1} strokeDasharray={`${down} 2`} /> : null}{down > 0.85 ? <path d={`M ${mx + 18} ${my2 - 34} L ${mx + 44} ${my2} L ${mx + 72} ${my2 - 34}`} /> : null}</g>
      {[1, 3].map((i) => { const top = TOP - st.sink![i] + H, [ax, ay] = px(2, TOP - st.sink![2] + H + 0.62), [bx, by] = px(i, top + 0.62), d = i === 1 ? -1 : 1; return <g key={i} {...stroke}>{side > 0.02 ? <path d={`M ${ax + d * 16} ${ay} C ${ax + d * 40} ${ay - 130}, ${bx - d * 10} ${by - 120}, ${bx} ${by - 8}`} pathLength={1} strokeDasharray={`${side} 2`} /> : null}{side > 0.9 ? <path d={`M ${bx - 30} ${by - 42} L ${bx} ${by - 4} L ${bx + 28} ${by - 44}`} /> : null}</g>; })}
    </svg></AbsoluteFill>
  );
};
