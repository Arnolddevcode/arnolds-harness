---
name: edit
description: Einen Edit oder Clip nach einem Vorlage-VIDEO nachbauen ("1:1", "so wie in dem Video", "aber mit anderem Auto"), dazu Edits mit Kamerafahrt im Blaupausen-, Technik- oder Neon-Look auf Musik. Load before recreating any reference video or building a beat-synced edit with a moving camera.
---
# Rebuilding a video edit

Good edits are almost never slides. They are ONE three-dimensional space with a camera that travels through it, and hard cuts on the bass. If you build flat pictures that appear one after the other, the result is wrong, no matter how clean it looks. So: measure the reference, build a space, let the camera travel, and trust the measured score.

**Improving an edit that already exists** (`index.html` and the reference video lie in the folder): your FIRST call is `VideoCompare("index.html", "vorlage.mp4")`. It names the wrong lines by number and gives finished code for what is missing. Change exactly that, then `VideoCompare` again, then `VideoRecord`. Do not redraw anything by hand from pictures.

## 1. Measure, then write the build list
1. `VideoMeasure(vorlage, bis)`. `bis` = where the wanted part ends (user does not want the outro). It takes some minutes and returns: cuts, camera rides, bass hits, and for every moment ALL objects, lines and texts with their boxes in the picture. Do not measure again yourself.
2. Write `bauliste.md` from it. This list decides the result: with a complete list you build everything, without it half is missing. One section per shot (cut to cut). Number every thing, every kind of line and every text, also the small dim ones: `7. dimension line "LENGTH 4570" above the side drawing | from 5.5 s | box .27 .06 .77 .09`. Below it, also as numbered items, the camera: at 4 to 8 moments, which object fills which box, seen from where; and every turn of the main object. Where the measurement says the picture moves, the camera is NOT still, whatever the description says. 10 to 20 items per shot. Headings exactly like `## SHOT 3 - 10.27 to 10.93 s`, items `1. ...`, so that item 2 of shot 3 has the number 3.2.
3. **Take the measured numbers, never guess.** Behind most items stands `MEASURED: appears 6.98 s, gone 9.15 s`: that is `ab` and `bis`, exact to a frame, write both into the list. `leaves with the camera` = no `bis`, it hangs on a wall. The section MEASURED PATHS says which box a thing fills at which second of a ride: these are your `R.sicht` lines. What is missing you measure yourself with `VideoRechnen`: write a formula, measure, calculate, check with a second measurement. Examples: speed of a turn from the width of the body, camera height from `V.ellipse(...).vonOben`, the same call with `M` instead of `V` shows how far your page is off.
4. **Where does it hang?** A camera ride of more than one second means: ONE room. Write the place behind every item: left wall front, left wall back, back wall, floor, middle (only the main object), or picture (glued to the screen). What leaves the picture during a ride is not faded out, it hangs on the wall the camera leaves. Two things never have the same place: a logo in the middle of the room ends up inside the car.
5. The section MAIN OBJECT OVER TIME says from which side the car is seen and in which state. Copy it into the list shot by shot, it is built like this:
   - `outline drawing` = not the model yet, but `modell.zeichnung('vorn' | 'seite' | 'hinten')` drawn on a wall the camera looks at
   - `BODY LIFTED OFF` = `hoch: 1.1 * stufe(t, start, .8)` in `ding.stellen`: the body floats above engine and wheels; back to 0 where it is complete again
   - `see-through` = `durchsicht: 1`, engine visible inside
   - `TURNS` = one smooth line `dreh: blick(t, '7.5 seite | 8.6 schraeg hinten | 9.4 seite')` in `ding.stellen` with measured times, fast swings are fine if the reference has them. The camera stays on `seite` meanwhile. Never turn with `stufe` or with plain numbers: that turns the wrong way
6. Replace only what the user wants differently (other product, other logo, no watermark). Cut times, sizes, amount of detail and light stay. Look up every technical value on the web, use one consistent version of the product. Slogans and names must belong to this brand.

