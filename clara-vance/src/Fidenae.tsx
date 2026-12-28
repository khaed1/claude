import React, { useEffect, useRef, useState } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, interpolate, staticFile, useCurrentFrame, useVideoConfig } from 'remotion';
import '@fontsource/libre-franklin/600.css';
import '@fontsource/libre-franklin/700.css';
import '@fontsource/im-fell-english/400.css';
import { Accumulator } from './renderer';

const LINES: { a: number; b: number; text: string }[] = [
  { a: 0, b: 68, text: 'AD 27. A man named Atilius builds a wooden arena near Rome.' },
  { a: 74, b: 124, text: 'Huge crowds pack in for the games.' },
  { a: 130, b: 184, text: 'But he never set it on solid ground.' },
  { a: 188, b: 244, text: 'And the timber frame was badly fastened.' },
  { a: 352, b: 428, text: 'Suetonius counts more than 20,000 dead.' },
];

export const Fidenae: React.FC<{ samples: number; audio: boolean; res: number }> = ({ samples, audio, res }) => {
  const f = useCurrentFrame();
  const { width, height } = useVideoConfig();
  const ref = useRef<HTMLCanvasElement>(null);
  const [acc, setAcc] = useState<Accumulator | null>(null);
  const [boot] = useState(() => delayRender('load', { timeoutInMilliseconds: 200000 }));
  useEffect(() => {
    (async () => {
      const [buf] = await Promise.all([fetch(staticFile('sim.bin')).then((r) => r.arrayBuffer()), document.fonts.load('700 40px "Libre Franklin"'), document.fonts.load('600 40px "Libre Franklin"'), document.fonts.load('40px "IM Fell English"')]);
      setAcc(new Accumulator(ref.current!, Math.round(width * res), Math.round(height * res), new Float32Array(buf)));
    })();
  }, []);
  useEffect(() => {
    if (!acc) return;
    const h = delayRender('frame ' + f, { timeoutInMilliseconds: 200000 });
    acc.render(f, samples); continueRender(h); continueRender(boot);
  }, [acc, f, samples]);
  const line = LINES.find((l) => f >= l.a && f < l.b);
  const o = line ? interpolate(f, [line.a, line.a + 5, line.b - 5, line.b], [line.a === 0 ? 1 : 0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 0;
  return (
    <AbsoluteFill style={{ backgroundColor: '#140d08' }}>
      <canvas ref={ref} style={{ width, height }} />
      {audio ? <Audio src={staticFile('sfx.wav')} /> : null}
      {line ? (
        <div style={{ position: 'absolute', top: 250, left: 90, right: 90, textAlign: 'center', opacity: o, fontFamily: '"Libre Franklin"', fontWeight: 700, fontSize: 66, lineHeight: 1.14, letterSpacing: '-0.015em', color: '#fbf1dc', textShadow: '0 2px 4px rgba(20,10,4,.75), 0 6px 34px rgba(20,10,4,.8)', textWrap: 'balance' }}>{line.text}</div>
      ) : null}
      <div style={{ position: 'absolute', bottom: 330, left: 90, right: 90, textAlign: 'center', fontFamily: '"IM Fell English"', fontSize: 34, color: '#f1e2c2', textShadow: '0 1px 6px rgba(20,10,4,.95)', opacity: interpolate(f, [362, 372], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) }}>
        Suetonius, Tiberius 40. Tacitus, Annals 4.62–63
      </div>
    </AbsoluteFill>
  );
};
