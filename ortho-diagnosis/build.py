"""Build the orthodontic diagnosis study guide as HTML (then printed to PDF)."""
from pathlib import Path
import diagrams as D

ceph_svg, _ = D.ceph_schematic()

CSS = """
@page { size: A4; margin: 16mm 15mm 16mm 15mm; }
body { font-family: "Helvetica Neue", Helvetica, Arial, sans-serif; color:#1f2d3d; font-size:10.2pt; line-height:1.42; }
h1 { font-size:24pt; margin:0 0 6px; color:#16324f; }
h2 { font-size:15pt; color:#fff; background:#16324f; padding:6px 10px; margin:22px 0 10px; border-radius:3px; break-after:avoid; }
h3 { font-size:11.6pt; color:#16324f; border-bottom:1.5px solid #c9d6e3; padding-bottom:2px; margin:14px 0 6px; break-after:avoid; }
h4 { font-size:10.4pt; margin:10px 0 4px; color:#2468a8; break-after:avoid; }
p { margin:4px 0 6px; }
ul, ol { margin:3px 0 7px; padding-left:20px; }
li { margin:1.5px 0; }
table { border-collapse:collapse; width:100%; margin:6px 0 10px; font-size:9.3pt; break-inside:auto; }
tr { break-inside:avoid; }
th { background:#e8eef5; text-align:left; padding:4px 6px; border:1px solid #c9d6e3; }
td { padding:4px 6px; border:1px solid #d7e0ea; vertical-align:top; }
.box { border-left:4px solid #2468a8; background:#f2f6fa; padding:7px 10px; margin:8px 0; break-inside:avoid; }
.tip { border-left:4px solid #d68910; background:#fdf5e6; padding:7px 10px; margin:8px 0; break-inside:avoid; }
.warn { border-left:4px solid #c0392b; background:#fbeeee; padding:7px 10px; margin:8px 0; break-inside:avoid; }
.fig { text-align:center; margin:8px 0 12px; break-inside:avoid; }
.fig svg { max-width:100%; }
.cap { font-size:9pt; color:#55606e; margin-top:2px; }
.cover { height:250mm; display:flex; flex-direction:column; justify-content:center; }
.cover .sub { font-size:13pt; color:#2468a8; margin-bottom:24px; }
.toc li { margin:3px 0; }
dl { margin:4px 0; }
dt { font-weight:700; color:#16324f; margin-top:5px; break-after:avoid; }
dd { margin:0 0 3px 14px; }
.cols { column-count:2; column-gap:18px; }
.cols dt, .cols dd { break-inside:avoid; }
.pb { break-before:page; }
.small { font-size:9pt; color:#55606e; }
"""

H = []
add = H.append

# ---------------------------------------------------------------- cover
add("""
<div class="cover">
<h1>Orthodontic Diagnosis</h1>
<div class="sub">A structured study guide with terminology, definitions, norms and indices — written with the
UK membership (MOrth) and specialty fellowship (ISFE / FOrth-level) examinations in mind</div>
<ol class="toc">
<li>The diagnostic process &amp; problem list</li>
<li>History taking</li>
<li>Extra-oral examination: skeletal &amp; soft tissues</li>
<li>Intra-oral examination &amp; occlusal classification (with diagrams)</li>
<li>Functional assessment, TMJ, habits</li>
<li>Records &amp; radiographs</li>
<li>Cephalometric analysis: landmarks, planes, Eastman norms (with diagrams)</li>
<li>Space analysis &amp; tooth-size discrepancy</li>
<li>Indices: IOTN, PAR, ICON, Little's index</li>
<li>Growth &amp; dental development</li>
<li>Diagnostic features of the main malocclusions</li>
<li>Anomalies of tooth number, form and position</li>
<li>Craniofacial conditions relevant to diagnosis</li>
<li>Writing the diagnostic summary (exam format)</li>
<li>A–Z glossary of terms</li>
<li>Exam-focused high-yield points</li>
</ol>
<div class="warn" style="margin-top:22px"><b>Note.</b> Numbers given are the commonly taught UK values (Eastman norms,
BSI incisor classification, IOTN, PAR, ICON). Different sources quote slightly different figures; check
against current editions of standard texts (e.g. Mitchell, <i>An Introduction to Orthodontics</i>;
Cobourne &amp; DiBiase, <i>Handbook of Orthodontics</i>), current British Orthodontic Society (BOS) guidance and the
current Royal College examination regulations, which change over time. Diagrams are schematic.</div>
</div>
""")

# ---------------------------------------------------------------- 1
add("""
<h2 class="pb">1. The diagnostic process</h2>
<p><b>Diagnosis</b> in orthodontics is the systematic identification of all deviations from the ideal
(skeletal, dental, soft tissue, functional, aesthetic), together with the patient's concerns, so that a
<b>problem list</b> can be prioritised and turned into <b>aims of treatment</b> and a <b>treatment plan</b>.</p>
<div class="box"><b>Sequence</b><br>
Patient's complaint → History (medical, dental, social, family, growth) → Examination (extra-oral, intra-oral,
functional) → Records (study models / intra-oral scans, photographs, radiographs) → Analysis (cephalometric,
space, indices) → <b>Diagnostic summary</b> → <b>Problem list</b> → Aims → Treatment options → Consent → Plan</div>

<h3>Problem list — a standard structure</h3>
<table>
<tr><th style="width:24%">Domain</th><th>What to record</th></tr>
<tr><td>Patient concerns</td><td>Chief complaint in the patient's own words; expectations; motivation</td></tr>
<tr><td>Pathology / other</td><td>Caries, periodontal status, enamel defects, trauma, root resorption,
 retained/ankylosed teeth, medical issues affecting treatment</td></tr>
<tr><td>Soft tissues</td><td>Lip competence, lower lip line, incisor show, smile, nasolabial angle,
 profile, tongue behaviour</td></tr>
<tr><td>Skeletal</td><td>Antero-posterior (AP), vertical, transverse; asymmetry</td></tr>
<tr><td>Dental — intra-arch</td><td>Crowding/spacing, rotations, arch form, curve of Spee, tooth inclination,
 missing/extra teeth</td></tr>
<tr><td>Dental — inter-arch</td><td>Incisor relationship, overjet, overbite, centrelines, buccal segment
 relationships, crossbites and displacements</td></tr>
<tr><td>Functional</td><td>Displacements on closure, TMJ, habits, speech, mastication</td></tr>
</table>
<p class="small">Many trainers describe this as the problem-oriented approach: problems are listed in each of the
three planes of space (AP, vertical, transverse) for the skeletal, dental and soft-tissue components.</p>

<h2>2. History</h2>
<h3>Presenting complaint</h3>
<p>Aesthetic, functional or referral-driven. Note who wants treatment (patient or parent), duration and
any previous orthodontic treatment.</p>
<h3>Medical history — orthodontically relevant</h3>
<ul>
<li><b>Allergies:</b> nickel (elastomeric/nickel-free alternatives), latex (gloves, elastics).</li>
<li><b>Cardiac:</b> conditions with infective endocarditis risk — follow current guidance (in the UK, NICE / cardiologist advice).</li>
<li><b>Bleeding disorders, epilepsy, diabetes, asthma</b> (steroid inhalers), immunosuppression.</li>
<li><b>Drugs affecting tooth movement:</b> bisphosphonates, NSAIDs long term, corticosteroids.</li>
<li><b>Syndromes / cleft</b>, learning difficulties, ADHD (compliance), and conditions affecting oral hygiene.</li>
</ul>
<h3>Dental history</h3>
<p>Attendance, oral hygiene, caries experience, <b>trauma</b> (affects root resorption risk and prognosis),
extractions, previous orthodontics, habits (digit sucking, nail biting).</p>
<h3>Social &amp; family history</h3>
<p>Motivation, ability to attend, sport/music (wind instruments), <b>family history</b> of Class III,
hypodontia, ectopic canines.</p>
<h3>Growth status</h3>
<p>Age, sex, menarche (girls), voice change (boys), height changes in siblings/parents; growth remaining matters
for functional appliance timing, Class III prognosis and surgical planning.</p>
""")

