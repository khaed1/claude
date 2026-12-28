import { Config } from '@remotion/cli/config';
import fs from 'node:fs';
Config.setEntryPoint('src/index.tsx');
Config.setVideoImageFormat('jpeg');
Config.setJpegQuality(94);
Config.setCrf(17);
// Software rendering is slow to start with several tabs open.
Config.setDelayRenderTimeoutInMilliseconds(300000);
Config.setChromiumOpenGlRenderer(process.env.REMOTION_GL === 'gpu' ? 'angle' : 'swangle');
// Use the preinstalled browser on the cloud machine; elsewhere Remotion downloads its own.
const local = '/opt/pw-browsers/chromium_headless_shell';
if (fs.existsSync(local)) Config.setBrowserExecutable(local);
