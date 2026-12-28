import React, { useState } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, Easing, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { linearTiming, TransitionSeries } from '@remotion/transitions';
import '@fontsource/libre-franklin/800.css';
import '@fontsource/im-fell-english/400.css';
import '@fontsource/im-fell-english/400-italic.css';
import '@fontsource/alfa-slab-one/400.css';
import tl from './timeline.json';
import { MapCard } from './MapCard';
import { AMBER, Blocks, Captions, Count, RED, Source, Stamp, Tag } from './Type';
import { planks, sheetDrop, sheetPull, whip } from './transitions';
import { cue, scene } from './shots';
import { Arrows } from './Arrows';

const cb = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' } as const;
const g = (sc: string, line: string, w: string, n = 0) => scene(sc).start + cue(sc, line, w, n);
const Clip: React.FC<{ name: string }> = ({ name }) => name === 'map' ? <MapCard /> : <OffthreadVideo src={staticFile(`plates/${name}.mp4`)} muted style={{ width: '100%', height: '100%' }} />;
const CUTS: Record<string, () => ReturnType<typeof whip>> = { hook: () => whip(1), build: sheetDrop, map: sheetPull, coins: () => whip(1), crowd: planks, ground: () => whip(1), toll: planks, law: () => whip(-1) };

const Flash: React.FC<{ at: number; strength?: number }> = ({ at, strength = 0.5 }) => { const f = useCurrentFrame(); return <AbsoluteFill style={{ background: '#ffe9c4', opacity: interpolate(f, [at - 1, at, at + 7], [0, strength, 0], cb), mixBlendMode: 'screen' }} />; };

