import React, { useState } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, OffthreadVideo, Sequence, staticFile } from 'remotion';
import '@fontsource/libre-franklin/800.css';
import '@fontsource/im-fell-english/400.css';
import { scene4 } from './battle';
import tl from './timeline4.json';
import { AMBER, Captions, RED, Source } from './Type';

// Look test for the battle table: the charge and the moment the crescent turns inside out
const A = scene4('charge').start, SC = ['charge', 'fall'];
export const TEST4 = scene4('pocket').start - A;
export const BattleTest: React.FC = () => {
  const [h] = useState(() => delayRender('fonts'));
  useState(() => { Promise.all(['800 80px "Libre Franklin"', '80px "IM Fell English"'].map((x) => document.fonts.load(x))).then(() => continueRender(h)); });
  return <AbsoluteFill style={{ backgroundColor: '#120d0a' }}><Sequence from={-A} layout="none">
    {SC.map((n) => <Sequence key={n} from={scene4(n).start} durationInFrames={scene4(n).dur}><OffthreadVideo src={staticFile(`plates/c-${n}.mp4`)} muted style={{ width: '100%', height: '100%' }} /></Sequence>)}
    <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(16,10,6,.66), rgba(16,10,6,.42) 20%, rgba(16,10,6,0) 33%)' }} />
    <Captions top={215} voice={tl.voice} chunks={[
      { line: 'charge', from: 0, to: 5, marks: { 1: { color: RED }, 5: { color: RED, under: true } } }, { line: 'charge', from: 6, to: 10, marks: { 0: { color: AMBER } }, hold: 6 },
      { line: 'fall', from: 0, to: 3, marks: { 2: { color: AMBER }, 3: { color: AMBER } } }, { line: 'fall', from: 4, to: 9, marks: { 3: { color: RED }, 5: { color: RED, under: true } }, hold: 8 },
    ]} />
    <Source from={A + 60} to={scene4('charge').start + scene4('charge').dur} text="Dust: Livy 22.46" top={1690} />
    <Source from={scene4('fall').start + 12} to={scene4('pocket').start} text="Polybius 3.115. One peg = 50 men" top={1775} />
    {tl.voice.filter((v) => SC.includes(v.line)).map((v) => <Sequence key={v.line} from={v.start} layout="none"><Audio src={staticFile(`voice/${v.file}`)} /></Sequence>)}
  </Sequence><Audio src={staticFile('battle-test.wav')} /></AbsoluteFill>;
};
