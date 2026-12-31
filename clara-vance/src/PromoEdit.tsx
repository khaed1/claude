import React, { useState } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, Img, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from 'remotion';
import '@fontsource/libre-franklin/800.css';
import '@fontsource/im-fell-english/400.css';
import '@fontsource/alfa-slab-one/400.css';
import tl from './timeline-promo.json';
import { RING_CUT, RING_FRAMES, ringAt, ringR, SNAKE_CUT, SNAKE_FRAMES } from './promo';
import { RING_LEAD } from './promokit';
import { AMBER, Captions } from './Type';

const S = (n: string) => tl.scenes.find((s) => s.name === n)!.start;
const Shot: React.FC<{ src: string }> = ({ src }) => <OffthreadVideo src={staticFile(`plates/${src}.mp4`)} muted style={{ width: '100%', height: '100%' }} />;
const Cut: React.FC<{ dir: string; n: number }> = ({ dir, n }) => { const f = Math.min(useCurrentFrame(), n - 1); return <Img src={staticFile(`plates/${dir}/${String(f).padStart(3, '0')}.png`)} style={{ position: 'absolute', width: 1080, height: 1920, filter: 'drop-shadow(0 16px 20px rgba(12,6,2,.55))' }} />; };

// The battle is seen only inside the circle, and only as far as the snake has gone round. t: frames since the snake came in
const Inside: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const t = useCurrentFrame() + RING_CUT - RING_LEAD, a = ringAt(t), k = a * (2 - a), R = ringR(t), L = 2 * Math.PI * R * 0.985, turn = Math.max(0, -8.5 + k * (8.5 + L)) / R, r = R * 100;
  if (turn <= 0) return null;
  if (t >= RING_FRAMES - 2) return <AbsoluteFill>{children}</AbsoluteFill>;
  const x = 540 + r * Math.cos(1.5 * Math.PI + turn), y = 960 - r * Math.sin(1.5 * Math.PI + turn);
  return <AbsoluteFill style={{ clipPath: turn > 6.1 ? `circle(${r}px at 540px 960px)` : `path('M540 960 L540 ${960 + r} A${r} ${r} 0 ${turn > Math.PI ? 1 : 0} 0 ${x} ${y} Z')` }}>{children}</AbsoluteFill>;
};

const Shade: React.FC = () => { const f = useCurrentFrame(); return <AbsoluteFill style={{ opacity: interpolate(f, [S('dark') - 14, S('dark')], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }), background: 'linear-gradient(180deg, rgba(10,8,12,.62), rgba(10,8,12,.36) 22%, rgba(10,8,12,0) 36%)' }} />; };

export const Promo: React.FC = () => {
  const [h] = useState(() => delayRender('fonts'));
  useState(() => { Promise.all(['800 80px "Libre Franklin"', '80px "IM Fell English"', '80px "Alfa Slab One"'].map((x) => document.fonts.load(x))).then(() => continueRender(h)); });
  const A = { color: AMBER };
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <Sequence durationInFrames={S('island')}><Shot src="s-promo" /></Sequence>
      <Sequence from={S('island')} durationInFrames={S('monster') - S('island')}><Shot src="t-promo" /></Sequence>
      <Sequence from={S('monster')} durationInFrames={S('circle') - S('monster') + RING_LEAD}><Shot src="m-promo" /></Sequence>
      <Sequence from={S('circle') - RING_LEAD} durationInFrames={S('arena') - S('circle') + RING_LEAD}><Inside><Shot src="c-promo" /></Inside></Sequence>
      <Sequence from={S('arena')} durationInFrames={S('dark') - S('arena')}><Shot src="pfall" /></Sequence>
      <Sequence from={S('table')}><Shot src="p-table" /></Sequence>
      <Shade />

      {/* the word that is missing from a line is standing in the scene */}
      <Captions top={215} voice={tl.voice} chunks={[
        { line: 'claw', from: 0, to: 3, marks: { 1: A, 2: A }, hold: 6 },
        { line: 'island', from: 0, to: 0, hold: 5 },
        { line: 'island', from: 2, to: 3, hold: 10 },
        { line: 'monster', from: 0, to: 0, hold: 8 },
        { line: 'monster', from: 2, to: 5, hold: 4 },
        { line: 'monster', from: 6, to: 6, hold: 6 },
        { line: 'circle', from: 0, to: 2, marks: { 1: A }, hold: 8 },
        { line: 'stadium', from: 0, to: 0, hold: 4 },
        { line: 'stadium', from: 2, to: 7, marks: { 4: A }, hold: 6 },
        { line: 'table', from: 0, to: 4, marks: { 0: A, 1: A }, hold: 14 },
        { line: 'table', from: 5, to: 11, marks: { 0: A, 6: { ...A, under: true } }, hold: 10 },
        { line: 'name', from: 0, to: 1, hold: 10 },
        { line: 'start', from: 0, to: 3, marks: { 3: { ...A, under: true } }, hold: 60 },
      ]} />
      <Captions top={1545} voice={tl.voice} chunks={[{ line: 'claw', from: 5, to: 5, marks: { 0: A }, hold: 2 }]} />

      <Sequence from={S('monster') - SNAKE_CUT} durationInFrames={SNAKE_FRAMES}><Cut dir="p-snakes" n={SNAKE_FRAMES} /></Sequence>
      <Sequence from={S('circle') - RING_CUT} durationInFrames={RING_FRAMES}><Cut dir="p-ring" n={RING_FRAMES} /></Sequence>

      {tl.voice.map((v) => <Sequence key={v.line} from={v.start} layout="none" name={`voice ${v.line}`}><Audio src={staticFile(`voice/${v.file}`)} /></Sequence>)}
      <Audio src={staticFile('promo-sfx.wav')} />
    </AbsoluteFill>
  );
};
