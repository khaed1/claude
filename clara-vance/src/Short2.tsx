import React, { useState } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, Easing, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { linearTiming, TransitionSeries } from '@remotion/transitions';
import '@fontsource/libre-franklin/800.css';
import '@fontsource/im-fell-english/400.css';
import '@fontsource/im-fell-english/400-italic.css';
import '@fontsource/alfa-slab-one/400.css';
import tl from './timeline2.json';
import { IslandMap, TodayMap } from './TyreMaps';
import { AMBER, Captions, Count, INK, RED, Source, Stamp, Tag } from './Type';
import { planks, sheetDrop, sheetPull, wave } from './transitions';
import { cue2, scene2 } from './tyre';

const cb = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const S = (n: string) => scene2(n).start, E = (n: string) => S(n) + scene2(n).dur, g = (sc: string, line: string, w: string, n = 0) => S(sc) + cue2(sc, line, w, n);
const Clip: React.FC<{ name: string }> = ({ name }) => name === 'map' ? <IslandMap /> : name === 'today' ? <TodayMap /> : <OffthreadVideo src={staticFile(`plates/t-${name}.mp4`)} muted style={{ width: '100%', height: '100%' }} />;
const CUTS: Record<string, () => ReturnType<typeof wave>> = { wide: sheetDrop, map: sheetPull, gate: () => wave(1), climb: planks, old: () => wave(-1), build: () => wave(1), burn: () => wave(-1), fleet: () => wave(1), breach: () => wave(-1), after: () => wave(1), sand: sheetDrop, today: sheetPull };