# ---------------------------------------------------------------- 3
add("""
<h2 class="pb">3. Extra-oral examination</h2>
<p>Examine with the patient sitting upright, <b>Frankfort plane horizontal</b> (or in natural head position),
teeth in occlusion and lips relaxed.</p>

<h3>3.1 Antero-posterior (AP) skeletal relationship</h3>
<p>The relationship of the maxilla to the mandible, assessed clinically by palpating A point and B point
(or by visual assessment of the profile).</p>
<table>
<tr><th>Skeletal class</th><th>Definition</th><th>Typical ceph values (Eastman)</th></tr>
<tr><td><b>Class I</b></td><td>Mandible 2–3 mm posterior to the maxilla</td><td>ANB 2–4°</td></tr>
<tr><td><b>Class II</b></td><td>Mandible retruded relative to the maxilla</td><td>ANB &gt; 4°</td></tr>
<tr><td><b>Class III</b></td><td>Mandible protruded relative to the maxilla</td><td>ANB &lt; 2°</td></tr>
</table>
<p>Qualify as <i>mild / moderate / severe</i>. Also judge which jaw is at fault (maxillary retrusion vs.
mandibular prognathism) using SNA/SNB and soft-tissue landmarks.</p>

<h3>3.2 Vertical relationship</h3>
<ul>
<li><b>Facial thirds:</b> upper (trichion–glabella), middle (glabella–subnasale), lower (subnasale–soft tissue menton)
 are roughly equal.</li>
<li><b>Lower third:</b> upper lip occupies about one third (subnasale–stomion), lower lip and chin about two thirds.</li>
<li><b>Lower anterior face height (LAFH):</b> as a percentage of total anterior face height, normally about 55%
 (Eastman: 55 ± 2%). Increased = long face; reduced = short face.</li>
<li><b>Frankfort–mandibular planes angle (FMPA):</b> clinically, the angle between Frankfort plane and the
 lower border of the mandible; normal about 25 ± 5°. Clinically: the lines should converge at about the occiput.
 Increased FMPA → the lines meet in front of the occiput; reduced → behind it.</li>
</ul>

<h3>3.3 Transverse relationship &amp; symmetry</h3>
<p>View from the front and from above/behind (“bird's-eye” and “worm's-eye” views). Record: facial midline,
<b>chin point</b> deviation, <b>maxillary and mandibular dental centrelines</b> relative to the facial midline,
occlusal plane cant (tongue spatula test), and whether any asymmetry is skeletal, dental or functional
(mandibular displacement).</p>
<p class="small">Mild facial asymmetry is normal. Note that a chin point deviation <i>with</i> a displacement on
closure may be functional and correct when the displacement is removed.</p>

<h3>3.4 Soft tissues</h3>
<table>
<tr><th style="width:26%">Feature</th><th>Definition / normal</th></tr>
<tr><td><b>Lip competence</b></td><td>Competent lips meet at rest without muscular effort. Incompetent: require
 muscular activity (mentalis strain) to meet. Potentially competent: incompetent only because of proclined incisors.</td></tr>
<tr><td><b>Interlabial gap</b></td><td>Distance between lips at rest; up to about 3–4 mm is commonly accepted.</td></tr>
<tr><td><b>Upper incisor show at rest</b></td><td>About 2–4 mm (more in females and younger patients; decreases with age).</td></tr>
<tr><td><b>Smile</b></td><td>Full crown display with up to about 2 mm of gingiva is generally considered attractive.
 Excess = “gummy smile”. Assess the <b>smile arc</b> (incisal edges parallel to the lower lip curve = consonant) and
 <b>buccal corridors</b>.</td></tr>
<tr><td><b>Lower lip line</b></td><td>Normally covers the incisal third of the upper incisors. A high lower lip line
 (covering more than one third) is associated with Class II division 2. Lower lip behind the upper incisors =
 <b>lip trap</b> (Class II division 1).</td></tr>
<tr><td><b>Nasolabial angle</b></td><td>Angle between columella and upper lip; usually quoted as 90–110°. Obtuse angle → caution
 with upper incisor retraction/extractions.</td></tr>
<tr><td><b>Ricketts' E-line</b></td><td>Nose tip to soft-tissue pogonion. Lower lip about 2 mm (± 2) behind it in adults;
 upper lip slightly further behind.</td></tr>
<tr><td><b>Profile</b></td><td>Straight, convex (Class II) or concave (Class III); judged from soft-tissue glabella,
 subnasale and soft-tissue pogonion.</td></tr>
<tr><td><b>Labiomental fold</b></td><td>Deep in reduced LAFH / Class II div 2; shallow / effaced in increased LAFH.</td></tr>
<tr><td><b>Tongue</b></td><td>Size, position, adaptive anterior tongue thrust (common, adapts to the anterior open bite or
 incompetent lips) vs. <b>endogenous tongue thrust</b> (rare; with lisp, associated with relapse).</td></tr>
</table>
""")

# ---------------------------------------------------------------- 4
add(f"""
<h2 class="pb">4. Intra-oral examination &amp; classification</h2>
<h3>4.1 General</h3>
<p>Oral hygiene, gingival and periodontal status (BPE in adults/older adolescents), caries, restorations, enamel
defects (e.g. molar–incisor hypomineralisation, MIH), tooth wear, signs of trauma, teeth present (charting —
<b>count the teeth</b>), and the presence of primary teeth.</p>

<h3>4.2 Each arch (intra-arch)</h3>
<ul>
<li><b>Crowding / spacing:</b> mild ≤ 4 mm, moderate 4–8 mm, severe &gt; 8 mm (per arch).</li>
<li><b>Inclination</b> of incisors (labiolingual) and canines; <b>angulation</b> (mesiodistal tip) of canines.</li>
<li><b>Rotations</b>, displacements, arch form (symmetry, tapered/square/ovoid), <b>curve of Spee</b> depth.</li>
<li>Palpate the buccal sulcus for <b>maxillary canines</b> from about 10 years of age.</li>
</ul>

<h3>4.3 Incisor relationship — British Standards Institute classification (BS 4492)</h3>
<div class="fig">{D.incisor_classification()}
<div class="cap">Figure 1. BSI incisor classification (schematic, profile view, labial to the right).</div></div>
<table>
<tr><th style="width:20%">Class</th><th>Definition</th></tr>
<tr><td><b>Class I</b></td><td>The lower incisor edges occlude with or lie immediately below the cingulum plateau
 (middle part of the palatal surface) of the upper central incisors.</td></tr>
<tr><td><b>Class II</b></td><td>The lower incisor edges lie <b>posterior</b> to the cingulum plateau of the upper incisors.<br>
<b>Division 1:</b> the upper central incisors are proclined or of average inclination, and there is an increase in overjet.<br>
<b>Division 2:</b> the upper central incisors are retroclined; the overjet is usually minimal but may be increased.</td></tr>
<tr><td><b>Class III</b></td><td>The lower incisor edges lie <b>anterior</b> to the cingulum plateau of the upper incisors;
 the overjet is reduced or reversed.</td></tr>
</table>
<p class="small">“Class II intermediate” has been described for cases with upright upper incisors and an overjet of
about 5–7 mm that fit neither division well (not part of BS 4492).</p>

<h3>4.4 Overjet and overbite</h3>
<div class="fig">{D.ojob()}<div class="cap">Figure 2. Measuring overjet and overbite (schematic).</div></div>
<dl>
<dt>Overjet (OJ)</dt><dd>The horizontal distance between the upper and lower incisors, measured from the labial
 surface of the most prominent upper incisor parallel to the occlusal plane. Normal 2–4 mm. Reverse overjet = lower
 incisors ahead of upper.</dd>
<dt>Overbite (OB)</dt><dd>Vertical overlap of the incisors; normally the upper incisors cover the lower incisor
 crowns by about one third (2–4 mm). Record as <b>increased / reduced</b>, <b>complete / incomplete</b>
 (whether the lower incisors contact the upper incisors or the palatal mucosa) and <b>traumatic</b>
 (causing gingival damage palatal to the uppers or labial to the lowers).</dd>
<dt>Anterior open bite (AOB)</dt><dd>No vertical overlap of the incisors when the buccal segment teeth are in occlusion.</dd>
<dt>Lateral open bite</dt><dd>Teeth in the buccal segments are not in contact in occlusion.</dd>
</dl>

<h3>4.5 Buccal segment relationships</h3>
<div class="fig">{D.molar_relationships()}<div class="cap">Figure 3. Angle molar relationships (schematic).</div></div>
<table>
<tr><th style="width:20%">Angle class</th><th>Definition (first permanent molars)</th></tr>
<tr><td><b>Class I</b></td><td>The mesiobuccal cusp of the upper first molar occludes with the mesiobuccal groove of the
 lower first molar.</td></tr>
<tr><td><b>Class II</b></td><td>The mesiobuccal cusp of the upper first molar occludes mesial to the mesiobuccal groove of the
 lower first molar (lower arch distal).</td></tr>
<tr><td><b>Class III</b></td><td>The mesiobuccal cusp of the upper first molar occludes distal to the mesiobuccal groove of the
 lower first molar (lower arch mesial).</td></tr>
</table>
<p><b>Canine relationship:</b> Class I when the upper canine cusp tip occludes in the embrasure between the lower canine
and first premolar. Deviations are recorded in <b>units</b> (fractions of a premolar width): e.g. “½ unit Class II”,
“full unit Class III”.</p>
<p class="small">Angle's classification describes only the AP buccal segment relationship and takes no account of
skeletal pattern, vertical or transverse problems, or crowding. It is still universally used for molars and canines.</p>

<h3>4.6 Centrelines</h3>
<p>Record the upper and lower dental centrelines relative to each other and to the <b>facial midline</b> (in mm, side).
Causes: crowding/asymmetric tooth loss, missing teeth, mandibular displacement, skeletal asymmetry.</p>

<h3>4.7 Crossbites</h3>
<dl>
<dt>Crossbite</dt><dd>A discrepancy in the buccolingual relationship of the upper and lower teeth.</dd>
<dt>Anterior crossbite</dt><dd>One or more upper incisors in reverse overjet.</dd>
<dt>Buccal crossbite (posterior)</dt><dd>The buccal cusps of the lower teeth occlude buccal to the buccal cusps of the
 upper teeth. Unilateral or bilateral.</dd>
<dt>Lingual crossbite / scissors bite</dt><dd>The buccal cusps of the lower teeth occlude lingual to the palatal cusps of
 the upper teeth (bilateral = Brodie bite).</dd>
<dt>Displacement</dt><dd>The mandible moves forward or sideways from the retruded contact position to reach maximum
 intercuspation (due to an occlusal interference). A unilateral crossbite with a lateral displacement usually reflects a
 bilateral transverse discrepancy (narrow upper arch).</dd>
</dl>

<h3>4.8 Andrews' six keys to normal occlusion</h3>
<ol>
<li><b>Molar relationship:</b> the distal surface of the distobuccal cusp of the upper first molar occludes with the
 mesial surface of the mesiobuccal cusp of the lower second molar (and the MB cusp of the upper first molar is in the
 groove between MB and middle cusps of the lower first molar).</li>
<li><b>Crown angulation</b> (mesiodistal tip): gingival part of the long axis distal to the incisal part.</li>
<li><b>Crown inclination</b> (labiolingual / buccolingual torque).</li>
<li><b>No rotations.</b></li>
<li><b>Tight contact points</b> (no spaces).</li>
<li><b>Flat occlusal plane</b> (curve of Spee no deeper than about 1.5 mm).</li>
</ol>
""")