## 2. Set up
```powershell
Copy-Item "SKILLORDNER\raumfilm.js","SKILLORDNER\three.min.js","SKILLORDNER\modell_export.py" .
```
Do not read `raumfilm.js`, it is long and costs time. Everything you need is in the example and the table below.

**3D model.** Never fake a car with a few pictures from different angles: the camera could not move. Convert the real model (CPU only, does not disturb the graphics card):
```powershell
& "PATH\blender.exe" -b -P modell_export.py -- "car.blend" auto.js --liste --dazu "source.dae"      # shows all parts of both files with their group, never search the file itself
& "PATH\blender.exe" -b -P modell_export.py -- "car.blend" auto.js --ohne "plate|secret" --dazu "source.dae" --dazu-nur "engine_i4$|transmission_i4$|exhaust$|strut_F$|axle_R$"
```
The front of a vehicle is found by itself (line VORN), do not calculate it. Result: `window.MODELL_AUTO`, front at +x, ground y = 0, middle at 0, meters. Groups: koerper, glas, licht, rad, fahrwerk (engine, axles, exhaust: only visible when lifted or in x-ray). If the main file has no engine, take it from a second file with `--dazu`.

**Logo.** Never draw a logo from memory. Get a clean black and white picture (`ReferenceImages`), then `ImageTrace(bild, "logo.js")`. Result: `window.LOGO = [{ aussen, loecher }]`, height 1.

**Which kit?** If the analysis contains `LAYERS MEASURED` (colorful, flat, comic, motion design), build with `flachfilm.js`: copy the code from the analysis, every number in it was measured. You only decide WHAT is drawn: replace `HAUPTDING` and `WAS1`, `WAS2`. One `F.umkreist` is ONE thing for the whole video, never several that appear and disappear. Color per time comes from `F.farbwelt`. Extra texts: `F.text('...', { kasten: [l, t, r, b], ab, bis })`. Never rebuild watermarks, account names or the TikTok logo of the reference. Everything below about rooms, `R.` calls and line drawings is for the dark line look (`raumfilm.js`) and does not apply then.

**The room.** If the analysis contains `ROOM CALCULATED`, copy that code exactly: `R.raum({ breite, tiefe, dreh })`, `raum.platz('links', { x, y, breite, bis })` for every drawing and `R.kamera([...])` for the ride. Walls, places, sizes and camera were computed from the reference. What appears first in a `platz` is scaled to that width and centered by itself, so draw it without `gross` or `ort`; dimension lines and texts come later and sit around it in the same scale. Front, rear and side drawing: take the view the code names.

**Stages.** Never write the whole film at once. `VideoMeasure` gives you a plan: first the main object in 3D with its turn and the camera for the whole film, then scene after scene, polishing last. `VideoCompare("index.html")` always shows only the current stage and tells you when the next one starts. Work only on that stage, one change, then compare again. If it says that a finished stage got worse, take your last change back.

**Drawings, charts, arrows, labels, data sheets.** Never invent them. Pick the second at which the sheet is complete and call `ImageParts("vorlage.mp4", zeit: 9.9, ziel: "blatt1.js")`, one file per sheet, main object and watermark in `ohne`. Then `const E = R.ebene(9.9); R.linien(E, BLATT1.punkte('L3'), { nr: '2.12', ab: 9.6, bis: 12.2 })` and for every text `R.text(E, 'YOUR TEXT', { kasten: BLATT1.teil('T2').kasten, ... })`: the measured box gives position and size. `ImageDepth("vorlage.mp4", zeit: 9.9, objekte)` tells you which things lie in front of each other and where the floor starts. A still picture (photo, drawing, comic) that needs a gentle camera move: `BLATT1.film(svg, { dauer: 3, x: .06, nah: .05 })`.

