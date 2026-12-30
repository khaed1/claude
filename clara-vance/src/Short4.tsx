import React, { useState } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, Easing, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { linearTiming, TransitionSeries } from '@remotion/transitions';
import '@fontsource/libre-franklin/800.css';
import '@fontsource/im-fell-english/400.css';
import '@fontsource/alfa-slab-one/400.css';
import tl from './timeline4.json';
import { cue4, scene4 } from './battle';
import { planks, sheetDrop, sheetPull } from './transitions';
import { AMBER, Captions, Count, RED, Source, Stamp } from './Type';

const S = (n: string) => scene4(n).start, E = (n: string) => S(n) + scene4(n).dur, g = (sc: string, w: string, n = 0) => S(sc) + cue4(sc, sc, w, n);
const CUTS: Record<string, () => ReturnType<typeof planks>> = { hook: planks, count: sheetDrop, rings: sheetPull };

// The rendered shot. Only the overview gets a slow push while the camera waits, and settles before it pulls back.
const Shot: React.FC<{ name: string }> = ({ name }) => {
  const f = useCurrentFrame(), z = name === 'cannae' ? interpolate(f, [0, 72, 104], [1, 1.055, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.sin) }) : 1;
  return <OffthreadVideo src={staticFile(`plates/c-${name}.mp4`)} muted style={{ width: '100%', height: '100%', scale: String(z) }} />;
};

// A paper label pinned to an army
const Label: React.FC<{ from: number; to: number; big: string; small: string; y: number; color: string }> = ({ from, to, big, small, y, color }) => {
  const f = useCurrentFrame(); if (f < from || f > to + 5) return null;
  const cb = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const, p = interpolate(f, [from, from + 7, from + 11], [0, 1.06, 1], cb), o = interpolate(f, [from, from + 3, to, to + 5], [0, 1, 1, 0], cb);
  return <div style={{ position: 'absolute', top: y, left: 0, right: 0, display: 'flex', justifyContent: 'center', opacity: o }}><div style={{ scale: String(p), rotate: '-1.5deg', background: 'linear-gradient(100deg,#f3e8cd,#e6d6b2)', borderLeft: `22px solid ${color}`, padding: '16px 40px 20px 30px', boxShadow: '0 16px 40px rgba(15,8,3,.6)', color: '#2a1a10', textAlign: 'center' }}><div style={{ fontFamily: '"Alfa Slab One"', fontSize: 104, lineHeight: 1 }}>{big}</div><div style={{ fontFamily: '"IM Fell English"', fontSize: 54, lineHeight: 1.1, marginTop: 6 }}>{small}</div></div></div>;
};