# ---------------------------------------------------------------- 5,6
add("""
<h2 class="pb">5. Functional assessment</h2>
<ul>
<li><b>Path of closure:</b> guide the mandible into the retruded contact position (RCP), then close; record the first
 contact and any <b>displacement</b> (anterior or lateral) into the intercuspal position (ICP). Note: <i>deviation</i>
 is a path of opening/closing that is off-midline; <i>displacement</i> is a shift caused by occlusal interference.</li>
<li><b>Edge-to-edge incisor contact</b> in Class III: ability to achieve it is a favourable sign for orthodontic camouflage.
 A <b>pseudo-Class III</b> malocclusion has an anterior displacement from an incisor edge-to-edge contact.</li>
<li><b>TMJ screening:</b> maximum opening (normally about 40–50 mm in adults), deviation on opening, clicks, crepitus,
 joint/muscle tenderness, history of locking. Record baseline before treatment.</li>
<li><b>Habits:</b> digit sucking — typical features: proclined upper incisors, retroclined lower incisors, increased overjet,
 asymmetric anterior open bite, and unilateral buccal crossbite from a narrow upper arch.</li>
<li><b>Swallowing pattern, speech</b> (lisps), <b>breathing</b> (nasal vs. mouth breathing; airway symptoms).</li>
<li><b>Lateral excursions and protrusion:</b> canine guidance / group function; working- and non-working-side interferences (mainly adult cases).</li>
</ul>

<h2>6. Records &amp; radiographs</h2>
<h3>Standard records</h3>
<ul>
<li><b>Study models / digital scans</b> — mounted in occlusion (with a wax bite in ICP; RCP if displacement).</li>
<li><b>Photographs:</b> extra-oral (frontal at rest, frontal smiling, profile, three-quarter) and intra-oral
 (anterior, left and right buccal, upper and lower occlusal).</li>
<li><b>Radiographs</b> — only with a clinical justification (IR(ME)R in the UK, ALARA/ALADA principle).</li>
</ul>
<h3>Radiographs used in orthodontic diagnosis</h3>
<table>
<tr><th style="width:26%">View</th><th>Main uses</th></tr>
<tr><td>Dental panoramic tomogram (DPT / OPT)</td><td>Overview: presence, position and development of teeth, gross pathology,
 root form, bone levels. Has limited detail in the incisor region.</td></tr>
<tr><td>Upper standard (anterior) occlusal</td><td>Incisor region: supernumeraries, unerupted canines/incisors, roots;
 used with the DPT for vertical parallax.</td></tr>
<tr><td>Periapicals</td><td>Root resorption, root morphology, pathology; two periapicals for horizontal parallax.</td></tr>
<tr><td>Lateral cephalogram</td><td>AP and vertical skeletal relationships, incisor inclinations, soft-tissue profile,
 growth assessment (CVM); mainly for significant AP/vertical problems and when incisor movement is planned.
 Not routine for every patient.</td></tr>
<tr><td>Bitewings</td><td>Caries and bone levels when indicated.</td></tr>
<tr><td>Cone beam CT (CBCT)</td><td>Three-dimensional localisation of ectopic/impacted teeth and assessment of root resorption of
 adjacent teeth when conventional films are inadequate; cleft alveolus; complex craniofacial cases. Use the smallest
 field of view needed.</td></tr>
</table>
<h3>Parallax — localising unerupted teeth</h3>
<p><b>SLOB rule</b> (“Same Lingual, Opposite Buccal”): when the X-ray tube is moved between two films, an object that moves
in the <b>same</b> direction as the tube lies <b>palatal/lingual</b> to the reference teeth; one that moves in the
<b>opposite</b> direction lies <b>buccal</b>.</p>
<ul>
<li><b>Horizontal parallax:</b> two periapicals, or an upper standard occlusal plus a periapical, with the tube shifted horizontally.</li>
<li><b>Vertical parallax:</b> DPT (tube angled slightly upward, about −7° to −8°) plus an upper standard occlusal
 (tube angled steeply downward, about +60° to +65°).</li>
</ul>
""")

