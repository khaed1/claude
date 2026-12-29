import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { Plate, PlateProps } from './Plate';
import { shots } from './shots';
import { SEA_FRAMES } from './sea';
import { PaperTest } from './PaperTest';
import { PAPER_FRAMES } from './paper';
import { len2 } from './tyre';
import { CUT_FRAMES } from './cutaway';
import { Short1 } from './Short1';
import { CutTest } from './CutTest';
import { Short2 } from './Short2';
import tl2 from './timeline2.json';
import tl from './timeline.json';
import { FPS } from './layout.mjs';
registerRoot(() => (
  <>
    <Composition id="Short1" component={Short1} width={1080} height={1920} fps={FPS} durationInFrames={tl.total} />
    <Composition id="Short2" component={Short2} width={1080} height={1920} fps={FPS} durationInFrames={tl2.total} />
    <Composition id="PaperTest" component={PaperTest} width={1080} height={1920} fps={FPS} durationInFrames={PAPER_FRAMES} />
    <Composition id="CutTest" component={CutTest} width={1080} height={1920} fps={FPS} durationInFrames={CUT_FRAMES} />
    <Composition id="Plate" component={Plate} width={1080} height={1920} fps={FPS} durationInFrames={100} defaultProps={{ shot: 'hook', samples: 12, res: 0.8 } as PlateProps}
      calculateMetadata={({ props }) => ({ durationInFrames: props.shot === 'sea' ? SEA_FRAMES : props.shot.startsWith('m-') ? PAPER_FRAMES : props.shot === 'cut' ? CUT_FRAMES : props.shot.startsWith('t-') ? len2(props.shot.slice(2)) : shots[props.shot].frames, width: Math.round((1080 * props.res) / 2) * 2, height: Math.round((1920 * props.res) / 2) * 2 })} />
  </>
));