## 3. Structure of the page
The example shows a CHAIR. Take over the technique, never its texts, times or numbers.
```html
<!doctype html><html><head><meta charset="utf-8"></head><body>
<script src="three.min.js"></script><script src="raumfilm.js"></script><script src="auto.js"></script><script src="logo.js"></script><script>
const R = new Raumfilm({ breite: 1080, hoehe: 1080, dauer: 10, schnitte: [4, 8] });      // aspect ratio like the reference, cuts exactly from VideoMeasure
const ding = R.modell(MODELL_AUTO), seite = ding.zeichnung('seite'), front = ding.zeichnung('vorn');

// The room: every thing gets its own place. links(-1 front .. 1 back corner, height), hinten(-1 left .. 1 right, height)
const raum = R.raum({ ab: 1.4 }), emblem = raum.links(-.6, 2.6, { gross: 1.3 }), riss = raum.links(.45, 2.2), wand = raum.hinten(-.1, 3);
LOGO.forEach(f => [f.aussen, ...f.loecher].forEach((p, i) => R.linien(emblem, zu(p), { nr: '1.1', ab: i * .1, d: .4, reihe: true, funke: 80, breite: 3 })));     // nr = shot.item in bauliste.md
R.linien(riss, front.umriss, { nr: '1.2', ab: .9, d: .6, reihe: true, funke: 90, breite: 3.4 }); R.linien(riss, front.innen, { ab: 1.3, d: .6, breite: 2, versatz: .6 });
R.linien(wand, seite.umriss, { nr: '1.3', ab: 1.8, d: .7, reihe: true, funke: 90, breite: 3.4 }); R.linien(wand, seite.innen, { ab: 2.2, d: .8, breite: 2, versatz: .6 });
const teller = R.teller(raum.mitte, 3.8, { nr: '1.4', ab: 2 }); R.immer(t => { teller.rotation.y = ding.an.rotation.y; });

// The model: one function says for every moment how it stands
ding.stellen(t => ({ an: t > 2.6, abOben: stufe(t, 2.6, .5), dreh: blick(t, '4.6 seite | 6.4 schraeg hinten | 7.6 seite'), blitz: t >= 4 ? 1.4 * Math.exp(-(t - 4) * 9) : 0 }));

// Things you measured in the PICTURE: a picture plane. Coordinates are the measured boxes, 0 0 = left top, 1 1 = right bottom
const blatt = R.ebene(6, { tief: 1 });                                // fills the picture exactly at second 6, 1 m behind the middle, so the model covers it
R.text(blatt, 'OAK CHAIR', { nr: '2.1', kasten: [.2, .14, .8, .26], art: 'titel', ab: 4, d: 0, bis: 7 });      // kasten = the measured box, the text fills it exactly
const vorne = R.ebene(6, { vorn: true }); R.mass(vorne, [.2, .8], [.8, .8], 'SEAT 460', { nr: '2.2', ab: 4.7 });
R.text(R.schirm(), '@name', { kasten: [.8, .9, .96, .93], ab: 0, bleibt: true });     // schirm = glued to the picture, for watermarks and frames

// The camera: say what fills which box of the picture. The kit calculates position and distance. Never guess camera coordinates.
// time | name | left top right bottom | side angle, height angle
R.sicht(`
0    | emblem | .2 .15 .8 .75
.8   | emblem | .24 .18 .74 .68
1.8  | riss   | .3 .25 .7 .65
2.9  | wand   | .3 .15 .85 .35 | -20 6
4    | ding   | .2 .4 .8 .65   | seite 14`, { emblem, riss, wand, ding }, { nr: '1.5' });
R.sicht(`
4    | ding   | .02 .35 .98 .75 | seite 12
4.25 | ding   | .14 .42 .86 .68 | seite 14
8    | ding   | .12 .42 .88 .7  | seite 15`, { ding }, { nr: ['2.3', '2.4'] });                     // on the cut too close, snaps back in 0.25 s, then drifts
R.sicht(`8 | ding | .1 .5 .9 .8 | vorn 3\n10 | ding | .15 .52 .85 .78 | vorn 3`, { ding }, { nr: '3.1' });
R.start();                                                             // always last
</script></body></html>
```

