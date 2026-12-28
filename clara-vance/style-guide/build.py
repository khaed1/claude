"""Writes the published style guide (tokens, rules, live previews) into style-guide/project/.
blobs.json maps picture names to the ids they got when uploaded."""
import json, os, shutil, datetime
H = os.path.dirname(os.path.abspath(__file__)); P = H + '/project/'
B = json.load(open(H + '/blobs.json'))  # {"Clara/front.jpg": {"id":..., "size":..., "type":...}}
def w(p, s): os.makedirs(os.path.dirname(P + p), exist_ok=True); open(P + p, 'w').write(s if isinstance(s, str) else json.dumps(s, indent=1, ensure_ascii=False))
u = lambda n: '/_blob/' + B[n]['id']
T = lambda rows: {'tokens': [dict(zip(('name', 'value', 'usage'), r)) for r in rows]}

w('tokens.json', {'name': 'Clara Vance', 'version': 1,
 'color': {'themes': [{'id': 'workshop', 'name': 'Workshop'}], **T([
  ('workshop', '#1a120c', 'The dark room behind the bench. Ground for all video text.'),
  ('text-cream', '#fbf1dc', 'Captions and big numbers on workshop. Never pure white.'),
  ('text-amber', '#ffc65a', 'The one or two key words in a caption, on workshop.'),
  ('pencil-red', '#d8452e', 'Red pencil: underline, circle, arrows, and words that mean failure. Large text only (4.2:1 on workshop).'),
  ('stamp-red', '#b02a1a', 'Ink of stamps, map route and map distance. On paper colours only.'),
  ('tag-red', '#a83222', 'Number disc on paper tags, with cream numeral.'),
  ('paper-light', '#f3e8cd', 'Paper tag, lit edge. Fades to paper-shade.'),
  ('paper-shade', '#e6d6b2', 'Paper tag, shaded edge.'),
  ('paper-stamp', '#efe3c6', 'Slip under a stamp.'),
  ('paper-map', '#e2cfa3', 'Parchment for maps and plans.'),
  ('ink-brown', '#2a1a10', 'Text on paper tags.'),
  ('ink-map', '#3d2817', 'Drawn lines and names on maps.'),
  ('clara-coat', '#5f6a3c', 'Clara: coat and sleeves. The lamp makes it look greener on film.'),
  ('clara-coat-dark', '#475030', 'Clara: cuffs and coat hem.'),
  ('clara-scarf', '#27415c', 'Clara: scarf and its tail. The only strong blue in the frame.'),
  ('clara-apron', '#a9713f', 'Clara: leather apron and tie.'),
  ('clara-pocket', '#8d5a30', 'Clara: apron pocket.'),
  ('clara-skin', '#e2bb8a', 'Clara: face, hands and legs, pale turned wood with visible grain.'),
  ('clara-hair', '#5b321b', 'Clara: hair and bun, dark polished oak. Average of the wood texture.'),
  ('clara-streak', '#b9afa2', 'Clara: the grey streak, on her left.'),
  ('clara-boots', '#3c2417', 'Clara: boots.'),
  ('clara-brass', '#d1a045', 'Clara: glasses, pointer, folding rule in the pocket.'),
  ('clara-pencil', '#c8942f', 'Clara: the pencil through her bun.'),
  ('wood-pine', '#d3a873', 'The model building: new timber.'),
  ('wood-oak', '#8a5d3a', 'Shelves and tool handles.'),
  ('wood-bench', '#6b4630', 'The workbench under everything.'),
  ('stone', '#c9bea6', 'Foundations. Anything that is solid.'),
  ('sand', '#cfae78', 'Arena floor.'),
  ('brass', '#e8b04c', 'Weights, coins and nails. Brass always means load or money.'),
  ('peg-red', '#b5483a', 'Peg people and the MEN block.'),
  ('peg-blue', '#5f7f86', 'Peg people, the WOMEN block, rivers on maps.'),
  ('peg-green', '#7d8a55', 'Peg people and the OLD block.'),
  ('peg-ochre', '#d9a441', 'Peg people only. Too pale for cream text.'),
  ('block-ochre', '#b5762a', 'The YOUNG block: darker ochre so cream text reads.'),
  ('peg-cream', '#e9dcc0', 'Peg people.'),
  ('light-lamp', '#ffd9ae', 'Main light: a warm lamp, high on the left.'),
  ('light-sky', '#b4c8e0', 'Weak cool fill from above.')])},
 'type': {'fonts': [{'family': 'Libre Franklin', 'file': 'fonts/LibreFranklin-ExtraBold.woff2', 'weight': '800'}, {'family': 'Alfa Slab One', 'file': 'fonts/AlfaSlabOne-Regular.woff2', 'weight': '400'},
   {'family': 'IM Fell English', 'file': 'fonts/IMFellEnglish-Regular.woff2', 'weight': '400'}, {'family': 'IM Fell English', 'file': 'fonts/IMFellEnglish-Italic.woff2', 'weight': '400', 'style': 'italic'}],
  'families': {'speech': '"Libre Franklin", Arial, sans-serif', 'impact': '"Alfa Slab One", Rockwell, serif', 'paper': '"IM Fell English", Georgia, serif'},
  'groups': [
   {'name': 'Speech: what Clara says', 'family': 'speech', 'styles': [{'name': 'caption', 'fontSize': '84px', 'lineHeight': 1.16, 'fontWeight': 800, 'letterSpacing': '-0.02em', 'sample': 'builds a wooden arena', 'usage': 'Spoken words on screen, at most two lines.'}, {'name': 'number-label', 'fontSize': '72px', 'lineHeight': 1.16, 'fontWeight': 800, 'letterSpacing': '-0.02em', 'sample': 'killed or injured', 'usage': 'Small line above or under a big number.'}]},
   {'name': 'Impact: numbers, stamps, blocks', 'family': 'impact', 'styles': [{'name': 'number', 'fontSize': '210px', 'lineHeight': 1, 'fontWeight': 400, 'sample': '50,000', 'usage': 'Counted numbers. 172px when a red circle goes round it.'}, {'name': 'stamp', 'fontSize': '190px', 'lineHeight': 1, 'fontWeight': 400, 'sample': 'AD 27', 'usage': 'One or two short words in stamp-red.'}, {'name': 'block', 'fontSize': '82px', 'lineHeight': 1, 'fontWeight': 400, 'sample': 'WOMEN', 'usage': 'Painted blocks, capitals.'}]},
   {'name': 'Paper: tags, maps, sources', 'family': 'paper', 'styles': [{'name': 'tag', 'fontSize': '92px', 'lineHeight': 1, 'fontWeight': 400, 'sample': 'No solid ground', 'usage': 'Paper tag, four words at most.'}, {'name': 'map-name', 'fontSize': '104px', 'lineHeight': 1, 'fontWeight': 400, 'sample': 'Fidenae', 'usage': 'Places on maps.'}, {'name': 'map-river', 'fontSize': '62px', 'lineHeight': 1, 'fontWeight': 400, 'fontStyle': 'italic', 'sample': 'Tiber', 'usage': 'Water on maps.'}, {'name': 'source', 'fontSize': '46px', 'lineHeight': 1.2, 'fontWeight': 400, 'sample': 'Tacitus, Annals 4.63', 'usage': 'Source line and honesty notes.'}]}]},
 'spacing': T([('side-margin', '80px', 'Captions keep this clear on both sides of the 1080px frame.'), ('text-top', '270px', 'Top of captions. Numbers and stamps start at 290 to 330px.'), ('tag-top', '1420px', 'Top of paper tags. Everything below about 1600px stays empty for the Shorts buttons and title.'), ('source-top', '1430px', 'Top of source lines. Never shown together with a tag.')]),
 'radius': T([('radius-paper', '0px', 'Paper is cut square.'), ('radius-source', '8px', 'Dark strip behind a source.'), ('radius-block', '12px', 'Painted wooden blocks.'), ('radius-stamp', '18px', 'Inner border of a stamp.')])})