export const Short4: React.FC = () => {
  const [h] = useState(() => delayRender('fonts'));
  useState(() => { Promise.all(['800 80px "Libre Franklin"', '80px "IM Fell English"', '80px "Alfa Slab One"'].map((x) => document.fonts.load(x))).then(() => continueRender(h)); });
  return (
    <AbsoluteFill style={{ backgroundColor: '#120d0a' }}>
      <AbsoluteFill style={{ isolation: 'isolate' }}><TransitionSeries>
        {tl.scenes.flatMap((s) => [
          <TransitionSeries.Sequence key={s.name} name={s.name} durationInFrames={s.dur + s.tail}><Shot name={s.name} /></TransitionSeries.Sequence>,
          ...(s.tail ? [<TransitionSeries.Transition key={s.name + 't'} presentation={CUTS[s.name]()} timing={linearTiming({ durationInFrames: s.tail })} />] : []),
        ])}
      </TransitionSeries></AbsoluteFill>
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(10,8,12,.62), rgba(10,8,12,.36) 22%, rgba(10,8,12,0) 36%)' }} />

      <Captions top={215} voice={tl.voice} chunks={[
        { line: 'hook', from: 0, to: 4, marks: { 0: { color: RED }, 2: { color: AMBER }, 3: { color: AMBER } } }, { line: 'hook', from: 5, to: 7, marks: { 2: { color: AMBER } }, hold: 20 }, { line: 'hook', from: 8, to: 14, marks: { 4: { color: AMBER, under: true } } },
        { line: 'trap', from: 0, to: 4, marks: { 4: { color: AMBER } } }, { line: 'trap', from: 5, to: 10, marks: { 5: { color: AMBER, under: true } } },
        { line: 'bend', from: 0, to: 5, marks: { 1: { color: AMBER }, 5: { color: AMBER } } }, { line: 'bend', from: 6, to: 8, marks: { 2: { color: AMBER } } },
        { line: 'charge', from: 0, to: 5, marks: { 1: { color: AMBER }, 5: { color: AMBER, under: true } } }, { line: 'charge', from: 6, to: 10, marks: { 0: { color: AMBER } }, hold: 6 },
        { line: 'fall', from: 0, to: 3, marks: { 2: { color: AMBER }, 3: { color: AMBER } } }, { line: 'fall', from: 4, to: 9, marks: { 3: { color: AMBER }, 5: { color: AMBER, under: true } }, hold: 8 },
        { line: 'pocket', from: 0, to: 6, marks: { 6: { color: AMBER, under: true } }, hold: 24 }, { line: 'pocket', from: 7, to: 12, marks: { 4: { color: AMBER }, 5: { color: AMBER } } }, { line: 'pocket', from: 13, to: 16, marks: { 2: { color: RED }, 3: { color: RED, under: true } } },
        { line: 'close', from: 0, to: 2, marks: { 2: { color: AMBER } } }, { line: 'close', from: 3, to: 7, marks: { 2: { color: AMBER }, 4: { color: AMBER, under: true } }, hold: 22 },
        { line: 'circle', from: 0, to: 4, marks: { 4: { color: AMBER } }, hold: 20 }, { line: 'circle', from: 5, to: 6, marks: { 1: { color: AMBER, under: true } }, hold: 10 },
        { line: 'rings', from: 0, to: 5, marks: { 4: { color: AMBER }, 5: { color: AMBER } } }, { line: 'rings', from: 6, to: 8 }, { line: 'rings', from: 9, to: 13, marks: { 3: { color: AMBER } }, hold: 10 },
        { line: 'end', from: 0, to: 3 }, { line: 'end', from: 4, to: 7, marks: { 2: { color: RED, under: true } }, hold: 16 }, { line: 'end', from: 8, to: 9, marks: { 0: { color: AMBER } }, hold: 18 }, { line: 'end', from: 10, to: 11, marks: { 0: { color: AMBER, under: true }, 1: { color: AMBER, under: true } }, hold: 44 },
      ]} />

      <Source from={S('hook') + 40} to={E('hook')} text="Polybius 3.113 and 3.117" top={1690} />
      <Stamp at={g('cannae', 'cannae') + 2} out={g('cannae', 'hannibal') - 12} text="CANNAE" top={215} size={140} angle={-4} />
      <Stamp at={g('cannae', '216')} out={g('cannae', 'hannibal') - 9} text="216 BC" top={500} size={140} angle={3} />
      <Label from={g('cannae', 'hannibal') - 4} to={E('cannae') - 3} big="86,000" small="Rome" y={840} color="#b5342a" />
      <Label from={g('cannae', 'fifty') - 2} to={E('cannae') - 3} big="50,000" small="Hannibal" y={1230} color="#28507c" />
      <Source from={S('cannae') + 12} to={E('cannae')} text="One peg = 50 men" top={1095} />
      <Source from={S('bend') + 10} to={E('bend')} text="Polybius 3.113" top={1775} />
      <Source from={g('charge', 'dust') - 4} to={E('charge')} text="Dust: Livy 22.46" top={1690} />
      <Source from={S('fall') + 12} to={E('fall')} text="Polybius 3.115" top={1775} />
      <Source from={g('pocket', 'wearing') - 6} to={E('pocket')} text="Polybius 3.114, Livy 22.46" top={1690} />
      <Source from={g('close', 'his')} to={E('close')} text="Polybius 3.116" top={1812} />
      <Sequence durationInFrames={g('count', 'livy') - 4} layout="none"><Count from={g('count', 'seventy') - 4} to={g('count', 'thousand') + 6} value={70000} top={250} size={220} sub="dead: Polybius" subAt={g('count', 'dead') - 2} /></Sequence>
      <Sequence durationInFrames={E('count') + 3} layout="none"><Count from={g('count', 'forty') - 6} to={g('count', 'thousand', 1) + 4} value={48000} top={250} size={220} sub="dead: Livy" subAt={g('count', 'forty')} /></Sequence>
      <Source from={S('count') + 14} to={E('count')} text="Polybius 3.117, Livy 22.49" top={1690} />
      <Source from={S('rings') + 14} to={E('rings')} text="Livy 23.12" top={1690} />
      <Source from={S('end') + 14} to={g('end', 'would') - 4} text="Livy 22.51" top={1812} />

      {tl.voice.map((v) => <Sequence key={v.line} from={v.start} layout="none" name={`voice ${v.line}`}><Audio src={staticFile(`voice/${v.file}`)} /></Sequence>)}
      <Audio src={staticFile('short4-sfx.wav')} />
    </AbsoluteFill>
  );
};