// A hand-drawn arrow with a paper label, for things that need a name
const Name: React.FC<{ from: number; to: number; text: string; x: number; y: number; ax: number; ay: number }> = ({ from, to, text, x, y, ax, ay }) => {
  const f = useCurrentFrame(); if (f < from || f > to + 6) return null;
  const o = interpolate(f, [from, from + 5, to, to + 6], [0, 1, 1, 0], cb), k = interpolate(f, [from + 3, from + 14], [0, 1], { ...cb, easing: Easing.out(Easing.cubic) }), a = Math.atan2(ay - y, ax - x), hd = (s: number) => `${ax - Math.cos(a + s) * 40},${ay - Math.sin(a + s) * 40}`;
  return <AbsoluteFill style={{ opacity: o }}><svg viewBox="0 0 1080 1920" width="1080" height="1920"><path d={`M ${x} ${y} Q ${(x + ax) / 2 + 30} ${(y + ay) / 2 - 30} ${ax} ${ay}`} fill="none" stroke={RED} strokeWidth="10" strokeLinecap="round" pathLength={1} strokeDasharray={`${k} 2`} />{k > 0.9 ? <polyline points={`${hd(0.5)} ${ax},${ay} ${hd(-0.5)}`} fill="none" stroke={RED} strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" /> : null}</svg>
    <div style={{ position: 'absolute', left: x, top: y, translate: '-50% -50%', rotate: '-2deg', whiteSpace: 'nowrap', background: 'linear-gradient(100deg,#f3e8cd,#e6d6b2)', color: '#2a1a10', fontFamily: '"IM Fell English"', fontSize: 62, lineHeight: 1, padding: '16px 30px 20px', boxShadow: '0 12px 30px rgba(15,8,3,.6)' }}>{text}</div></AbsoluteFill>;
};
// Half a mile of water, measured from the beach to the island
const Strait: React.FC = () => {
  const f = useCurrentFrame() - S('strait'); if (f < 8 || f >= scene2('strait').dur) return null;
  const k = interpolate(f, [8, 34], [0, 1], { ...cb, easing: Easing.inOut(Easing.cubic) }), y0 = 1430, y1 = 1050;
  return <AbsoluteFill><svg viewBox="0 0 1080 1920" width="1080" height="1920" style={{ filter: 'drop-shadow(0 4px 6px rgba(20,10,4,.8))' }}><line x1="400" y1={y0} x2="400" y2={y0 + (y1 - y0) * k} stroke={INK} strokeWidth="10" strokeDasharray="30 18" /><line x1="350" y1={y0} x2="450" y2={y0} stroke={INK} strokeWidth="10" /><line x1="350" y1={y0 + (y1 - y0) * k} x2="450" y2={y0 + (y1 - y0) * k} stroke={INK} strokeWidth="10" /></svg></AbsoluteFill>;
};

export const Short2: React.FC = () => {
  const f = useCurrentFrame(); const [h] = useState(() => delayRender('fonts'));
  useState(() => { Promise.all(['800 80px "Libre Franklin"', '80px "IM Fell English"', 'italic 58px "IM Fell English"', '80px "Alfa Slab One"'].map((x) => document.fonts.load(x))).then(() => continueRender(h)); });
  const hundred = g('climb', 'walls', 'a', 3), two = g('fleet', 'fleet', 'more'), onMap = (f >= S('map') + 5 && f < S('gate') + 5) || (f >= S('today') + 5 && f < S('end') + 4);
  return (
    <AbsoluteFill style={{ backgroundColor: '#140d08' }}>
      <AbsoluteFill style={{ isolation: 'isolate' }}><TransitionSeries>
        {tl.scenes.flatMap((s) => [
          <TransitionSeries.Sequence key={s.name} name={s.name} durationInFrames={s.dur + s.tail}><Clip name={s.name} /></TransitionSeries.Sequence>,
          ...(s.tail ? [<TransitionSeries.Transition key={s.name + 't'} presentation={CUTS[s.name]()} timing={linearTiming({ durationInFrames: s.tail })} />] : []),
        ])}
      </TransitionSeries></AbsoluteFill>
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(16,9,4,.6), rgba(16,9,4,.34) 24%, rgba(16,9,4,0) 38%)', opacity: onMap ? 0 : 1 }} />

      <Captions top={250} voice={tl.voice} chunks={[
        { line: 'hook', from: 0, to: 4, marks: { 4: { color: AMBER, under: true } } }, { line: 'hook', from: 5, to: 7 }, { line: 'hook', from: 8, to: 11, marks: { 3: { color: AMBER, circle: true } }, hold: 8 },
        { line: 'refuse', from: 3, to: 7, marks: { 3: { color: RED } } }, { line: 'refuse', from: 8, to: 10, marks: { 2: { color: RED, under: true } }, hold: 12 },
        { line: 'walls', from: 0, to: 4, marks: { 0: { color: AMBER }, 1: { color: AMBER }, 2: { color: AMBER } } }, { line: 'walls', from: 5, to: 6 }, { line: 'walls', from: 7, to: 12, hold: 0 },
        { line: 'old', from: 0, to: 3 }, { line: 'old', from: 4, to: 9, marks: { 1: { color: AMBER }, 2: { color: AMBER } } }, { line: 'old', from: 10, to: 15, marks: { 5: { color: AMBER, under: true } }, hold: 4 },
        { line: 'fire', from: 0, to: 5 }, { line: 'fire', from: 6, to: 8, marks: { 0: { color: AMBER }, 2: { color: AMBER } } }, { line: 'fire', from: 9, to: 11, marks: { 2: { color: RED, under: true } } }, { line: 'fire', from: 12, to: 17, hold: 6 },
        { line: 'burn', from: 0, to: 2, marks: { 2: { color: RED } }, hold: 22 },
        { line: 'fleet', from: 0, to: 2 }, { line: 'fleet', from: 3, to: 6, marks: { 3: { color: AMBER } }, hold: 0 },
        { line: 'breach', from: 0, to: 2, marks: { 1: { color: AMBER }, 2: { color: AMBER } } }, { line: 'breach', from: 3, to: 5, marks: { 2: { color: RED, under: true } }, hold: 2 }, { line: 'breach', from: 6, to: 7, hold: 4 }, { line: 'breach', from: 8, to: 13, hold: 10 },
        { line: 'sand', from: 0, to: 3, marks: { 3: { color: AMBER, under: true } } }, { line: 'sand', from: 4, to: 7, marks: { 0: { color: AMBER } } }, { line: 'sand', from: 8, to: 10, hold: 8 },
        { line: 'end', from: 4, to: 7 }, { line: 'end', from: 8, to: 9, marks: { 0: { color: AMBER, under: true } }, hold: 26 },
      ]} />

      <Stamp at={g('map', 'refuse', '332')} out={E('map') - 6} text="332 BC" top={250} size={170} />
      <Source from={S('gate') + 14} to={E('gate')} text="Arrian, Anabasis 2.16" />
      <Strait />
      <Sequence durationInFrames={E('climb') + 2} layout="none"><Count from={hundred - 2} to={g('climb', 'walls', 'fifty') + 6} value={150} top={250} size={250} sub="feet high" subAt={g('climb', 'walls', 'feet')} /></Sequence>
      <Source from={hundred - 6} to={E('climb')} text="Arrian 2.21. Probably too high" top={1500} />
      <Name from={S('wide') + 34} to={E('wide') - 6} text="Siege tower" x={560} y={720} ax={800} ay={800} />
      <Source from={S('old') + 14} to={E('old')} text="Diodorus 17.40" />
      <Tag at={g('build', 'build', 'stakes')} n="1" text="Stakes in the mud" top={270} out={g('build', 'build', 'stones') - 8} />
      <Tag at={g('build', 'build', 'stones')} n="2" text="Stones between them" top={270} out={g('build', 'build', 'timber') - 8} />
      <Tag at={g('build', 'build', 'timber')} n="3" text="Timber on top" top={270} out={E('build') - 2} />
      <Source from={S('build') + 14} to={E('build')} text="Arrian, Anabasis 2.18" top={1610} />
      <Source from={S('fire') + 14} to={E('fire')} text="Arrian, Anabasis 2.19" top={1640} />
      <Sequence durationInFrames={E('fleet') + 2} layout="none"><Count from={two - 2} to={g('fleet', 'fleet', 'hundred') + 4} value={200} suffix="+" top={250} size={280} sub="ships" subAt={g('fleet', 'fleet', 'came')} /></Sequence>
      <Source from={two} to={E('fleet')} text="Arrian, Anabasis 2.20" />
      <Source from={S('after') + 12} to={E('after')} text="Diodorus 17.46, Arrian 2.24" top={1640} />
      <Source from={g('sand', 'sand', 'sand')} to={E('sand')} text="Marriner and others, PNAS 2007" />
      <Stamp at={g('today', 'end', 'today')} out={E('today') + 2} text="TODAY" top={270} size={170} angle={-5} />

      {tl.voice.map((v) => <Sequence key={v.line} from={v.start} layout="none" name={`voice ${v.line}`}><Audio src={staticFile(`voice/${v.file}`)} /></Sequence>)}
      <Audio src={staticFile('short2-sfx.wav')} />
    </AbsoluteFill>
  );
};