w('README.md', '''Clara Vance is a series of vertical history shorts, set in a world of small wooden models. Episodes cover all of ancient history: battles, falling empires, myths and gods, inventions, disasters and buildings. Clara, the colours, the type and the handmade model look stay the same. The format follows the category of the story.

## What stays and what changes

**Always the same, so the page looks like one brand:** Clara, the colours, the type, the handmade model look, the captions and the source lines.

**Each category has its own format:** buildings, battles, falling empires, myths and gods, inventions. A category keeps its main set, its light and its way of telling from one short to the next.

**Inside a category**, shorts may look alike. Add something new each time: a transition, a camera move, a prop or a different ending. The buildings format is episode 1.

**A new category** gets a new format: another main set, another big mechanical moment, another mood of light and music.

## Where Clara is

The workbench is the home of the buildings format, not a rule. Elsewhere Clara is inside the model world, at the same scale as everyone else: as tall as a soldier, with walls and towers several times her height. Give her a physical reason to be there: a small boat at sea, a seat on a wall or a rock, a stand on a hill above a battle. She does not float in the air without support.

When a story is a myth or a legend, Clara says so.

All sizes are pixels in the 1080 by 1920 video.

## The character

Clara is a turned and painted wooden figure who built the model and tells its story. She is a craftsperson of about fifty. Never call her a doctor, a researcher or a witness.

**Always the same:**
- Olive coat in `clara-coat`, cuffs and hem in `clara-coat-dark`
- Navy scarf in `clara-scarf`, tail hanging on her left
- Leather apron in `clara-apron`, one pocket, brass folding rule in it
- Round brass glasses
- Dark hair in a bun, a pencil through the bun, one grey streak on her left
- Brass pointer in her left hand (the right side of the picture when she faces us)
- Ball joints at the elbows, visible wood grain on skin and hair

**How she moves:**
- No lip movement, ever. She acts with head, arms, lean and blink.
- Three faces: neutral, grave, eyes shut. Use grave or eyes shut whenever people are dying on screen.
- She looks at the thing she is talking about, then at us. She turns to camera only for the point of the story.
- She stands beside the model and never covers the part that matters.

**Never:** a photo or generated video of her, a human skin look, new clothes, a different hair colour, a big smile, or a second character with a face. Everyone else is a faceless peg.

## Colour

- The frame is about two thirds dark wood and shadow (`workshop`, `wood-bench`), then warm pine and brass. Clara brings the only green and navy.
- Captions are `text-cream`. One or two key words turn `text-amber`. `pencil-red` is for failure and for marks drawn over the picture.
- `brass` always means load or money. `stone` always means solid.
- No pure white, pure black, neon, or blue and purple gradients.

## Type

Three voices, never mixed inside one element:
- **Libre Franklin 800** is what Clara says: `caption`, `number-label`.
- **Alfa Slab One** is what hits: `number`, `stamp`, `block`.
- **IM Fell English** is what is written on paper: `tag`, `map-name`, `source`.

Write short spoken English. No exclamation marks, no emoji. Captions follow the voice word for word.

## Layout

- Captions, numbers and stamps sit at the top, from `text-top`. Only one of them at a time.
- The model sits in the middle. Tags and sources sit at `tag-top` and `source-top`, one at a time.
- Keep the bottom 320px free of text. The Shorts interface covers it.

## Light and camera

- One warm lamp high on the left (`light-lamp`), a weak cool fill from above (`light-sky`), dark corners.
- The background is always the same workshop, out of focus, with a drawing for this episode on the wall.
- The camera behaves like a small camera on a table: slow orbits and slow push-ins. No sudden zooms.
- Materials are wood, plaster, brass, paper, sand and stone. No plastic and no digital glow.

## Motion

| What | How | Length at 30 fps |
| --- | --- | --- |
| Caption word | drops in turned 9 degrees as it is spoken, settles with a small spring | 14 frames |
| Number | counts up while it is spoken, then one small bump | as long as the words |
| Stamp | comes down from 2.6 times its size, sits crooked | 5 frames |
| Tag | swings in from above like a hung label | 16 frames |
| Red pencil | draws itself just after the word | 12 frames |

Every episode has one mechanical moment of its own, simulated with real physics. In episode 1 it is the collapse.

## Transitions

Only things that could happen in the model world. See the Transitions preview.
- **Camera pan**: the default between two places on the bench, 10 to 12 frames.
- **Paper**: a sheet drops in for a map and is pulled away after it.
- **Planks**: boards shut across the frame. For a new chapter, at most twice per short.

Never cut straight into a big moment with a flash or a zoom. Pan first, let the model stand for about half a second, then let it happen.

## Sound

- Narrator: Lily (ElevenLabs), calm and slightly dry, speed 1.06.
- Real workshop sounds: wood, brass, paper. Lyre and hand drum in D minor underneath.
- Music stops for the count of the dead.

## Episode shape

- 35 to 55 seconds, one story. The first two seconds hold the strongest event, question or object.
- Every number shows its source on screen. If ancient writers disagree, say so. If we imagined something, say so on screen.
- No blood or wounds. Victims are fallen pegs.
- Mark the upload as containing AI-generated voice.
''')

