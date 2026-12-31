import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { Plate, PlateProps } from './Plate';
import { shots } from './shots';
import { SEA_FRAMES } from './sea';
import { len4 } from './battle';
import { len3 } from './paper';
import { len2 } from './tyre';
import { CUT_FRAMES } from './cutaway';
import { Short1 } from './Short1';
import { CutTest } from './CutTest';
import { Short2 } from './Short2';
import { Short3 } from './Short3';
import { lenPromo } from './promo';
import { lenP, RING_LEAD } from './promokit';
import { len5 } from './syracuse';
import { CLAW, ClawTest } from './ClawTest';
import { Short5 } from './Short5';
import { Promo } from './PromoEdit';
import tlP from './timeline-promo.json';
import tl5 from './timeline5.json';
import { Short4 } from './Short4';
import tl4 from './timeline4.json';
import tl3 from './timeline3.json';
import tl2 from './timeline2.json';
import tl from './timeline.json';
import { FPS } from './layout.mjs';
const PROMO: Record<string, string> = { 's-promo': 'claw', 't-promo': 'island', 'm-promo': 'monster', 'c-promo': 'circle' };
registerRoot(() => (
  <>
    <Composition id="Short1" component={Short1} width={1080} height={1920} fps={FPS} durationInFrames={tl.total} />
    <Composition id="Short2" component={Short2} width={1080} height={1920} fps={FPS} durationInFrames={tl2.total} />
    <Composition id="CutTest" component={CutTest} width={1080} height={1920} fps={FPS} durationInFrames={CUT_FRAMES} />
    <Composition id="Short3" component={Short3} width={1080} height={1920} fps={FPS} durationInFrames={tl3.total} />
    <Composition id="Short4" component={Short4} width={1080} height={1920} fps={FPS} durationInFrames={tl4.total} />
    <Composition id="Short5" component={Short5} width={1080} height={1920} fps={FPS} durationInFrames={tl5.total} />
    <Composition id="Promo" component={Promo} width={1080} height={1920} fps={FPS} durationInFrames={tlP.total} />
    <Composition id="ClawTest" component={ClawTest} width={1080} height={1920} fps={FPS} durationInFrames={CLAW} />
    <Composition id="Plate" component={Plate} width={1080} height={1920} fps={FPS} durationInFrames={100} defaultProps={{ shot: 'hook', samples: 12, res: 0.8 } as PlateProps}
      calculateMetadata={({ props }) => ({ durationInFrames: props.shot === 'sea' ? SEA_FRAMES : PROMO[props.shot] ? lenP(PROMO[props.shot]) + (props.shot === 'c-promo' || props.shot === 'm-promo' ? RING_LEAD : 0) : props.shot.startsWith('p-') ? lenPromo(props.shot.slice(2)) : props.shot.startsWith('s-') ? len5(props.shot.slice(2)) : props.shot.startsWith('c-') ? len4(props.shot.slice(2)) : props.shot.startsWith('m-') ? len3(props.shot.slice(2)) : props.shot === 'cut' ? CUT_FRAMES : props.shot.startsWith('t-') ? len2(props.shot.slice(2)) : shots[props.shot].frames, width: Math.round((1080 * props.res) / 2) * 2, height: Math.round((1920 * props.res) / 2) * 2 })} />
  </>
));
