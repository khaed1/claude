import React, { useState } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, OffthreadVideo, Sequence, staticFile } from 'remotion';
import '@fontsource/libre-franklin/800.css';
import '@fontsource/im-fell-english/400.css';
import tl from './timeline3test.json';
import { AMBER, Captions, RED, Source } from './Type';

// Look test for the paper theatre: hair becomes snakes, with voice, captions and sound
export const PaperTest: React.FC = () => {
  const [h] = useState(() => delayRender('fonts'));
  useState(() => { Promise.all(['800 80px "Libre Franklin"', '80px "IM Fell English"'].map((x) => document.fonts.load(x))).then(() => continueRender(h)); });
  return (
    <AbsoluteFill style={{ backgroundColor: '#0d0f17' }}>
      <OffthreadVideo src={staticFile('plates/m-snakes.mp4')} muted style={{ width: '100%', height: '100%' }} />
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(10,8,12,.55), rgba(10,8,12,.25) 22%, rgba(10,8,12,0) 34%)' }} />
      <Captions top={215} voice={tl.voice} chunks={[{ line: 'snakes', from: 0, to: 3, marks: { 2: { color: RED } } }, { line: 'snakes', from: 4, to: 8, marks: { 2: { color: AMBER }, 4: { color: RED, under: true } }, hold: 24 }]} />
      <Source from={20} to={186} text="Ovid, Metamorphoses 4.799-801" top={1650} />
      <Sequence from={tl.voice[0].start} layout="none"><Audio src={staticFile('voice/short3/04.mp3')} /></Sequence>
      <Audio src={staticFile('paper-test.wav')} />
    </AbsoluteFill>
  );
};