css = ''':root{--u:.5px}
html,body{margin:0;background:var(--workshop);color:var(--text-cream)}
.stage{padding:28px 24px;display:flex;flex-wrap:wrap;gap:28px;align-items:center;justify-content:center;text-align:center}
.cv-caption{font:800 calc(84*var(--u))/1.16 var(--font-speech);letter-spacing:-.02em;text-shadow:0 calc(3*var(--u)) calc(5*var(--u)) rgba(20,10,4,.8)}
.key{color:var(--text-amber)}.fail{color:var(--pencil-red)}
.mark{position:relative;display:inline-block}.mark svg{position:absolute;overflow:visible;fill:none;stroke:var(--pencil-red);stroke-width:4.5;stroke-linecap:round}
.cv-number{font:400 calc(210*var(--u))/1 var(--font-impact)}.cv-label{font:800 calc(72*var(--u))/1.2 var(--font-speech);letter-spacing:-.02em;margin-top:calc(30*var(--u))}
.cv-stamp{background:var(--paper-stamp);padding:calc(26*var(--u)) calc(54*var(--u)) calc(30*var(--u));rotate:-7deg;box-shadow:0 9px 25px rgba(0,0,0,.6)}
.cv-stamp b{display:block;font:400 calc(190*var(--u))/1 var(--font-impact);color:var(--stamp-red);border:calc(12*var(--u)) solid;border-radius:calc(18*var(--u));padding:calc(18*var(--u)) calc(44*var(--u)) calc(26*var(--u));filter:url(#ink)}
.cv-tag{display:flex;align-items:center;gap:calc(30*var(--u));background:linear-gradient(100deg,var(--paper-light),var(--paper-shade));color:var(--ink-brown);padding:calc(24*var(--u)) calc(52*var(--u)) calc(24*var(--u)) calc(30*var(--u));rotate:-1.5deg;box-shadow:0 8px 20px rgba(0,0,0,.6);font:400 calc(92*var(--u))/1 var(--font-paper)}
.cv-tag i{flex:none;width:calc(104*var(--u));height:calc(104*var(--u));border-radius:50%;background:var(--tag-red);color:var(--text-cream);display:grid;place-items:center;font:800 calc(66*var(--u))/1 var(--font-speech)}
.cv-source{background:rgba(24,13,6,.72);border-radius:8px;padding:5px 14px 7px;font:400 calc(46*var(--u))/1.2 var(--font-paper);outline:1px solid rgba(251,241,220,.12)}
.cv-blocks{display:grid;grid-template-columns:1fr 1fr;gap:13px;width:460px}
.cv-blocks b{color:var(--text-cream);font:400 calc(82*var(--u))/1 var(--font-impact);padding:13px 0 16px;border-radius:6px;box-shadow:inset 0 3px 0 rgba(255,255,255,.22),inset 0 -5px 0 rgba(0,0,0,.24)}
.shots{display:grid;gap:10px;padding:10px}.shots figure{margin:0}.shots img,.shots video{display:block;width:100%}.shots figcaption{font:400 19px/1.3 var(--font-paper);padding:8px 2px 4px;text-align:center}
'''
w('components/bundle.css', css)
def comp(name, group, height, body, readme, script=''):
    w(f'components/{name}/preview.html', f'<!-- @dsCard group="{group}" height={height} -->\n<!doctype html><html lang="en"><meta charset="utf-8"><body>\n{body}\n{script}</body></html>\n'); w(f'components/{name}/README.md', readme)