# ---------------------------------------------------------------- 7 Ceph
add(f"""
<h2 class="pb">7. Cephalometric analysis</h2>
<p><b>Aims:</b> to aid diagnosis (skeletal vs. dental contributions), to plan treatment (e.g. limits of incisor movement),
to monitor growth and treatment progress, and for research. Always correlate with the clinical findings —
a cephalometric value outside the norm is not itself a diagnosis.</p>
<div class="fig">{ceph_svg}<div class="cap">Figure 4. Main cephalometric points and planes (schematic, drawn to the Eastman mean values).</div></div>

<h3>7.1 Landmarks (points)</h3>
<table>
<tr><th style="width:18%">Point</th><th>Definition</th></tr>
<tr><td><b>S</b> — Sella</td><td>Midpoint (centre) of the sella turcica.</td></tr>
<tr><td><b>N</b> — Nasion</td><td>Most anterior point of the frontonasal suture.</td></tr>
<tr><td><b>Or</b> — Orbitale</td><td>Most inferior point on the infra-orbital margin.</td></tr>
<tr><td><b>Po</b> — Porion</td><td>Uppermost, outermost point on the bony external auditory meatus (anatomical porion).</td></tr>
<tr><td><b>ANS</b></td><td>Tip of the anterior nasal spine.</td></tr>
<tr><td><b>PNS</b></td><td>Tip of the posterior nasal spine (where obscured by developing molars, the point where the
 pterygomaxillary fissure meets the nasal floor is used as a guide).</td></tr>
<tr><td><b>A</b> — Subspinale</td><td>The deepest point on the concave anterior outline of the maxilla, between ANS and the
 alveolar crest.</td></tr>
<tr><td><b>B</b> — Supramentale</td><td>The deepest point on the concave anterior outline of the mandibular symphysis.</td></tr>
<tr><td><b>Pog</b> — Pogonion</td><td>Most anterior point on the bony chin.</td></tr>
<tr><td><b>Me</b> — Menton</td><td>Lowest point on the mandibular symphysis.</td></tr>
<tr><td><b>Gn</b> — Gnathion</td><td>Point midway between pogonion and menton on the symphysis outline.</td></tr>
<tr><td><b>Go</b> — Gonion</td><td>Most inferior, posterior and outward point on the angle of the mandible; constructed by
 bisecting the angle formed by tangents to the posterior border of the ramus and the lower border of the mandible.</td></tr>
<tr><td><b>Ar</b> — Articulare</td><td>Intersection of the inferior surface of the cranial base and the posterior border of
 the condylar process (radiographic).</td></tr>
<tr><td><b>Ba</b> — Basion</td><td>Most anterior point on the margin of the foramen magnum.</td></tr>
<tr><td><b>Ptm</b></td><td>Pterygomaxillary fissure (inverted teardrop); its lowest point is used for PNS.</td></tr>
</table>

<h3>7.2 Lines and planes</h3>
<table>
<tr><th style="width:26%">Plane</th><th>Definition</th></tr>
<tr><td>SN line</td><td>Sella to nasion; represents the anterior cranial base. About 7° to Frankfort.</td></tr>
<tr><td>Frankfort plane (FH)</td><td>Porion to orbitale. Hard to locate reliably on cephs.</td></tr>
<tr><td>Maxillary plane (MxP)</td><td>ANS to PNS (palatal plane).</td></tr>
<tr><td>Mandibular plane (MnP)</td><td>Eastman: gonion to menton. (Other analyses use a tangent to the lower border, or Go–Gn.)</td></tr>
<tr><td>Functional occlusal plane</td><td>A line drawn through the cusp overlap of the molars and premolars (used for Wits).</td></tr>
<tr><td>A–Pog line</td><td>Reference for the lower incisor tip position (ideal about +1 mm ± 2 mm, Ricketts) — useful as a
 treatment-planning guide for the AP position of the lower incisors.</td></tr>
</table>

<h3>7.3 Eastman analysis — standard values (Caucasian)</h3>
<table>
<tr><th>Measurement</th><th>Mean ± SD</th><th>Interpretation</th></tr>
<tr><td>SNA</td><td>81° ± 3</td><td>AP position of maxilla relative to cranial base</td></tr>
<tr><td>SNB</td><td>78° ± 3</td><td>AP position of mandible relative to cranial base</td></tr>
<tr><td>ANB</td><td>3° ± 2</td><td>Skeletal class: 2–4° Class I; &gt;4° Class II; &lt;2° Class III</td></tr>
<tr><td>SN–MxP</td><td>8° ± 3</td><td>Validates the use of SNA/ANB (see Eastman correction)</td></tr>
<tr><td>Upper incisor to MxP (UIMxP)</td><td>109° ± 6</td><td>Upper incisor inclination</td></tr>
<tr><td>Lower incisor to MnP (LIMP / IMPA)</td><td>93° ± 6</td><td>Lower incisor inclination</td></tr>
<tr><td>Interincisal angle</td><td>135° ± 10</td><td>Increased in Class II div 2; relates to overbite stability</td></tr>
<tr><td>MMPA (MxP–MnP)</td><td>27° ± 4</td><td>Vertical skeletal pattern</td></tr>
<tr><td>Lower face height ratio (LAFH / TAFH)</td><td>55% ± 2</td><td>Facial heights measured perpendicular to MxP from N and Me</td></tr>
</table>
<div class="box"><b>Eastman correction.</b> ANB depends on the position of N. Provided SN–MxP is within 8 ± 3°, for every
degree SNA is <b>above</b> 81°, <b>subtract 0.5°</b> from ANB; for every degree <b>below</b> 81°, <b>add 0.5°</b>.
If SN–MxP is outside the normal range, the correction should not be applied — use another assessment (e.g. Wits).</div>
<div class="box"><b>Lower incisor compensation for the vertical pattern.</b> A widely used rule of thumb (Mills): the
expected lower incisor to mandibular plane angle ≈ <b>120° − MMPA</b>. With a high MMPA the lower incisors are
expected to be more retroclined, and vice versa.</div>

<h3>7.4 Wits appraisal</h3>
<div class="fig">{D.wits()}<div class="cap">Figure 5. Wits appraisal (schematic).</div></div>
<p>Perpendiculars are dropped from A and B to the <b>functional occlusal plane</b>; the distance between their feet (AO and BO)
is measured. Commonly quoted norms (Jacobson): about <b>0 mm in females</b> and <b>−1 mm in males</b> (BO slightly ahead of AO),
SD about 1.8 mm. Positive values suggest Class II and negative values Class III. It avoids the cranial base, but the
occlusal plane is hard to locate reliably and is itself affected by tooth position and treatment.</p>

<h3>7.5 Ballard conversion</h3>
<p>A method of estimating the <b>skeletal component of the overjet</b>: the incisors on the tracing are rotated around a
point one third of the root length from the apex to their normal inclinations (upper 109° to MxP; lower according to
MMPA). The overjet remaining is the residual (skeletal) discrepancy; the change is the dento-alveolar compensation.
Helps decide whether tipping movements alone (e.g. removable appliance) could correct the overjet.</p>

<h3>7.6 Other measurements frequently met</h3>
<ul>
<li><b>Holdaway ratio:</b> lower incisor tip to N–B line compared with Pog to N–B line (mm); ideally about 1:1.</li>
<li><b>Prognosis tracing / visual treatment objective (VTO):</b> a tracing of the planned final tooth positions to test
 whether the aims are feasible.</li>
<li><b>Superimposition:</b> on the anterior cranial base (e.g. SN at S, or stable structures) to assess overall growth/treatment
 change; on the maxilla and mandible to assess tooth movement.</li>
</ul>

<h3>7.7 Sources of error in cephalometry</h3>
<ul>
<li><b>Projection errors:</b> magnification (about 8–10% at the midsagittal plane), patient positioning, head rotation causing
 double images of bilateral structures.</li>
<li><b>Landmark identification errors</b> — the main source; worst for Po, Or, Go, A point and incisor apices.</li>
<li><b>Measurement errors</b>, and the assumption that mean values apply to every ethnic group and individual.</li>
</ul>
""")

