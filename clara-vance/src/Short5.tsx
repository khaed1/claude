import React, { useState } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from 'remotion';
import { linearTiming, TransitionSeries } from '@remotion/transitions';
import '@fontsource/libre-franklin/800.css';
import '@fontsource/im-fell-english/400.css';
import '@fontsource/alfa-slab-one/400.css';
import tl from './timeline5.json';
import { cue5, scene5 } from './syracuse';
import { planks, wave } from './transitions';
import { AMBER, Captions, RED, Source, Stamp } from './Type';

const S = (n: string) => scene5(n).start, E = (n: string) => S(n) + scene5(n).dur, g = (sc: string, w: string, n = 0) => S(sc) + cue5(sc, w, n);
const CUTS: Record<string, () => ReturnType<typeof planks>> = { hook: wave, fall: planks };
const Shot: React.FC<{ name: string }> = ({ name }) => <OffthreadVideo src={staticFile(`plates/s-${name}.mp4`)} muted style={{ width: '100%', height: '100%' }} />;

export const Short5: React.FC = () => {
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
        { line: 'hook', from: 0, to: 3, marks: { 1: { color: AMBER }, 3: { color: AMBER } } },
        { line: 'hook', from: 4, to: 8, marks: { 3: { color: AMBER } }, hold: 8 },
        { line: 'hook', from: 9, to: 16, marks: { 1: { color: AMBER }, 3: { color: RED }, 4: { color: RED }, 7: { color: AMBER, under: true } }, hold: 10 },
        { line: 'city', from: 3, to: 7, marks: { 0: { color: RED }, 4: { color: AMBER } } },
        { line: 'city', from: 8, to: 10, marks: { 1: { color: AMBER, under: true } }, hold: 14 },
        { line: 'ladder', from: 0, to: 7, marks: { 2: { color: AMBER }, 4: { color: AMBER } } },
        { line: 'ladder', from: 8, to: 12, marks: { 4: { color: AMBER, under: true } }, hold: 10 },
        { line: 'old', from: 0, to: 4, marks: { 4: { color: AMBER, under: true } }, hold: 12 },
        { line: 'stones', from: 0, to: 7, marks: { 0: { color: AMBER }, 5: { color: AMBER } }, hold: 16 },
        { line: 'stones', from: 8, to: 16, marks: { 0: { color: AMBER }, 3: { color: AMBER }, 7: { color: AMBER, under: true } }, hold: 10 },
        { line: 'claw', from: 0, to: 5, marks: { 2: { color: AMBER }, 3: { color: AMBER } }, hold: 12 },
        { line: 'claw', from: 6, to: 11, marks: { 1: { color: AMBER }, 4: { color: AMBER }, 5: { color: AMBER, under: true } }, hold: 8 },
        { line: 'grab', from: 0, to: 6, marks: { 1: { color: AMBER }, 3: { color: AMBER } }, hold: 10 },
        { line: 'grab', from: 7, to: 14, marks: { 4: { color: AMBER }, 5: { color: AMBER }, 7: { color: AMBER, under: true } }, hold: 12 },
        { line: 'tail', from: 0, to: 5, marks: { 5: { color: AMBER, under: true } } },
        { line: 'tail', from: 6, to: 9, marks: { 2: { color: RED }, 3: { color: RED, under: true } }, hold: 14 },
        { line: 'sink', from: 0, to: 2, marks: { 1: { color: AMBER } } },
        { line: 'sink', from: 3, to: 6, marks: { 3: { color: AMBER, under: true } }, hold: 10 },
        { line: 'rope', from: 0, to: 9, marks: { 3: { color: RED }, 6: { color: AMBER, under: true } }, hold: 14 },
        { line: 'rope', from: 10, to: 11, marks: { 1: { color: AMBER, under: true } }, hold: 18 },
        { line: 'fall', from: 0, to: 2, marks: { 2: { color: AMBER } }, hold: 12 },
        { line: 'fall', from: 6, to: 8, marks: { 2: { color: RED, under: true } }, hold: 12 },
        { line: 'fall', from: 9, to: 13, marks: { 2: { color: RED }, 3: { color: RED } }, hold: 16 },
        { line: 'end', from: 0, to: 6, marks: { 6: { color: AMBER } }, hold: 14 },
        { line: 'end', from: 7, to: 12, marks: { 5: { color: AMBER, under: true } }, hold: 44 },
      ]} />

      <Source from={g('hook', 'lifted') + 6} to={E('hook')} text="Polybius 8.6, Livy 24.34" top={1690} />
      <Stamp at={g('city', 'syracuse') + 2} out={g('city', 'rome') - 10} text="SYRACUSE" top={215} size={128} angle={-4} />
      <Stamp at={g('city', '213')} out={g('city', 'rome') - 7} text="213 BC" top={480} size={140} angle={3} />
      <Source from={g('city', 'sea')} to={E('city')} text="Polybius 8.4" top={1690} />
      <Source from={S('ladder') + 10} to={E('ladder')} text="Polybius 8.4" top={1690} />
      <Source from={g('stones', 'close')} to={E('stones')} text="Polybius 8.5" top={1690} />
      <Source from={g('claw', 'swings')} to={E('claw')} text="Polybius 8.6" top={1690} />
      <Source from={S('grab') + 66} to={E('grab')} text="Livy 24.34" top={1690} />
      <Source from={S('tail') + 6} to={E('tail')} text="Polybius 8.6" top={1690} />
      <Source from={S('sink') + 6} to={E('sink')} text="Polybius 8.6" top={1690} />
      <Source from={S('rope') + 10} to={E('rope')} text="Plutarch, Marcellus 17" top={1690} />
      <Stamp at={g('fall', '212') + 2} out={g('fall', 'the') - 2} text="212 BC" top={215} size={150} angle={-4} />
      <Source from={g('fall', 'soldier') - 6} to={E('fall')} text="Livy 25.31" top={1690} />

      {tl.voice.map((v) => <Sequence key={v.line} from={v.start} layout="none" name={`voice ${v.line}`}><Audio src={staticFile(`voice/${v.file}`)} /></Sequence>)}
      <Audio src={staticFile('short5-sfx.wav')} />
    </AbsoluteFill>
  );
};
