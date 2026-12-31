import React, { useState } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, OffthreadVideo, Sequence, staticFile } from 'remotion';
import '@fontsource/libre-franklin/800.css';
import '@fontsource/im-fell-english/400.css';
import tl from './timeline5.json';
import { scene5 } from './syracuse';
import { AMBER, Captions, RED, Source } from './Type';

// Look test for short 5: the two shots where the claw lifts a ship and lets it go
const G = scene5('grab'), T = scene5('tail'); export const CLAW = G.dur + T.dur;
export const ClawTest: React.FC = () => {
  const [h] = useState(() => delayRender('fonts')); React.useEffect(() => { document.fonts.load('800 80px "Libre Franklin"').then(() => document.fonts.load('400 40px "IM Fell English"')).then(() => continueRender(h)); }, [h]);
  return <AbsoluteFill style={{ background: '#0d0906' }}>
    {[G, T].map((s) => <Sequence key={s.name} from={s.start - G.start} durationInFrames={s.dur}><OffthreadVideo src={staticFile(`plates/s-${s.name}.mp4`)} muted style={{ width: '100%', height: '100%' }} /></Sequence>)}
    <Sequence from={-G.start} layout="none">
      <Captions top={215} voice={tl.voice} chunks={[
        { line: 'grab', from: 0, to: 6, marks: { 1: { color: AMBER }, 3: { color: AMBER } }, hold: 10 }, { line: 'grab', from: 7, to: 13, marks: { 3: { color: AMBER }, 4: { color: AMBER } }, hold: 20 },
        { line: 'tail', from: 0, to: 5, marks: { 5: { color: AMBER, under: true } } }, { line: 'tail', from: 6, to: 9, marks: { 2: { color: RED }, 3: { color: RED, under: true } }, hold: 14 },
      ]} />
      <Source from={G.start + 66} to={G.start + G.dur} text="Livy 24.34" top={1690} />
      <Source from={T.start + 6} to={T.start + T.dur} text="Polybius 8.6" top={1690} />
      {tl.voice.filter((v) => ['grab', 'tail'].includes(v.line)).map((v) => <Sequence key={v.line} from={v.start} layout="none"><Audio src={staticFile(`voice/${v.file}`)} /></Sequence>)}
    </Sequence>
    <Audio src={staticFile('claw-test.wav')} />
  </AbsoluteFill>;
};