# ---------------------------------------------------------------- 8,9
add("""
<h2 class="pb">8. Space analysis &amp; tooth-size discrepancy</h2>
<p>Space analysis estimates the space required to achieve the treatment aims and how it will be created. A commonly taught
approach is the Royal London space planning method (Kirschen, Littlewood and colleagues), which records, per arch:</p>
<table>
<tr><th>Item</th><th>Effect on space</th></tr>
<tr><td>Crowding / spacing</td><td>Measured as the difference between space available and the mesiodistal widths of the teeth.</td></tr>
<tr><td>Levelling the curve of Spee</td><td>Flattening a deep curve requires space.</td></tr>
<tr><td>Change in incisor AP position</td><td>Each 1 mm of incisor advancement provides about 2 mm of arch space
 (1 mm each side); each 1 mm of retraction requires about 2 mm.</td></tr>
<tr><td>Change in incisor angulation / inclination</td><td>Correcting mesiodistal tip or torque changes the space taken up.</td></tr>
<tr><td>Arch width change</td><td>Expansion creates space; constriction uses it.</td></tr>
<tr><td>Tooth-size discrepancy</td><td>Small/large teeth, e.g. diminutive upper lateral incisors.</td></tr>
<tr><td>Extractions, interproximal reduction, molar distalisation</td><td>Sources of space.</td></tr>
<tr><td>Anchorage requirement / loss</td><td>Space lost to mesial drift of the anchor teeth.</td></tr>
</table>
<h3>Bolton analysis</h3>
<ul>
<li><b>Anterior ratio</b> = sum of mandibular 6 anterior teeth ÷ sum of maxillary 6 anterior teeth × 100 = <b>77.2% ± 1.65</b>.</li>
<li><b>Overall ratio</b> = sum of mandibular 12 teeth (first molar to first molar) ÷ maxillary 12 teeth × 100 = <b>91.3% ± 1.91</b>.</li>
<li>A deviation greater than about 2 SD is usually regarded as clinically significant.</li>
</ul>
<h3>Leeway space</h3>
<p>The difference in combined mesiodistal width between the primary canine and molars and their successors (permanent
canine and premolars). It is larger in the lower arch; figures commonly taught are about 1–1.5 mm per side in the upper
and 2–2.5 mm per side in the lower. It can be preserved (e.g. lingual arch) to relieve mild crowding.</p>

<h2>9. Indices</h2>
<h3>9.1 Index of Orthodontic Treatment Need (IOTN)</h3>
<p>Two components (Brook &amp; Shaw, 1989): the <b>Dental Health Component (DHC)</b> and the <b>Aesthetic Component (AC)</b>.
For the DHC, the single worst trait is identified using the hierarchy <b>MOCDO</b>:
<b>M</b>issing teeth → <b>O</b>verjet → <b>C</b>rossbite → <b>D</b>isplacement of contact points → <b>O</b>verbite.</p>
<table>
<tr><th style="width:9%">Grade</th><th>Dental Health Component (main traits)</th></tr>
<tr><td><b>5</b><br>very great need</td><td>5i impeded eruption of teeth (except third molars) due to crowding, displacement,
 supernumeraries, retained primary teeth or pathology · 5h extensive hypodontia with restorative implications (more than one
 tooth missing in any quadrant) needing pre-restorative orthodontics · 5a overjet &gt; 9 mm · 5m reverse overjet &gt; 3.5 mm
 with masticatory and speech difficulties · 5p defects of cleft lip and palate · 5s submerged primary teeth</td></tr>
<tr><td><b>4</b><br>great need</td><td>4h less extensive hypodontia requiring pre-restorative orthodontics or space closure ·
 4a overjet &gt; 6 mm but ≤ 9 mm · 4b reverse overjet &gt; 3.5 mm with no masticatory or speech difficulties ·
 4m reverse overjet &gt; 1 mm but &lt; 3.5 mm with masticatory and speech difficulties · 4c anterior or posterior crossbite
 with &gt; 2 mm discrepancy between RCP and ICP · 4l posterior lingual crossbite with no functional occlusal contact in one or
 both buccal segments · 4d severe contact point displacement &gt; 4 mm · 4e extreme lateral or anterior open bite &gt; 4 mm ·
 4f increased and complete overbite with gingival or palatal trauma · 4t partially erupted teeth, tipped and impacted
 against adjacent teeth · 4x presence of supplemental teeth</td></tr>
<tr><td><b>3</b><br>borderline</td><td>3a overjet &gt; 3.5 mm but ≤ 6 mm with incompetent lips · 3b reverse overjet &gt; 1 mm
 but ≤ 3.5 mm · 3c anterior or posterior crossbite with &gt; 1 mm but ≤ 2 mm discrepancy between RCP and ICP ·
 3d contact point displacement &gt; 2 mm but ≤ 4 mm · 3e lateral or anterior open bite &gt; 2 mm but ≤ 4 mm ·
 3f deep overbite complete on gingival or palatal tissues but no trauma</td></tr>
<tr><td><b>2</b><br>little need</td><td>2a overjet &gt; 3.5 mm but ≤ 6 mm with competent lips · 2b reverse overjet &gt; 0 mm but
 ≤ 1 mm · 2c anterior or posterior crossbite with ≤ 1 mm discrepancy between RCP and ICP · 2d contact point displacement
 &gt; 1 mm but ≤ 2 mm · 2e anterior or posterior open bite &gt; 1 mm but ≤ 2 mm · 2f increased overbite ≥ 3.5 mm without
 gingival contact · 2g pre-normal or post-normal occlusion with no other anomalies (up to half a unit)</td></tr>
<tr><td><b>1</b><br>no need</td><td>Extremely minor malocclusions, including contact point displacements &lt; 1 mm</td></tr>
</table>
<p><b>Aesthetic Component:</b> a 10-point scale of photographs of anterior teeth (1 = most attractive, 10 = least).
Grades 1–4 little/no need, 5–7 borderline, 8–10 great need. In the NHS in England, treatment eligibility is commonly
DHC 4 or 5, or DHC 3 with AC 6 or above (check current local commissioning rules).</p>

<h3>9.2 Peer Assessment Rating (PAR)</h3>
<p>An <b>occlusal index</b> measuring how far a case deviates from normal alignment and occlusion — used to assess
<b>treatment outcome</b> (standard) by scoring pre- and post-treatment study models.</p>
<table>
<tr><th>Component</th><th>UK weighting</th></tr>
<tr><td>Upper and lower anterior segments (contact point displacements, impactions)</td><td>× 1</td></tr>
<tr><td>Left and right buccal occlusion (AP, vertical, transverse)</td><td>× 1</td></tr>
<tr><td>Overjet (including anterior crossbite)</td><td>× 6</td></tr>
<tr><td>Overbite (including open bite)</td><td>× 2</td></tr>
<tr><td>Centreline</td><td>× 4</td></tr>
</table>
<ul>
<li><b>Greatly improved:</b> reduction of 22 points or more.</li>
<li><b>Improved:</b> reduction of at least 30%.</li>
<li><b>Worse / no different:</b> reduction of less than 30%.</li>
<li>A high standard for a practitioner's caseload is usually described as a mean reduction above 70%, a large proportion
 “greatly improved” and very few “worse / no different”.</li>
</ul>

<h3>9.3 Index of Complexity, Outcome and Need (ICON)</h3>
<p>A single index for need, complexity and outcome (Daniels &amp; Richmond, 2000). Five components with weightings:</p>
<table>
<tr><th>Component</th><th>Weighting</th></tr>
<tr><td>Aesthetic assessment (IOTN AC)</td><td>× 7</td></tr>
<tr><td>Upper arch crowding / spacing</td><td>× 5</td></tr>
<tr><td>Crossbite</td><td>× 5</td></tr>
<tr><td>Incisor open bite / overbite</td><td>× 4</td></tr>
<tr><td>Buccal segment AP relationship</td><td>× 3</td></tr>
</table>
<ul>
<li><b>Need:</b> score &gt; 43 indicates treatment need.</li>
<li><b>Complexity:</b> easy &lt; 29 · mild 29–50 · moderate 51–63 · difficult 64–77 · very difficult &gt; 77.</li>
<li><b>Outcome:</b> acceptable if post-treatment score &lt; 31.</li>
<li><b>Improvement grade</b> = pre-treatment score − 4 × post-treatment score: greatly improved &gt; −1;
 substantially improved −25 to −1; moderately improved −53 to −26; minimally improved −85 to −54; not improved/worse &lt; −85.</li>
</ul>

<h3>9.4 Little's Irregularity Index</h3>
<p>The sum of the five linear displacements between the anatomical contact points of the lower anterior teeth (canine to canine),
measured parallel to the occlusal plane. 0 = perfect alignment; 1–3 mm minimal; 4–6 mm moderate; 7–9 mm severe;
10 mm or more very severe irregularity. Widely used in retention and relapse research.</p>
""")

# ---------------------------------------------------------------- 10
add("""
<h2 class="pb">10. Growth &amp; dental development</h2>
<h3>10.1 Craniofacial growth essentials</h3>
<ul>
<li>Order of completion of growth: <b>transverse → antero-posterior → vertical</b> (vertical growth continues longest, into adult life at a slow rate).</li>
<li>Pubertal growth spurt: girls on average about 2 years earlier than boys (girls roughly 11–12 years, boys roughly 13–14 years), with wide individual variation.</li>
<li>Mandibular growth rotations (Björk): <b>forward (anterior) rotation</b> — reduced FMPA/LAFH, deepening overbite;
 <b>backward (posterior) rotation</b> — increased FMPA/LAFH, reducing overbite / open bite tendency, increased incisor crowding tendency.</li>
<li>Maxilla grows by sutural growth and surface remodelling, displaced downwards and forwards; the mandible mainly by condylar growth and ramus remodelling.</li>
</ul>
<h3>10.2 Assessing growth status</h3>
<ul>
<li><b>Chronological age</b> is a poor guide; better: serial height measurements, secondary sexual characteristics, skeletal maturity.</li>
<li><b>Cervical vertebral maturation (CVM)</b>, Baccetti et al. (2005): six stages (CS1–CS6) based on concavities of the lower borders of
 C2–C4 and the shape of the C3/C4 bodies. The peak in mandibular growth occurs <b>between CS3 and CS4</b>.
 CS1–2 = pre-peak; CS3 = during the year of the peak; CS5–6 = post-peak. Has moderate reliability.</li>
<li><b>Hand–wrist radiograph:</b> e.g. ossification of the adductor sesamoid of the thumb near the start of the pubertal spurt
 (largely replaced by CVM to avoid an extra exposure).</li>
</ul>

<h3>10.3 Dental development — approximate eruption ages</h3>
<table>
<tr><th>Tooth (permanent)</th><th>Upper (years)</th><th>Lower (years)</th></tr>
<tr><td>Central incisor</td><td>7–8</td><td>6–7</td></tr>
<tr><td>Lateral incisor</td><td>8–9</td><td>7–8</td></tr>
<tr><td>Canine</td><td>11–12</td><td>9–10</td></tr>
<tr><td>First premolar</td><td>10–11</td><td>10–12</td></tr>
<tr><td>Second premolar</td><td>10–12</td><td>11–12</td></tr>
<tr><td>First molar</td><td>6</td><td>6</td></tr>
<tr><td>Second molar</td><td>12–13</td><td>11–13</td></tr>
<tr><td>Third molar</td><td>17–25</td><td>17–25</td></tr>
</table>
<p class="small">Primary teeth erupt from about 6 months to about 2½ years. Root completion of the permanent teeth occurs
about 2–3 years after eruption. Variation of a year or more is normal; a delay of more than about 6–12 months relative
to the contralateral tooth warrants investigation.</p>
<h3>10.4 Primary and mixed dentition terms</h3>
<dl>
<dt>Primate spaces</dt><dd>Spaces mesial to the upper primary canines and distal to the lower primary canines.</dd>
<dt>Flush terminal plane</dt><dd>The distal surfaces of the upper and lower second primary molars are level — the most common
 relationship; the first permanent molars initially erupt cusp-to-cusp. A <b>mesial step</b> favours Class I/III and a
 <b>distal step</b> Class II molar relationship.</dd>
<dt>Incisor liability</dt><dd>The difference between the space needed for the permanent incisors and that occupied by the primary
 incisors; accommodated by intercanine width increase, incisor proclination and use of primate/physiological spacing.</dd>
<dt>“Ugly duckling” stage</dt><dd>(Broadbent) The physiological midline diastema and distal flaring of the upper incisor crowns
 before the permanent canines erupt; usually self-corrects.</dd>
<dt>E-space</dt><dd>The leeway space specifically from the larger second primary molars (E) versus second premolars.</dd>
</dl>
""")

