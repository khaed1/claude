# Clara Vance: style pilot (Fidenae, AD 27)

A 14.5 s vertical test of the "scale model" look: a wooden arena builds itself, opens up to show why it
was unsafe, then collapses. Clara is a turned wooden figure who presents it. Three.js + Remotion, no
generated images or video.

```bash
npm install
```
```bash
npm run bake
```
```bash
npm run sfx
```
```bash
npm run render
```

`npm run sfx` needs Python with numpy, and the render script needs ffmpeg. The render uses four
processes because one browser draws on a single core without a graphics card. With a card,
`REMOTION_GL=gpu npx remotion render Fidenae out/fidenae.mp4` should be much faster (not tested yet).

| File | What it holds |
| --- | --- |
| `src/layout.mjs` | Timeline and every timber in the arena (shared by physics and picture) |
| `scripts/bake.mjs` | Runs the collapse once in Rapier and saves it |
| `src/scene.ts` | Workshop, lights, camera moves, labels, dust |
| `src/clara.ts` | The character: body, face, acting |
| `src/renderer.ts` | Averages many passes per frame: soft shadows, lens blur, motion blur |
| `src/Fidenae.tsx` | Captions and sources |
| `scripts/sfx.py` | Sound made from the same landing and impact data |
| `scripts/sheet.sh` | Quick low-quality contact sheet |
| `STYLE.md` | Approved style rules |
| `episodes/` | Scripts with shot lists and sources |

Facts: Tacitus, *Annals* 4.62–63 (not on solid ground, frame not securely fastened);
Suetonius, *Tiberius* 40 (more than 20,000 dead). The size, shape and collapse order of the model are
an interpretation, because no ancient source describes them in detail.