## 4. Parts
| Call | What it does |
|---|---|
| `R.raum({ ab })` | a finished room with dim edges. Places: `raum.links(p, height, { gross })`, `raum.rechts(p, height)` with p from -1 (front) to 1 (corner), `raum.hinten(p, height)` from -1 (left) to 1 (right), `raum.boden`, `raum.mitte` (for the main object and the turntable). Everything seen in a ride gets one of these places |
| `blick(t, '7.5 seite \| 8.6 schraeg hinten \| 9.4 seite')` | smooth turn of the model in words, for `dreh`. The direction is always right |
| `weg(t, '4.6 1.1 \| 6.4 1.1 \| 7 0')` | any value moving smoothly through points, for `hoch`, `durchsicht`, positions. Use this instead of chains of `t < ... ? ... : stufe(...)` |
| `R.ort({ ort, dreh, gross, in, vorn })` | a place in the room, dreh in degrees around y or [x, y, z]. Everything is drawn into a place, in its own x/y plane. `vorn: true` = in front of the model, otherwise the model covers it |
| `R.linien(place, paths, { ab, d, bis, breite, reihe, funke, strich, versatz })` | lines that draw themselves. A path is a list of points. `reihe: true` = one pen after the other, `funke` = bright tip, `strich: .1` = dashed. Brightness of single paths: `{ p: points, g: .6 }` |
| `kreis(x, y, r, from, to)`, `kasten(x, y, w, h)`, `pfeil(x, y, degrees)`, `zu(points)`, `amBoden(points)` | shapes as points: circle or arc, box, arrow head, closed, laid on the floor |
| `R.flaeche(place, points, { muster, loecher, ab, bis })` | filled shape that flashes when it appears. muster: voll, verlauf, schraffur, punkte |
| `R.text(place, text, { kasten, art, sperr, ab, d, bis })` or with `h, ort, buendig` | types itself. On a picture plane give `kasten: [left, top, right, bottom]` as measured, never calculate letter widths. art: schmal (technical), titel (heavy), zahl (slanted). h = letter height in meters. buendig: links, mitte, rechts |
| `R.motor(E, { kasten, bauart, zylinder, wert, ab, bis })` | engine cutaway that really runs: pistons, rods, crank, valves, ignition. bauart: 'reihe' (inline), 'v' (+ winkel), 'boxer'. Never trace or draw an engine yourself. texte: false = no labels |
| `R.ring(E, { kasten, ab, d, start, striche, text, zeiger })` | measuring ring that draws itself around a detail: tick marks shoot out behind the pen, caption types itself below. start in degrees: 0 right, 90 below, 225 upper left. zeiger: [x, y] = leader line from the ring to there |
| `R.zoom([[t, left, top, right, bottom], ...])` | fast zoom of the whole picture into a detail or out of it: which part fills the picture at that second. Looks like a cut in the measurement, is none |
| `R.rueckspulen({ ab, d, in: LOGO, von, nach, bis })` | ending that loops: the picture dives into the logo, everything around it un-draws itself, then the film runs backwards to its first picture. The logo must be drawn at the start and at the end. Draw nothing after `ab` |
| `R.zeit([[17.05, 0]])` | film time: from there the film starts again. Several points = also backwards or slower |
| `R.klappen(E, { kasten, reihen, spalten, wert })`, `R.kennlinie(E, { kasten, wert, kurve, achsen })`, `R.segmente(E, { kasten, zahl, wert, texte })` | throttle plates that open, curve with a travelling dot, segmented bar that fills. `wert: [[9.6, 25], [10.2, 50]]` = percent from that second on, the same list for all of them |
| `R.zahl(place, value, { ab, bis, format })`, `R.mass(place, a, b, name, { ab, bis })` | counting number, dimension line with arrows |
| `R.teller(place, radius, { ab })` | turntable with degree scale. Turn it together with the model |
| `R.licht(place, [x, y, z], { px, ab, bis, staerke })` | glowing point, headlight |
| `R.modell(DATA)` → `.stellen(t => ({ an, ort, dreh, hoch, abOben, abVorn, blitz, durchsicht, linie, alpha, sonne }))` | the model as glowing line drawing. hoch = body lifted above the chassis, abOben / abVorn 0..1 = appears from the top / from the front, blitz = white fill (1.5 = pure white), durchsicht 0..1 = x-ray with engine, sonne = light on the front, alpha = fade |
| `modell.zeichnung('seite' \| 'vorn' \| 'hinten' \| 'oben')` | `{ umriss, innen }`: real drawings of the model for walls and data sheets |
| `modell.davor`, `modell.mitte` | places that turn with the model, in front of it and behind it: for dimension lines on the car |
| ``R.sicht(`time \| name \| left top right bottom \| side height` , { name })`` | the camera, one ride per shot, one line per point (0.4 to 1.5 s apart). name = the model or a place with drawings. The box is where it shall appear in the picture. For the model write the view as a word: `seite`, `vorn`, `hinten`, `schraeg vorn` (= front three-quarter), `schraeg hinten` (= rear three-quarter), then the height in degrees from above (`hinten 10`). In degrees: 0 = side view, front to the right; 90 = front; -90 = rear. For a place (wall, drawing): 0 = straight in front of it |
| `R.schirm()` | picture plane that stays glued to the picture while the camera moves: watermark, frame |
| `R.ebene(t, { tief, vorn })` | picture plane that fills the picture at second t. Everything inside uses picture coordinates 0 to 1 and sizes as part of the picture height. For titles, data sheets, numbers, labels. During a ride through a calculated room everything in it sticks by itself to the wall or floor seen there (`frei: true` turns that off). tief: 1 = behind the model, `vorn: true` = in front |
| ``R.kamera(`time \| x y z \| target x y z` )`` | only if you really need fixed coordinates. A model 4.7 m long fits from 13 m away |
| `R.puls = [times]`, `R.hell = t => 1`, `R.weiss = t => 0`, `R.immer(t => {})` | small push of the camera on the beat, brightness of the whole picture, white screen, own code |
| `stufe(t, start, length, 'weich' \| 'raus' \| 'rein')`, `stoss(t, [times], strength)` | 0 to 1 over time, hit that fades out |