# ---------------------------------------------------------------- 11
add("""
<h2 class="pb">11. Diagnostic features of the main malocclusions</h2>
<table>
<tr><th style="width:17%">Malocclusion</th><th>Typical features to look for</th><th style="width:25%">Key diagnostic questions</th></tr>
<tr><td><b>Class II div 1</b></td><td>Increased overjet; skeletal Class II often (mandibular retrusion more common than maxillary
 protrusion); incompetent lips, lower lip trap; may have digit habit; overbite increased (or reduced with habit / high
 angle); upper arch may be narrow (crossbite tendency). Increased overjet is associated with a higher risk of incisor trauma.</td>
<td>How much is skeletal vs. dental? Growth remaining (functional appliance timing)? Lip competence after reduction (stability)? Habit?</td></tr>
<tr><td><b>Class II div 2</b></td><td>Retroclined upper central incisors, often proclined/flared laterals; increased, often complete and sometimes traumatic
 overbite; increased interincisal angle; mild Class II skeleton; reduced LAFH and FMPA; high lower lip line; prominent chin,
 deep labiomental fold; increased crown–root (collum) angle of the upper incisors; crowding of upper laterals.</td>
<td>Is the overbite traumatic? Will the high lip line allow stable correction? Overbite reduction strategy?</td></tr>
<tr><td><b>Class III</b></td><td>Reduced or reversed overjet; Class III skeleton (maxillary retrusion, mandibular prognathism or both);
 <b>dento-alveolar compensation</b> (upper incisors proclined, lower incisors retroclined); upper arch crowding, lower spacing;
 possible anterior displacement; family history.</td>
<td>Can the patient achieve incisor edge-to-edge? Degree of compensation already present? Growth (future mandibular growth worsens)? Camouflage vs. surgery?</td></tr>
<tr><td><b>Anterior open bite</b></td><td><b>Dental/habit</b>: localised, asymmetric, proclined incisors, normal vertical skeletal pattern.
 <b>Skeletal</b>: increased MMPA and LAFH, long face, short ramus, lip incompetence, often a lateral open-bite tendency. Also consider
 tongue posture, localised failure of eruption, and condylar resorption (acquired open bite in adults).</td>
<td>Habit present? Vertical skeletal pattern? Endogenous tongue thrust? Prognosis for stability?</td></tr>
<tr><td><b>Increased overbite</b></td><td>Reduced LAFH, low MMPA, increased interincisal angle, deep curve of Spee, Class II div 2 or div 1.</td>
<td>Complete/traumatic? Growth rotation?</td></tr>
<tr><td><b>Posterior crossbite</b></td><td>Unilateral (often with lateral displacement) or bilateral; skeletal vs. dental (palatal vault, tooth
 inclinations — compensating buccal tipping of upper molars); habit history.</td>
<td>Displacement present? Skeletal narrowness? Age (suture maturity for expansion)?</td></tr>
<tr><td><b>Crowding</b></td><td>Tooth–tissue discrepancy; severity per arch; displaced canines; impactions.</td>
<td>Extraction vs. non-extraction; incisor AP position; soft-tissue profile.</td></tr>
<tr><td><b>Bimaxillary proclination</b></td><td>Both upper and lower incisors proclined; often increased lip procumbency; common in some ethnic groups.</td>
<td>Soft-tissue profile; lip pressure and stability after retraction.</td></tr>
</table>
""")

# ---------------------------------------------------------------- 12
add("""
<h2>12. Anomalies of tooth number, form and position</h2>
<h3>12.1 Hypodontia</h3>
<ul>
<li><b>Definition:</b> developmental absence of one or more teeth. <b>Oligodontia</b> (severe hypodontia): six or more missing
 (excluding third molars). <b>Anodontia:</b> absence of all teeth.</li>
<li>Prevalence in the permanent dentition (excluding third molars): about 4–6% in European populations; less common in the primary dentition.</li>
<li>Most commonly missing: third molars, then lower second premolars and upper lateral incisors, then upper second premolars
 (the order of the last three varies between studies).</li>
<li>Associations: microdontia (peg-shaped laterals), ectopic canines, delayed development, infraoccluded primary molars, syndromes
 (e.g. ectodermal dysplasia), cleft lip and palate, gene mutations (e.g. <i>PAX9</i>, <i>MSX1</i>, <i>AXIN2</i>).</li>
</ul>
<h3>12.2 Supernumerary teeth</h3>
<ul>
<li>Prevalence about 0.1–3.8% in the permanent dentition; more common in males (about 2:1); most occur in the premaxilla.</li>
<li><b>Types:</b> <b>conical</b> (peg-shaped, often a mesiodens, usually does not prevent eruption but may displace),
 <b>tuberculate</b> (barrel-shaped, multiple tubercles, often palatal to and preventing eruption of a central incisor),
 <b>supplemental</b> (resembles a normal tooth, e.g. lateral incisor or premolar), <b>odontome</b> (compound — tooth-like
 denticles; complex — disorganised mass).</li>
<li><b>Mesiodens:</b> a supernumerary in the midline of the maxilla.</li>
<li>Effects: failure of eruption, displacement, crowding, root resorption, cyst formation; association with cleft lip and palate and cleidocranial dysplasia.</li>
</ul>
<h3>12.3 Ectopic (displaced) maxillary canines</h3>
<ul>
<li>Prevalence about 1.5–2.2%; female predominance; about 85% palatal and 15% buccal (palatal displacement often linked to absent or
 small lateral incisors and family history; buccal more often linked to crowding).</li>
<li><b>Diagnosis:</b> the canine bulge should be palpable buccally from about 10–11 years; asymmetry of palpation, a delayed or
 retained primary canine, or a distally tipped or late-erupting lateral incisor are warning signs.</li>
<li>Localise with parallax (see section 6) or CBCT; assess resorption of the adjacent incisor roots — this can be extensive and
 is frequently under-detected on plain films.</li>
<li>Interceptive extraction of the primary canine (Ericson &amp; Kurol, 1988; aged about 10–13 with no crowding): the palatally ectopic
 canine improved in most cases — more favourable if the cusp tip lies distal to the midline of the lateral incisor root on the
 DPT (about 91% vs. about 64% when mesial). Later studies show more variable results.</li>
</ul>
<h3>12.4 Other anomalies</h3>
<dl>
<dt>Transposition</dt><dd>Interchange in the position of two permanent teeth; most commonly the upper canine with the first premolar.</dd>
<dt>Infraocclusion</dt><dd>A tooth (usually a primary molar) below the occlusal plane, often due to ankylosis; associated with
 hypodontia of the successor. Severity graded by its level relative to the adjacent contact points.</dd>
<dt>Dilaceration</dt><dd>A sharp bend in the root or crown–root junction, often after trauma to the primary predecessor; commonly
 affects upper central incisors and may prevent eruption.</dd>
<dt>Primary failure of eruption (PFE)</dt><dd>Non-syndromic failure of eruption of a non-ankylosed tooth due to a disturbance of
 the eruption mechanism; usually posterior teeth; associated with <i>PTH1R</i> mutations; teeth do not respond to orthodontic force.</dd>
<dt>Impaction</dt><dd>A tooth prevented from erupting by a physical barrier (another tooth, bone, soft tissue).</dd>
<dt>Microdontia / megadontia</dt><dd>Teeth smaller/larger than normal; peg-shaped upper laterals the commonest microdont.</dd>
<dt>Double teeth</dt><dd>Gemination (one tooth germ dividing) and fusion (two germs joining) — distinguished by counting the teeth.</dd>
</dl>

<h2>13. Craniofacial conditions relevant to diagnosis</h2>
<table>
<tr><th style="width:25%">Condition</th><th>Orthodontically relevant features</th></tr>
<tr><td>Cleft lip and/or palate</td><td>About 1 in 700 births (varies by population). Maxillary hypoplasia and Class III
 tendency (partly due to surgical scarring), hypodontia (especially lateral incisor in the cleft), supernumeraries,
 crossbites, alveolar bone defect needing alveolar bone graft (ideally before canine eruption).</td></tr>
<tr><td>Hemifacial microsomia</td><td>Unilateral under-development of first and second pharyngeal arch structures: mandible, ear,
 facial asymmetry, cant of occlusal plane.</td></tr>
<tr><td>Treacher Collins syndrome</td><td>Bilateral: hypoplastic zygoma and mandible, down-slanting palpebral fissures, ear
 anomalies, anterior open bite and Class II tendency.</td></tr>
<tr><td>Pierre Robin sequence</td><td>Micrognathia, glossoptosis, airway obstruction, with or without a U-shaped cleft palate.</td></tr>
<tr><td>Crouzon / Apert syndromes</td><td>Craniosynostosis, midface hypoplasia, Class III, crowding; Apert also syndactyly.</td></tr>
<tr><td>Down syndrome</td><td>Midface hypoplasia, Class III tendency, hypodontia, delayed eruption, periodontal disease, macroglossia (relative).</td></tr>
<tr><td>Cleidocranial dysplasia</td><td>Multiple supernumeraries, retained primary teeth, delayed/failed eruption, hypoplastic clavicles.</td></tr>
<tr><td>Ectodermal dysplasia</td><td>Severe hypodontia/oligodontia, conical teeth, reduced alveolar development.</td></tr>
<tr><td>Hemimandibular hyperplasia / elongation</td><td>Progressive unilateral mandibular growth causing asymmetry; assess activity
 (e.g. bone scintigraphy) before definitive treatment.</td></tr>
</table>
""")

