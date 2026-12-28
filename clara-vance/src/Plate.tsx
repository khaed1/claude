import React, { useEffect, useRef, useState } from 'react';
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import { Accumulator } from './renderer';

// A 3D shot on its own, without words. Rendered once to video, then used by the edit.
export type PlateProps = { shot: string; samples: number; res: number };
export const Plate: React.FC<PlateProps> = ({ shot, samples }) => {
  const f = useCurrentFrame(); const { width, height } = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null); const [acc, setAcc] = useState<Accumulator | null>(null);
  const [boot] = useState(() => delayRender('load', { timeoutInMilliseconds: 300000 }));
  useEffect(() => { fetch(staticFile('sim.bin')).then((r) => r.arrayBuffer()).then((b) => setAcc(new Accumulator(ref.current!, width, height, new Float32Array(b), shot))); }, []);
  useEffect(() => { if (!acc) return; const h = delayRender('frame ' + f, { timeoutInMilliseconds: 300000 }); acc.render(f, samples); continueRender(h); continueRender(boot); }, [acc, f, samples]);
  return <AbsoluteFill><canvas ref={ref} style={{ width: '100%', height: '100%' }} /></AbsoluteFill>;
};