def grid(cols, items): return f'<div class="shots" style="grid-template-columns:repeat({cols},minmax(0,1fr))">' + ''.join(f'<figure><img src="{u("Clara/" + n + ".jpg")}" alt="Clara, {c}"><figcaption>{c}</figcaption></figure>' for n, c in items) + '</div>'
comp('ClaraTurnaround', 'Clara', 345, grid(4, [('front', 'Front'), ('three-quarter', 'Three-quarter'), ('side', 'Side'), ('back', 'Back')]), 'Clara from every side. Match these before anything else.\n\nThe pointer, the grey streak and the scarf tail are all on her left, which is the right side of the picture when she faces us. In the code she is `src/clara.ts`; change her there and every episode changes, so change her only on purpose.')
comp('ClaraFaces', 'Clara', 345, grid(4, [('face-neutral', 'Neutral'), ('face-grave', 'Grave'), ('face-eyes-shut', 'Eyes shut'), ('face-three-quarter', 'Neutral, turned')]), 'Her three faces. There is no fourth.\n\n- Neutral: building and explaining.\n- Grave: from the moment something goes wrong.\n- Eyes shut: the count of the dead, and every normal blink.\n\nThe mouth never moves with the words.')
comp('ClaraPoses', 'Clara', 345, grid(4, [('point', 'Point: this part'), ('present', 'Conduct: it builds itself'), ('flinch', 'Flinch: it falls'), ('sad', 'Mourn: who paid')]), 'Four poses cover an episode.\n\nHold a pose for at least a second. Move between poses with head first, then arm, then body. In the code: `point`, `conduct`, `flinch`, `sad`.')
curve = '<svg viewBox="0 0 100 10" preserveAspectRatio="none" style="left:0;bottom:-7px;width:100%;height:9px"><path vector-effect="non-scaling-stroke" d="M1 5C25 1 60 8 99 3"/></svg>'
ring = '<svg viewBox="0 0 100 40" preserveAspectRatio="none" style="left:-13px;top:-6px;width:calc(100% + 26px);height:calc(100% + 12px)"><path vector-effect="non-scaling-stroke" d="M12 8C30-2 78-1 93 11C106 26 82 40 48 39C14 39-4 28 4 15C10 5 32 1 58 2"/></svg>'
comp('Caption', 'Words on screen', 260, f'<div class="stage" style="gap:28px 70px"><div class="cv-caption">builds a <span class="mark key">wooden{curve}</span> arena</div><div class="cv-caption">He\'s in it for the <span class="mark key" style="margin-left:14px">money.{ring}</span></div><div class="cv-caption">the frame was <span class="fail">badly fastened.</span></div></div>', 'The spoken words, landing one by one as they are said.\n\n- Break lines by meaning, three to six words at a time, two lines at most.\n- Colour one or two words. Underline or circle one, never both.\n- Hide the caption while a number, stamp or block shows the same words.\n\nCode: `Captions` in `src/Type.tsx`.')
comp('Number', 'Words on screen', 260, '<div class="stage" style="gap:28px 80px"><div><div class="cv-number">50,000</div><div class="cv-label">killed or injured</div></div><div><div class="cv-label key" style="margin:0 0 4px">almost</div><div class="cv-number">2,000</div><div class="cv-label" style="margin-top:6px">years old</div></div></div>', 'A number that counts up while it is spoken.\n\n- Use it for the two or three numbers that carry the story.\n- Always say what is counted, and show the source with it.\n- If the source says "more than" or "about", the screen says so too.\n\nCode: `Count` in `src/Type.tsx`.')
ink = '<svg width="0" height="0" style="position:absolute"><filter id="ink"><feTurbulence type="fractalNoise" baseFrequency="0.07 0.1" numOctaves="3" seed="4" result="n"/><feColorMatrix in="n" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -7 5" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter></svg>'
comp('Stamp', 'Words on screen', 260, ink + '<div class="stage" style="gap:28px 90px;padding-block:44px;--u:.42px"><div class="cv-stamp"><b>AD 27</b></div><div class="cv-stamp"><b>SOLID</b></div></div>', 'A verdict or a date, stamped on a slip of paper.\n\nOne or two short words, tilted 7 to 9 degrees, with a thud on the exact frame it lands. At most two stamps per short.\n\nCode: `Stamp` in `src/Type.tsx`.')
comp('Tag', 'Words on screen', 135, '<div class="stage" style="gap:28px 60px"><div class="cv-tag"><i>1</i>No solid ground</div><div class="cv-tag"><i>2</i>Weak joints</div></div>', 'A numbered paper label for a cause or a step.\n\nFour words at most. It stays up for as long as the point is being explained and leaves before the next one.\n\nCode: `Tag` in `src/Type.tsx`.')
comp('Source', 'Words on screen', 100, '<div class="stage"><div class="cv-source">Suetonius, Tiberius 40</div><div class="cv-source">Tacitus, Annals 4.63</div><div class="cv-source">Order of collapse imagined</div></div>', 'Where a number comes from, or a note that we imagined something.\n\nAuthor, work, chapter. It appears with the claim, not at the end of the video.\n\nCode: `Source` in `src/Type.tsx`.')
comp('Blocks', 'Words on screen', 212, '<div class="stage"><div class="cv-blocks"><b style="background:var(--peg-red)">MEN</b><b style="background:var(--peg-blue)">WOMEN</b><b style="background:var(--peg-green)">OLD</b><b style="background:var(--block-ochre)">YOUNG</b></div></div>', 'Painted wooden blocks for a spoken list, in the colours of the peg people.\n\nTwo to four items, one word each. They hop lightly with the crowd. Use only at this size or larger: cream on these paints is meant for big letters.\n\nCode: `Blocks` in `src/Type.tsx`.')
comp('Bench', 'The world', 465, '<div class="shots" style="grid-template-columns:repeat(4,minmax(0,1fr))">' + ''.join(f'<figure><img src="{u("Frames/" + n + ".jpg")}" alt="{c}"><figcaption>{c}</figcaption></figure>' for n, c in [('model', 'The model, beside Clara'), ('crowd', 'People are pegs'), ('section', 'Cut open to explain'), ('map', 'Maps are paper')]) + '</div>', 'Four kinds of shot make an episode: the whole model, inside the model, a cut-away slice, and paper.\n\nThe bench, lamp, shelves and sawdust never change. Only the model and the plan on the wall do.\n\nCode: `src/scene.ts`, `src/rig.ts`, `src/MapCard.tsx`.')
comp('Transitions', 'The world', 490, '<div class="shots" style="grid-template-columns:repeat(4,minmax(0,1fr))">' + ''.join(f'<figure><video src="{u("Transitions/" + n + ".mp4")}" muted loop playsinline controls preload="auto" aria-label="{c}"></video><figcaption>{c}</figcaption></figure>' for n, c in [('pan', 'Camera pan, then the collapse'), ('paper-in', 'Paper drops in'), ('paper-out', 'Paper pulled away'), ('planks', 'Planks shut')]) + '</div>', 'The transitions, all made of things on the bench.\n\n- Camera pan: the default.\n- Paper: only around a map or plan.\n- Planks: a new chapter, at most twice per short.\n\nBefore a big event, pan in, let the model stand for half a second, then let it go.\n\nCode: `src/transitions.tsx`.',
 '<script>const m=matchMedia("(prefers-reduced-motion: reduce)"),go=()=>document.querySelectorAll("video").forEach(v=>m.matches?v.pause():v.play().catch(()=>{}));go();m.addEventListener("change",go)</script>\n')