# ---------------------------------------------------------------- 14
add("""
<h2 class="pb">14. Writing the diagnostic summary (exam format)</h2>
<div class="box">“[Name/Patient], a [age]-year-old [male/female] presenting with a <b>Class __ (div __) incisor relationship</b>
on a <b>[mild/moderate/severe] Class __ skeletal base</b> with <b>[reduced/average/increased] FMPA</b> and
<b>[reduced/average/increased] lower anterior face height</b>, [no] facial asymmetry.<br>
The malocclusion is complicated by:<br>
1. [crowding/spacing: amount and arch]<br>
2. [overjet __ mm / reverse overjet]<br>
3. [overbite: increased/reduced, complete/incomplete, traumatic]<br>
4. [crossbite with/without displacement]<br>
5. [centrelines: upper __ mm to the right/left of the facial midline]<br>
6. [buccal segments: molar and canine relationships, in units]<br>
7. [missing/impacted/ectopic teeth, pathology, other]”</div>

<h3>Example</h3>
<p><i>“A 12-year-old girl with a Class II division 1 incisor relationship on a moderate Class II skeletal base with average FMPA
and average LAFH. Her lips are incompetent with a lower lip trap. The malocclusion is complicated by: an overjet of 9 mm; an
increased, complete overbite; mild upper and moderate lower crowding; a ½-unit Class II molar relationship bilaterally and a full-unit
Class II canine relationship; the lower centreline is 2 mm to the left of the facial midline. IOTN DHC 4a, AC 7.”</i></p>

<h3>From diagnosis to aims</h3>
<p>Each item on the problem list should lead to an aim (accept, compensate/camouflage, or correct), e.g. “reduce overjet to
2–4 mm”, “achieve lip competence”, “correct centrelines”, “relieve crowding”, “achieve Class I canines”. Then list
realistic treatment options, the risks and benefits of each (including no treatment), retention needs and patient
burden — the basis of valid consent.</p>

<h3>Prognostic considerations commonly examined</h3>
<ul>
<li><b>Stability:</b> lower incisor AP position and labial segment arch width (usually best maintained), soft-tissue balance,
 lip coverage of the upper incisors after overjet reduction, interincisal angle after overbite correction.</li>
<li><b>Growth:</b> favourable vs. unfavourable direction and amount (Class III and high angle cases are less predictable).</li>
<li><b>Patient factors:</b> oral hygiene, caries, compliance, attendance, expectations.</li>
<li><b>Risks:</b> decalcification, root resorption (higher risk with blunt/pipette-shaped roots, previous trauma, long treatment),
 periodontal problems (thin labial gingiva — recession risk with lower incisor proclination), relapse.</li>
</ul>
""")

# ---------------------------------------------------------------- 15 glossary
gl = [
("Adaptive tongue thrust", "Tongue moves forward during swallowing to achieve an anterior seal because of an anterior open bite or incompetent lips; resolves when the occlusion is corrected."),
("Anchorage", "Resistance to unwanted tooth movement; its demand is assessed as part of space planning."),
("Angle classification", "Classification of malocclusion based on the relationship of the first permanent molars (1899)."),
("Ankylosis", "Fusion of cementum/dentine with alveolar bone, causing a tooth to stop erupting (infraocclusion) and be unresponsive to orthodontic force."),
("ANB angle", "Difference between SNA and SNB; indicates the AP skeletal relationship (normal 3 ± 2°)."),
("Arch length / perimeter", "Distance around the dental arch from the mesial of one first molar to the other, along the contact points."),
("Bimaxillary proclination", "Proclination of both upper and lower incisors."),
("Bimaxillary protrusion", "Both jaws (or both dentoalveolar segments) positioned forward relative to the cranial base."),
("Bolton ratio", "Ratio of mandibular to maxillary tooth widths (anterior 77.2%, overall 91.3%)."),
("Brodie bite", "Bilateral lingual (scissors) crossbite of the buccal segments."),
("Buccal corridor", "Dark space between the buccal surfaces of the posterior teeth and the corners of the mouth on smiling."),
("Centreline (dental midline)", "Line between the central incisors of an arch; compared with the opposing centreline and the facial midline."),
("Centric relation", "The position of the mandible with the condyles in their most superior–anterior position in the glenoid fossae (definitions vary); clinically approximated by the retruded contact position."),
("Cingulum plateau", "Middle part of the palatal surface of the upper incisor crown; the reference point for the BSI incisor classification."),
("Collum angle (crown–root angle)", "Angle between the long axes of the crown and root of an incisor; increased in Class II div 2 upper incisors."),
("Compensation (dento-alveolar)", "Natural tipping of incisors which reduces the effect of an underlying skeletal discrepancy on the incisor relationship."),
("Crossbite", "Abnormal buccolingual relationship of opposing teeth."),
("Curve of Spee", "The anteroposterior curve of the occlusal plane, seen from the side, from the lower incisors through the cusp tips of the premolars and molars."),
("Curve of Wilson", "Transverse curvature of the occlusal plane formed by the buccal and lingual cusps of the left and right posterior teeth."),
("Deviation", "Movement of the mandible away from the midline during opening/closing, not caused by an occlusal interference."),
("Diastema", "A space between two adjacent teeth; median diastema = between upper central incisors."),
("Displacement (mandibular)", "Movement of the mandible on closure from the retruded contact position to the intercuspal position because of a premature contact."),
("Dolichofacial / brachyfacial", "Long, narrow face with increased vertical proportions / short, broad face with reduced vertical proportions; mesofacial = average."),
("Ectopic tooth", "A tooth developing or erupting in an abnormal position."),
("Freeway space", "Interocclusal clearance between the teeth when the mandible is at rest (about 2–4 mm)."),
("FMPA", "Frankfort–mandibular planes angle; normal about 25 ± 4–5°."),
("Gummy smile", "Excessive gingival display on smiling (commonly more than about 2–3 mm)."),
("Hypodontia", "Developmental absence of one or more teeth (excluding third molars in most definitions of prevalence)."),
("ICP / RCP", "Intercuspal position (maximum intercuspation) / retruded contact position."),
("Incompetent lips", "Lips that do not meet at rest without muscular activity."),
("Inclination", "Labiolingual or buccolingual tip of a tooth (torque) relative to a reference plane."),
("Angulation (tip)", "Mesiodistal tilt of a tooth's long axis."),
("Infraocclusion", "A tooth positioned below the occlusal plane after the adjacent teeth have continued to erupt."),
("Interincisal angle", "Angle between the long axes of the upper and lower incisors (normal about 135 ± 10°)."),
("Lip trap", "Lower lip positioned behind the upper incisors at rest, maintaining or worsening an increased overjet."),
("Lower lip line", "Level of the lower lip relative to the upper incisor crowns (normally covering the incisal third)."),
("MMPA", "Maxillary–mandibular planes angle; normal 27 ± 4° (Eastman)."),
("Malocclusion", "A variation from the ideal occlusion that may be of aesthetic, functional or dental-health concern."),
("Mesiodens", "Supernumerary tooth in the maxillary midline."),
("Natural head position", "Standardised, reproducible head posture when the patient looks at a distant point (or into their own eyes in a mirror)."),
("Non-working side", "Side of the mandible moving towards the midline in lateral excursion (balancing side)."),
("Occlusal plane cant", "Tilt of the occlusal plane in the frontal view; assessed with a tongue spatula between the premolars."),
("Oligodontia", "Absence of six or more permanent teeth excluding third molars."),
("Open bite", "Lack of vertical overlap/contact of opposing teeth (anterior or lateral)."),
("Overbite", "Vertical overlap of the incisors (normal 2–4 mm, about one third of the lower incisor crown)."),
("Overjet", "Horizontal overlap of the incisors measured from the labial surface of the most prominent upper incisor parallel to the occlusal plane (normal 2–4 mm)."),
("Pseudo-Class III", "Class III incisor relationship due to an anterior mandibular displacement from an edge-to-edge contact; skeletal base often Class I."),
("Scissors bite", "Lingual crossbite: lower buccal cusps occlude lingual to upper palatal cusps."),
("Skeletal pattern", "Relationship of the jaws to each other and to the cranial base in AP, vertical and transverse dimensions."),
("Smile arc", "Relationship between the curve of the upper incisal edges and canine tips and the curvature of the lower lip on smiling."),
("Supernumerary tooth", "A tooth additional to the normal series."),
("Supplemental tooth", "A supernumerary tooth that resembles a normal tooth of the series."),
("Torque", "Rotation of a tooth around its mesiodistal axis (crown labiolingual inclination); also the bracket feature that produces this."),
("Transposition", "Interchange of position of two adjacent permanent teeth."),
("Traumatic overbite", "Increased overbite causing damage to the palatal mucosa or labial gingiva of the lower incisors."),
("Unit (Class II / III)", "Measurement of AP buccal segment discrepancy in premolar widths (about 7 mm)."),
("Working side", "Side towards which the mandible moves in lateral excursion."),
]
gl.sort(key=lambda t: t[0].lower())
add('<h2 class="pb">15. A–Z glossary</h2><dl class="cols">' +
    "".join(f"<dt>{t}</dt><dd>{d}</dd>" for t, d in gl) + "</dl>")

