---
name: edit
description: Einen Edit oder Clip nach einem Vorlage-VIDEO nachbauen ("1:1", "so wie in dem Video", "im Stil von", "aber mit unserem Auto"), egal wie die Vorlage gemacht ist: 3D-Welt, Spielgrafik, gefilmt, Comic, Linienzeichnung. Load before recreating any reference video or building a beat-synced edit.
---
# Rebuilding a video edit

Every reference looks different. How the last one was built says nothing about this one: a blueprint edit needs glowing lines, a cartoon needs flat shapes, a game or filmed edit needs real 3D worlds with light. **So the order is always: measure, then you know the style, then build.** Do not pick a kit, copy a kit file or plan scenes before `VideoMeasure` has answered.

## 1. Measure
1. `VideoMeasure(vorlage, bis)`. `bis` = where the wanted part ends (the user does not want an outro). It takes some minutes. The answer names the STYLE and contains the finished code for exactly this video plus the instructions of the one kit that fits. All numbers in it are measured: take them over, never guess or "improve" them.
2. Look at the pictures it returns yourself. Say in one sentence what a stranger would see ("a figure looks into the camera in nine different game worlds and sways to the beat"). Your result must fit the same sentence, only with the new main object. If the code or the kit contradicts what you see, trust the picture and tell the user.

**Improving an edit that already exists** (`index.html` and the reference lie in the folder): your FIRST call is `VideoCompare("index.html", "vorlage.mp4")`. Change what it names, compare again, then `VideoRecord`.

## 2. What stays, what changes
- **Stays:** song, length, every cut, rhythm, light and colors, the kind of places, how big the main object is and which way it looks, the style of the captions.
- **Changes:** what the user wants (other main object, other names). Never rebuild watermarks, account names or the TikTok logo.
- **Carry over the idea, not the body.** The new object does the same thing in its own way. A car does not walk or nod, it drives and steers on the beat, its headlights are the eyes. A bottle tilts, a phone lights up. Captions get names that belong to the new object, brackets and colors stay as they are.
- Two main objects from the user: let them take turns, scene by scene.
- What is unclear and changes the result a lot (which of several cars, which name): ask with AskUser once, before building.

## 3. Real 3D models
Never fake a car with a few pictures from different angles: the camera could not move. Convert the real model (CPU only, does not disturb the graphics card):
```powershell
& "PATH\blender.exe" -b -P modell_export.py -- "car.blend" auto.js --liste --dazu "source.dae"      # shows all parts of both files with their group, never search the file itself
& "PATH\blender.exe" -b -P modell_export.py -- "car.blend" auto.js --ohne "plate|secret" --dazu "source.dae" --dazu-nur "engine_i4$|transmission_i4$|exhaust$|strut_F$|axle_R$"
```
The front of a vehicle is found by itself (line VORN), do not calculate it. Result: `window.MODELL_AUTO`, front at +x, ground y = 0, middle at 0, meters. Groups: koerper, glas, licht, rad, fahrwerk (engine, axles, exhaust: only visible when lifted or in x-ray). If the main file has no engine, take it from a second file with `--dazu`.
Several models: one file each, `passat.js` becomes `window.MODELL_PASSAT`. `modell_export.py` and the kit files are put into the project by `VideoMeasure`. Look for `.blend .glb .fbx .dae .obj` in the folder first. The file with the plain car (studio, source) is better than a finished film scene.

**Logo.** Never draw a logo from memory. Get a clean black and white picture (`ReferenceImages`), then `ImageTrace(bild, "logo.js")`. Result: `window.LOGO = [{ aussen, loecher }]`, height 1.

## 4. Build and check
(For a realistic film with `film.py` follow the order in `echt.md` instead.)
1. Write `index.html` from the measured code, then `VideoCompare("index.html")`: a measured score, what is missing with line numbers, and picture pairs (left yours, right the reference). Fix several points at once, compare again. Stop when nothing is left or two rounds bring no change.
2. `Screenshot(url: "index.html", zeiten: "1.2,4,7")` for the scenes you have not seen yet.
3. **Before recording, look like a stranger** and answer honestly: Is it at first glance the same kind of video as the reference? Can each scene be told apart from the others? Is the main object big, complete and looking the right way? Is anything broken: floating, cut off, inside a wall, an empty plain? A picture that looks wrong is wrong, even with a good score. Fix it first.
4. `VideoRecord(url: "index.html", ziel: "edit.mp4", breite, hoehe, fps: 30, musik: "vorlage.mp4")` with the size from the code, takes some minutes. Then `VideoView` once.
5. Tell the user the measured score and honestly what still differs.

## 5. The kits
`VideoMeasure` chooses. After a long conversation you can read the instructions again (Read, in the folder of this skill):
| Style of the reference | Kit | Instructions |
|---|---|---|
| real depth, light and shadow, result should look REAL: photo skies, real materials (Blender, about 1 min rendering per second of film) | `film.py` with `FilmRender` | `echt.md` |
| real depth, light and shadow, result may look like a game (browser graphics, fast) | `weltfilm.js` | `welten.md` |
| thin glowing lines on a dark ground: blueprint, technical, neon | `raumfilm.js` | `linien.md` |
| flat drawing: cartoon, comic, paper, motion graphics | `flachfilm.js` | `flach.md` |
For 3D references the user decides between the first two: `VideoMeasure(vorlage, bis, look: "echt")` or `look: "spiel"`. If the user said "realistic" or "like real", it is `echt`.
Never mix them: cartoon rays behind a 3D world or a comic car in a filmed street look wrong at once.