export const Short1: React.FC = () => {
  const f = useCurrentFrame();
  const [h] = useState(() => delayRender('fonts'));
  useState(() => { Promise.all(['800 80px "Libre Franklin"', '80px "IM Fell English"', '80px "Alfa Slab One"'].map((x) => document.fonts.load(x))).then(() => continueRender(h)); });
  const twenty = g('hook', 'hook', 'twenty'), fifty = g('toll', 'toll', 'fifty'), fall = scene('fall').start;
  // one hard push-in on the freeze and on the first impact
  const punch = 1 + interpolate(f, [twenty - 2, twenty + 3, twenty + 60], [0, 0.05, 0.08], cb) * (f < scene('build').start ? 1 : 0) + interpolate(f, [fall, fall + 4, fall + 30], [0, 0.045, 0], { ...cb, easing: Easing.out(Easing.quad) });
  return (
    <AbsoluteFill style={{ backgroundColor: '#140d08' }}>
      <AbsoluteFill style={{ scale: String(punch) }}>
        <TransitionSeries>
          {tl.scenes.flatMap((s) => [
            <TransitionSeries.Sequence key={s.name} name={s.name} durationInFrames={s.dur + s.tail}><Clip name={s.name} /></TransitionSeries.Sequence>,
            ...(s.tail ? [<TransitionSeries.Transition key={s.name + 't'} presentation={CUTS[s.name]()} timing={linearTiming({ durationInFrames: s.tail })} />] : []),
          ])}
        </TransitionSeries>
      </AbsoluteFill>
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(16,9,4,.62), rgba(16,9,4,.35) 24%, rgba(16,9,4,0) 40%)', opacity: f >= scene('map').start + 4 && f < scene('coins').start + 4 ? 0 : 1 }} />
      <Flash at={fall} />

      <Captions chunks={[
        { line: 'hook', from: 0, to: 3 }, { line: 'hook', from: 4, to: 6, marks: { 2: { color: AMBER, under: true } } },
        { line: 'build', from: 2, to: 5, marks: { 3: { color: AMBER } } }, { line: 'build', from: 6, to: 9, marks: { 2: { color: AMBER, under: true } }, hold: 2 },
        { line: 'build', from: 14, to: 19, marks: { 5: { color: AMBER, circle: true } }, hold: 9 },
        { line: 'crowd', from: 0, to: 4 }, { line: 'crowd', from: 5, to: 8, marks: { 1: { color: AMBER } } }, { line: 'crowd', from: 9, to: 12, marks: { 2: { under: true }, 3: { under: true } }, hold: 8 },
        { line: 'ground', from: 0, to: 4, marks: { 3: { color: AMBER, text: 'TWO' }, 4: { color: AMBER } }, hold: 22 },
        { line: 'ground', from: 6, to: 12, marks: { 5: { color: AMBER }, 6: { color: AMBER } } },
        { line: 'ground', from: 13, to: 17, marks: { 4: { color: RED, under: true } } }, { line: 'ground', from: 18, to: 21 }, { line: 'ground', from: 22, to: 26, marks: { 2: { color: AMBER }, 4: { color: AMBER, under: true } } },
        { line: 'joints', from: 1, to: 5, marks: { 3: { color: RED }, 4: { color: RED } } }, { line: 'joints', from: 6, to: 10 }, { line: 'joints', from: 11, to: 13, marks: { 0: { color: AMBER, text: 'STAMPING' } }, hold: 6 },
        { line: 'law', from: 0, to: 5, marks: { 5: { color: AMBER, under: true } } }, { line: 'law', from: 6, to: 9 }, { line: 'law', from: 10, to: 14, hold: 0 },
        { line: 'end', from: 0, to: 3, marks: { 2: { color: AMBER }, 3: { color: AMBER } }, hold: 0 }, { line: 'end', from: 9, to: 12 }, { line: 'end', from: 13, to: 15, marks: { 1: { color: RED }, 2: { color: RED, under: true } }, hold: 20 },
      ]} />

      <Sequence durationInFrames={scene('build').start + 5} layout="none"><Count from={twenty - 2} to={g('hook', 'hook', 'people') - 4} value={20000} suffix="+" top={300} size={172} circle sub="people" subAt={g('hook', 'hook', 'people')} /></Sequence>
      <Source from={twenty} to={scene('build').start} text="Suetonius, Tiberius 40" />
      <Stamp at={g('build', 'build', 'twenty')} out={g('build', 'build', 'a', 1) - 5} text="AD 27" top={300} />
      <Blocks top={270} out={scene('ground').start - 4} items={[{ text: 'MEN', at: g('crowd', 'crowd', 'men'), color: '#b5483a' }, { text: 'WOMEN', at: g('crowd', 'crowd', 'women'), color: '#5f7f86' }, { text: 'OLD', at: g('crowd', 'crowd', 'old'), color: '#7d8a55' }, { text: 'YOUNG', at: g('crowd', 'crowd', 'young'), color: '#c98a3a' }]} />
      <Tag at={g('ground', 'ground', 'one')} n="1" text="No solid ground" top={1420} out={scene('joints').start - 4} />
      <Arrows />
      <Tag at={g('joints', 'joints', 'two')} n="2" text="Weak joints" top={1420} out={scene('fall').start - 6} />
      <Source from={fall + 16} to={scene('toll').start} text="Order of collapse imagined" />
      <Sequence from={scene('toll').start} durationInFrames={scene('toll').dur + 6} layout="none"><Count from={fifty - 2 - scene('toll').start} to={g('toll', 'toll', 'killed') - 3 - scene('toll').start} value={50000} top={300} sub="killed or injured" subAt={g('toll', 'toll', 'killed') - scene('toll').start} /></Sequence>
      <Source from={fifty} to={scene('law').start} text="Tacitus, Annals 4.63" />
      <Stamp at={g('law', 'law', 'solid')} out={scene('end').start - 2} text="SOLID" top={290} angle={-9} />
      <Sequence from={scene('end').start} durationInFrames={g('end', 'end', 'and') - scene('end').start - 3} layout="none"><Count from={cue('end', 'end', 'almost')} to={cue('end', 'end', 'years')} value={2000} top={330} pre="almost" sub="years old" subAt={cue('end', 'end', 'years')} size={230} /></Sequence>

      {tl.voice.map((v) => <Sequence key={v.line} from={v.start} layout="none" name={`voice ${v.line}`}><Audio src={staticFile(`voice/${v.file}`)} /></Sequence>)}
      <Audio src={staticFile('short1-sfx.wav')} />
    </AbsoluteFill>
  );
};