# ---------------------------------------------------------------- 16
add("""
<h2 class="pb">16. High-yield points for the examinations</h2>
<div class="tip"><b>About the examinations.</b> The <b>Membership in Orthodontics (MOrth)</b> of the UK Royal Surgical Colleges
is sat at the end of specialty training; the <b>Intercollegiate Specialty Fellowship Examination (ISFE) in Orthodontics</b>
(sometimes called FOrth / FDS Orth) is the consultant-level examination. Formats (written papers/SBAs, case presentations,
OSCE-style and structured clinical reasoning components) are revised periodically — always check the current
regulations and blueprint published by the Colleges. Diagnosis runs through every component.</div>
<ol>
<li><b>Always start with the patient's concerns</b> and finish with consent — examiners reward a patient-centred structure.</li>
<li><b>Describe in three planes</b> (AP, vertical, transverse) for skeletal, dental and soft tissues — never only the occlusion.</li>
<li>Know the <b>BSI incisor classification wording exactly</b>, and Angle's molar definitions.</li>
<li>Know <b>Eastman norms</b> (SNA 81±3, SNB 78±3, ANB 3±2, SN–MxP 8±3, UIMxP 109±6, LIMP 93±6, II 135±10, MMPA 27±4, LAFH 55±2%),
 the <b>Eastman correction</b>, and the <b>120 − MMPA</b> rule.</li>
<li>Know the <b>limitations</b> of each tool: ANB (N position, rotation of the jaws), Wits (occlusal plane), Angle (AP only),
 IOTN (need not complexity; single worst feature), PAR (outcome not need; weighting system), cephalometry (errors, mean values).</li>
<li><b>IOTN:</b> learn the MOCDO hierarchy and the cut-offs for overjet (3.5 / 6 / 9 mm), reverse overjet (1 / 3.5 mm),
 contact point displacement (1 / 2 / 4 mm), open bite (1 / 2 / 4 mm) and crossbite displacement (1 / 2 mm).</li>
<li><b>PAR:</b> UK weightings 1, 1, 6, 2, 4; 30% and 22-point thresholds.</li>
<li><b>ICON:</b> weightings 7, 5, 5, 4, 3; need &gt; 43; acceptable outcome &lt; 31.</li>
<li><b>Ectopic canines:</b> palpation, parallax (SLOB), CBCT indications, interceptive extraction evidence and its limits,
 resorption of laterals.</li>
<li><b>Growth:</b> CVM stages, timing of functional appliances (around the pubertal growth spurt), Class III growth unpredictability.</li>
<li><b>Radiographs:</b> justify every exposure (selection criteria, IR(ME)R), know what each view shows and the CBCT indications.</li>
<li><b>Evidence base:</b> be ready to quote key systematic reviews and trials (e.g. Cochrane reviews on Class II treatment timing,
 crossbite treatment, retention) and to grade the quality of evidence.</li>
<li><b>Diagnostic summary</b> should be fluent and in a fixed order — practise it aloud with each case.</li>
</ol>

<h3>Common viva / SBA questions on diagnosis</h3>
<ul>
<li>Define the incisor relationships; what is a Class II div 2 and why does it have a deep overbite?</li>
<li>What is a displacement and why is it important with a unilateral crossbite?</li>
<li>How do you assess the AP skeletal relationship clinically and radiographically? What are the limitations of ANB?</li>
<li>When would you take a lateral cephalogram? A CBCT?</li>
<li>How do you localise an unerupted canine? Explain parallax.</li>
<li>What are the components of IOTN? What is MOCDO? What is the difference between need, complexity and outcome indices?</li>
<li>What indicates a favourable prognosis in a Class III malocclusion?</li>
<li>What are the features of a digit-sucking habit? Of a skeletal open bite?</li>
<li>How do you estimate growth status?</li>
<li>How do you plan space? How much space is needed to retract the incisors 2 mm?</li>
</ul>

<h3>Key references (for further reading)</h3>
<ul class="small">
<li>Mitchell L. <i>An Introduction to Orthodontics</i>. Oxford University Press (latest edition).</li>
<li>Cobourne MT, DiBiase AT. <i>Handbook of Orthodontics</i>. Elsevier (latest edition).</li>
<li>Proffit WR, Fields HW, Larson BE, Sarver DM. <i>Contemporary Orthodontics</i>. Elsevier (latest edition).</li>
<li>Jacobson A, Jacobson RL. <i>Radiographic Cephalometry</i>. Quintessence.</li>
<li>Brook PH, Shaw WC. The development of an index of orthodontic treatment priority. <i>Eur J Orthod</i> 1989;11:309–320.</li>
<li>Richmond S, et al. The development of the PAR Index. <i>Eur J Orthod</i> 1992;14:125–139.</li>
<li>Daniels C, Richmond S. The development of the Index of Complexity, Outcome and Need (ICON). <i>J Orthod</i> 2000;27:149–162.</li>
<li>Andrews LF. The six keys to normal occlusion. <i>Am J Orthod</i> 1972;62:296–309.</li>
<li>Baccetti T, Franchi L, McNamara JA. The cervical vertebral maturation (CVM) method. <i>Semin Orthod</i> 2005;11:119–129.</li>
<li>Ericson S, Kurol J. Early treatment of palatally erupting maxillary canines by extraction of the primary canines. <i>Eur J Orthod</i> 1988;10:283–295.</li>
<li>Little RM. The irregularity index. <i>Am J Orthod</i> 1975;68:554–563.</li>
<li>Kirschen RH, O'Higgins EA, Lee RT. The Royal London Space Planning. <i>Am J Orthod Dentofacial Orthop</i> 2000;118:448–455.</li>
<li>British Orthodontic Society. <i>Orthodontic Radiographs: Guidelines</i> (Isaacson et al., current edition).</li>
</ul>
""")

html = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<title>Orthodontic Diagnosis — Study Guide</title><style>{CSS}</style></head><body>
{''.join(H)}
</body></html>"""
Path("orthodontic_diagnosis_guide.html").write_text(html, encoding="utf-8")
print("written")
