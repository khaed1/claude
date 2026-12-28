import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { Fidenae } from './Fidenae';
import { FPS, T } from './layout.mjs';
registerRoot(() => <Composition id="Fidenae" component={Fidenae} width={1080} height={1920} fps={FPS} durationInFrames={T.total} defaultProps={{ samples: 20, audio: true, res: 1 }} />);