w('components/Cover/preview.html', '''<!-- @dsCard height=300 -->
<!doctype html><html lang="en"><meta charset="utf-8"><style>
body{margin:0;background:var(--workshop);width:960px;height:300px;position:relative;overflow:hidden}
svg{position:absolute;left:480px;top:0}h1{position:absolute;left:32px;bottom:62px;margin:0;font:400 96px/.95 var(--font-impact);color:var(--text-cream)}p{position:absolute;left:34px;bottom:28px;margin:0;font:400 19px/1.2 var(--font-paper);color:var(--paper-shade)}
.a{fill:var(--clara-coat)}.b{fill:var(--clara-apron)}.c{fill:var(--clara-scarf)}.d{fill:var(--pencil-red)}.e{fill:var(--wood-pine)}.k{fill:var(--workshop)}
</style><body><h1>Clara<br>Vance</h1><p>Ancient history, built on one table.</p>
<!-- blocks: clara-coat, clara-apron, clara-scarf, pencil-red, wood-pine at full value, coat largest
     arrangement: two storeys of an arena wall, stacked like boards, the last bay dropping out of line
     pattern: arches cut from the blocks in workshop, from the arena of episode 1
     scales: square corners (radius-paper), arch pitch 80 (side-margin) -->
<svg width="480" height="300" viewBox="0 0 480 300"><rect class="e" y="0" width="480" height="28"/><rect class="a" y="28" width="320" height="136"/><rect class="b" x="320" y="28" width="160" height="136"/><rect class="c" y="164" width="160" height="136"/><rect class="b" x="160" y="164" width="80" height="136"/><rect class="a" x="240" y="164" width="160" height="136"/><g transform="rotate(9 400 300)"><rect class="d" x="408" y="172" width="80" height="150"/><path class="k" d="M428 322v-74a20 20 0 0 1 40 0v74z"/></g>
<g class="k">''' + ''.join(f'<path d="M{x*80+20} {y}v-68a20 20 0 0 1 40 0v68z"/>' for y in (164, 300) for x in range(6 if y == 164 else 5)) + '''</g></svg></body></html>
''')
os.makedirs(P + 'fonts', exist_ok=True); F = H + '/../node_modules/@fontsource/'
for a, b in [('libre-franklin/files/libre-franklin-latin-800-normal', 'LibreFranklin-ExtraBold'), ('alfa-slab-one/files/alfa-slab-one-latin-400-normal', 'AlfaSlabOne-Regular'), ('im-fell-english/files/im-fell-english-latin-400-normal', 'IMFellEnglish-Regular'), ('im-fell-english/files/im-fell-english-latin-400-italic', 'IMFellEnglish-Italic')]: shutil.copy(F + a + '.woff2', P + 'fonts/' + b + '.woff2')
now = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ'); groups = {}
for k, v in B.items():
    g, n = k.split('/'); G = groups.setdefault(g, {'name': g, 'tile': 'l', 'order': [], 'files': {}}); G['order'].append(n); G['files'][n] = {'name': n, 'blob': v['id'], 'size': v['size'], 'type': v['type']}
w('design-system.json', {'v': 3, 'layout': 'files', 'createdOnFiles': {'v': 1, 'at': now}, 'title': 'Clara Vance style guide', 'namespace': 'ClaraVance', 'libraries': [], 'sections': {}, 'groups': list(groups), 'assetGroups': groups, 'blobs': {}, 'docs': {'readme': 'project/README.md', 'sections': []}, 'lastChange': {'by': 'Claude', 'at': now, 'via': 'Claude Code', 'note': 'Colours, type, character sheet, motion and transitions from episode 1'}})