**Exactly how it works** (so that you never have to look into raumfilm.js):
- `nr: '3.2'` on every call = item 2 of shot 3 in bauliste.md, several: `nr: ['3.2', '3.4']`. For things without a call of their own (turn, cut, flash): `R.erledigt('3.7')`. The tools then tell you which items are still missing.
- The room: x = right in the side view and front of the car, y = up, z = towards the camera of the side view. A place without `dreh` faces the side view, `dreh: 90` faces the front view, `dreh: -90` the rear view. A drawing is only visible if the camera looks at its front: a drawing on the left wall needs the camera in front of that wall.
- Every drawing call takes the same time options: `ab` start, `d` seconds until fully drawn, `bis` end (without `bis` it ends with its scene: at the next hard cut where a new `R.sicht` table begins. `bleibt: true` keeps it until the end of the film. So: one `R.sicht` table per scene, and scenes clean up after themselves), `aus` fade out (0.15), `staerke` brightness 0 to 1 or `t => value`.
- `R.ort()` without options is the middle of the room on the floor, its plane stands upright and faces the camera. `R.ort({ in: other, ort: [x, y, z] })` is relative to the other place.
- On the floor: `R.linien(R.ort(), amBoden(kreis(0, 0, 2.6)), {...})`. For several: `[amBoden(a), amBoden(b)]`.
- `R.teller` returns a place: draw more on it, turn it with `.rotation.y` (radians).
- On a picture plane (`R.ebene`) ALL calls use picture coordinates: `linien`, `flaeche`, `text`, `mass`, `licht`, also `kreis` and `kasten`: a frame is `R.linien(blatt, kasten(.03, .03, .94, .94), {...})`, a ring `kreis(.3, .4, .12)`. Text sizes: title .1 to .17, medium .03 to .05, small .014 to .02.
- Logo or drawing on a picture plane: `const p = R.ort({ in: blatt, ort: [.25, .3], gross: .2 }); LOGO.forEach(f => R.linien(p, [f.aussen, ...f.loecher].map(zu), {...}))`, gross = height as part of the picture. A drawing of the model has meters: gross = wanted width / 4.7.
- Text that changes on the beat: one `R.text` per value, `bis` of the first = `ab` of the next.
- `R.mass(place, [x1, y1], [x2, y2], 'TEXT', {...})` draws line, arrows, end marks and the text. Vertical lines work the same way.
- `ding.stellen` may return: an, ort [x, y, z], dreh (degrees), hoch (meters), abOben, abVorn (0 to 1), blitz, durchsicht, linie, ton via modell, alpha, sonne, deck. Everything left out keeps its normal value. `sonne` (headlight flare) and `blitz` (white fill) are short hits, never a constant value: `sonne: stoss(t, [12.2], .8, 4)`.

