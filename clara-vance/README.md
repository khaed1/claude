# Clara Vance

Vertical history shorts filmed on a miniature workbench. Three.js draws the 3D world, Remotion adds the
moving words, map, transitions and sound. No generated images or video. The voice is ElevenLabs.

## Make short 1

```bash
npm install
```
```bash
npm run bake
```
```bash
npm run voice
```
```bash
npm run sfx
```
```bash
npm run plates
```
```bash
npm run render
```

`npm run plates` is the slow step (about an hour on four cores without a graphics card). It only needs to
run again when a 3D shot changes. Words, timing of the text, and transitions only need `npm run render`.
The scripts need Python with numpy, and ffmpeg. `npm run voice` needs `ELEVENLABS_API_KEY`, and only
records lines whose text changed. After changing the voice, run `sfx`, `plates` and `render` again.

| File | What it holds |
| --- | --- |
| `voice/short1.json` | Narration text, voice and settings |
| `src/shots.ts` | Every 3D shot: camera, Clara's acting, what happens when |
| `src/Short1.tsx` | The edit: captions, numbers, stamps, transitions |
| `src/Type.tsx`, `src/transitions.tsx`, `src/MapCard.tsx`, `src/Arrows.tsx` | Moving text and graphics |
| `src/scene.ts`, `src/rig.ts`, `src/clara.ts` | The arena and workshop, the explainer bench, the character |
| `src/renderer.ts` | Averages many passes per frame: soft shadows, lens blur, motion blur |
| `scripts/bake.mjs` | Simulates the collapse once and saves it |
| `scripts/sfx.py` | Sound effects and music, generated from the same timings |
| `scripts/peek.sh`, `scripts/frames.sh` | Quick stills of 3D shots or of the finished edit |
| `style-guide/`, `scripts/sheet.sh` | The published style guide and Clara's character sheet |
| `STYLE.md`, `episodes/` | Approved style, scripts and sources |

The narrator (Lily) is recorded on a paid ElevenLabs plan.
