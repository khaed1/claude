import React, { useState } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, OffthreadVideo, Sequence, staticFile } from 'remotion';
import { linearTiming, TransitionSeries } from '@remotion/transitions';
import '@fontsource/libre-franklin/800.css';
import '@fontsource/im-fell-english/400.css';
import '@fontsource/alfa-slab-one/400.css';
import tl from './timeline3.json';
import { cue3, scene3 } from './paper';
import { curtain, sheetDrop, sheetPull } from './transitions';
import { AMBER, Captions, RED, Source, Stamp } from './Type';

const S = (n: string) => scene3(n).start, E = (n: string) => S(n) + scene3(n).dur, g = (sc: string, w: string, n = 0) => S(sc) + cue3(sc, sc, w, n);
const CUTS: Record<string, () => ReturnType<typeof curtain>> = { hook: sheetDrop, hair: curtain, snakes: sheetPull, stone: curtain, pegasus: sheetDrop, chest: sheetPull, hesiod: curtain };

export const Short3: React.FC = () => {
  const [h] = useState(() => delayRender('fonts'));
  useState(() => { Promise.all(['800 80px "Libre Franklin"', '80px "IM Fell English"', '80px "Alfa Slab One"'].map((x) => document.fonts.load(x))).then(() => continueRender(h)); });
  return (
    <AbsoluteFill style={{ backgroundColor: '#0d0f17' }}>
      <AbsoluteFill style={{ isolation: 'isolate' }}><TransitionSeries>
        {tl.scenes.flatMap((s) => [
          <TransitionSeries.Sequence key={s.name} name={s.name} durationInFrames={s.dur + s.tail}><OffthreadVideo src={staticFile(`plates/m-${s.name}.mp4`)} muted style={{ width: '100%', height: '100%' }} /></TransitionSeries.Sequence>,
          ...(s.tail ? [<TransitionSeries.Transition key={s.name + 't'} presentation={CUTS[s.name]()} timing={linearTiming({ durationInFrames: s.tail })} />] : []),
        ])}
      </TransitionSeries></AbsoluteFill>
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(10,8,12,.62), rgba(10,8,12,.36) 22%, rgba(10,8,12,0) 36%)' }} />

      <Captions top={215} voice={tl.voice} chunks={[
        { line: 'hook', from: 0, to: 5, marks: { 2: { color: AMBER }, 5: { color: RED } } }, { line: 'hook', from: 6, to: 9 }, { line: 'hook', from: 10, to: 13, marks: { 3: { color: AMBER, under: true } } },
        { line: 'hair', from: 0, to: 4, marks: { 3: { color: AMBER } } }, { line: 'hair', from: 5, to: 10, marks: { 5: { color: AMBER } } }, { line: 'hair', from: 11, to: 15, marks: { 4: { color: AMBER, under: true } } },
        { line: 'temple', from: 0, to: 5, marks: { 2: { color: AMBER }, 5: { color: AMBER } } }, { line: 'temple', from: 6, to: 7, marks: { 0: { color: RED } } }, { line: 'temple', from: 8, to: 11, marks: { 3: { color: RED, under: true } }, hold: 24 },
        { line: 'turn', from: 0, to: 3, marks: { 2: { color: AMBER }, 3: { color: AMBER } } }, { line: 'turn', from: 4, to: 7, marks: { 3: { color: AMBER, under: true } } }, { line: 'turn', from: 8, to: 10 },
        { line: 'snakes', from: 0, to: 3, marks: { 2: { color: RED } } }, { line: 'snakes', from: 4, to: 8, marks: { 2: { color: AMBER }, 4: { color: RED, under: true } }, hold: 24 },
        { line: 'stone', from: 0, to: 4, marks: { 4: { color: AMBER } } }, { line: 'stone', from: 5, to: 7, marks: { 2: { color: RED, under: true } }, hold: 30 },
        { line: 'perseus', from: 0, to: 4, marks: { 0: { color: AMBER } } }, { line: 'perseus', from: 5, to: 8, marks: { 3: { color: AMBER } } }, { line: 'perseus', from: 9, to: 12, marks: { 2: { color: AMBER }, 3: { color: AMBER } } }, { line: 'perseus', from: 13, to: 17, marks: { 4: { color: RED } }, hold: 10 },
        { line: 'pegasus', from: 0, to: 2, marks: { 2: { color: RED } } }, { line: 'pegasus', from: 3, to: 6 }, { line: 'pegasus', from: 7, to: 7, marks: { 0: { color: AMBER, under: true } }, hold: 22 },
        { line: 'chest', from: 0, to: 1, marks: { 1: { color: AMBER } } }, { line: 'chest', from: 2, to: 6, marks: { 4: { color: RED } } }, { line: 'chest', from: 7, to: 9, marks: { 2: { color: AMBER, under: true } } },
        { line: 'hesiod', from: 0, to: 3, marks: { 3: { color: AMBER } }, hold: 8 }, { line: 'hesiod', from: 8, to: 10, marks: { 0: { color: AMBER } } }, { line: 'hesiod', from: 11, to: 13, marks: { 1: { color: RED } } }, { line: 'hesiod', from: 14, to: 16, marks: { 1: { color: RED } }, hold: 20 },
        { line: 'end', from: 0, to: 4, marks: { 1: { color: AMBER }, 4: { color: RED, under: true } }, hold: 44 },
      ]} />

      <Stamp at={g('hesiod', 'seven')} out={g('hesiod', 'hesiod') - 9} text="700 YEARS" top={240} size={140} angle={-5} />
      <Source from={g('hair', 'ovid') - 4} to={E('hair')} text="Ovid, Metamorphoses 4.794" top={1560} />
      <Source from={S('temple') + 14} to={E('temple')} text="Ovid, Metamorphoses 4.798" top={1560} />
      <Source from={S('snakes') + 20} to={E('snakes')} text="Ovid, Metamorphoses 4.801" top={1470} />
      <Source from={S('stone') + 14} to={E('stone')} text="Ovid, Metamorphoses 4.780" top={1690} />
      <Source from={S('shield') + 6} to={E('shield')} text="Ovid, Metamorphoses 4.782" top={1560} />
      <Source from={S('chest') + 14} to={E('chest')} text="Ovid, Metamorphoses 4.803" top={1690} />
      <Source from={g('hesiod', 'hesiod')} to={E('hesiod')} text="Hesiod, Theogony 274-283" top={1690} />

      {tl.voice.map((v) => <Sequence key={v.line} from={v.start} layout="none" name={`voice ${v.line}`}><Audio src={staticFile(`voice/${v.file}`)} /></Sequence>)}
      <Audio src={staticFile('short3-sfx.wav')} />
    </AbsoluteFill>
  );
};