## 5. What makes it look like the original
- **Few camera points.** One per thing, 0.8 to 1.5 s apart. Points every 0.3 s with different boxes make the picture jerk back and forth.
- **The camera is never dead.** Inside every shot it drifts at least a little. Between two objects it travels, it does not cut, unless the reference cuts.
- **Hard hits on the bass:** cut exactly at the measured time, camera starts too close and snaps back within 0.25 s, white flash that fades in 0.4 s, new text on every bass hit.
- **Dark before the hit:** `R.hell = t => t < 5 ? 1 - .35 * stufe(t, 3.5, 1) : 1` makes the flash stronger.
- **Dense:** the reference has dimension lines, small texts, ticks, dashed helper lines, axes. Count them in the reference and build as many. Small things are dim (g .5 to .7), main things bright.
- **Loop:** if the reference ends as it starts, the last camera point and the first show the same picture.

## 6. Build in portions, check by measuring
1. Do not write everything at once, items get lost. Write the page with shots 1 to 3, check, then add the next 3 shots, check, and so on.
2. Check = `Screenshot(url: "index.html", zeiten: "3.3,7.6,10.6")`. Each picture is exactly from that second, left yours, right the reference, with the measured difference and a list of what the reference shows there. Below it stand **BAULISTE** (items that are missing) and **MESSUNG** (drawn but never visible, cut off, on top of each other). Look at the picture pair first: a clean MESSUNG does not mean that it looks like the reference.
3. Repair towards the reference: the size and place come from the measured box, not from what is easiest. Never make a title smaller or move it away only to silence a message.
4. After every portion `VideoCompare(ergebnis: "index.html")`: the score and all numbers in about 30 seconds, WITHOUT recording. `bilder: true` adds five picture pairs, use it only once at the end, it takes minutes. Order of repair: ABZUG (jumps, jerking camera, things inside the main object, not faded out) first, then ZU VIEL IM BILD and FEHLT ODER SITZT WOANDERS with their line numbers and boxes, then the rest. Repeat until 7.5 or more and no ABZUG is left.
5. An item you really do not want: write "entfaellt: reason" behind it in bauliste.md and tell the user. Never drop anything silently.
6. Only then record: `VideoRecord(url: "index.html", ziel: "edit.mp4", breite: 1080, hoehe: 1080, fps: 30, musik: "vorlage.mp4")`, takes some minutes. Then tell the user the measured score and what still differs.
