import React, { useState } from 'react';
import { AbsoluteFill, Audio, continueRender, delayRender, OffthreadVideo, Sequence, staticFile } from 'remotion';
import '@fontsource/libre-franklin/800.css';
import '@fontsource/im-fell-english/400.css';
import { Source, Tag } from './Type';
import { CUE, CUT_FRAMES } from './cutaway';

// Look test for the building scene: the plate, the voice and the three step cards.
export const CutTest: React.FC = () => {
  const [h] = useState(() => delayRender('fonts'));
  useState(() => { Promise.all(['800 80px "Libre Franklin"', '80px "IM Fell English"'].map((x) => document.fonts.load(x))).then(() => continueRender(h)); });
  return (
    <AbsoluteFill style={{ backgroundColor: '#140d08' }}>
      <OffthreadVideo src={staticFile('plates/t-build.mp4')} muted style={{ width: '100%', height: '100%' }} />
      <AbsoluteFill style={{ background: 'linear-gradient(180deg, rgba(16,9,4,.62), rgba(16,9,4,.35) 24%, rgba(16,9,4,0) 40%)' }} />
      <Tag at={CUE.stakes} n="1" text="Stakes in the mud" top={290} out={CUE.stones - 8} />
      <Tag at={CUE.stones} n="2" text="Stones between them" top={290} out={CUE.timber - 8} />
      <Tag at={CUE.timber} n="3" text="Timber on top" top={290} />
      <Source from={14} to={CUT_FRAMES} text="Arrian, Anabasis 2.18" />
      <Sequence from={4} layout="none"><Audio src={staticFile('voice/short2/04.mp3')} /></Sequence>
    </AbsoluteFill>
  );
};
