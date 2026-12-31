---
name: blender-clip
description: Kurzfilm, Animation oder Clip mit Blender als MP4 bauen (Figur laeuft, greift, springt; Kamerafahrt; Produkt- oder Fahrzeugfilm). Load before making any animated film, character animation or rendered clip with Blender.
---
# Animated clips with Blender

You write one Python script. `blender_film.py` has finished, tested parts: characters that really walk (feet stay on the ground), look, bend, grab and jump, camera moves, sets, preview and final render. Do not build characters or walk cycles yourself and do not set keyframes by hand.

**A car, product or other finished 3D model (.blend .glb .fbx .obj) in realistic places** (street, city at night, forest, desert, pier, garage, studio ...): do not build it here. Write `film.py` for the tool `FilmRender`, instructions in `SKILLORDNER\..\edit\echt.md` (Read it first). Real light, driving wheels and glowing headlights are finished there. This page is for characters and stories.

## 1. Plan (short, in your notes)
- **Story in one sentence** with a beginning, a turn and an end. For 10 s: 3 to 5 beats. Write a table: from second, to second, what happens, what the viewer should notice.
- **Every action needs time:** walking 1 body height per second, noticing something 0.4 to 0.6 s (head turns first, then the body), bending 0.7 s, grabbing 0.5 s, lifting 0.8 s, joy at least 1.5 s. After every important moment 0.3 s of rest. Something important never happens at the same time as something else important.
- **Camera:** the character fills at least half the picture height in the emotional moments. Start wider, come closer at the turning point, slightly back at the end. 2 to 4 positions, slow moves, always eye level of the character (its height times 0.8), never through objects. x right, y up, z towards the viewer. Characters act near z = 0, the camera stands at z = 3 to 6.
- **Light and color:** warm main light, cool counterpart, main character in a color that the background does not have.

## 2. Script
```python
ORDNER = r"SKILLORDNER"
exec(open(ORDNER + r"\blender_film.py", encoding="utf8").read())
import sys
film(10, fps=24, breite=1280, hoehe=720)                                 # first
raum(8, 6, 3.4, wand_farbe=0x6d8a86); tisch(-1.8, -2.3); regal(2.4, -2.75); kiste(3.1, -1.8, .5, dreh=12); lampe(-1.8, 2.1, -2)      # set, furniture at z < -1.5
brief = _klotz(.3, .04, .2, material('Brief', 0xf4ead6, 0, .7), .3); brief.location = B(-.6, .02, .3)      # B(x, y, z) for .location
f = Figur('mensch', 1.5, farbe=0xd9a441, hose=0x3b3f4a, haare=0x8a4a22, ort=(3.4, .3), blick=-90)      # 'mensch' (haut, haare, hose) or 'roboter' (akzent); blick 0 = to the viewer, 90 = right, -90 = left
f.geht(.3, 3.0, (.05, .3))                                               # from, to, target (x, z); stop 0.6 m before an object
f.schaut(1.4, brief)                                                     # look at a point, object or other character
f.beugt(3.4, 4.2, 48, .62).greift(4.2, brief).beugt(4.7, 5.5, 0, 0)       # beugt(t0, t1, degrees forward, knees 0..1); grab with both hands (holds until bis=...); stand up
f.dreht(5.4, 6.0, -10).freut(7.2, 9.4)                                   # turn to the viewer, read, then joy
f.fertig()                                                               # calculates the character: after ALL its commands, once
kamera_fahrt([(0, (.8, 1.4, 5.6), (1.6, .8, 0), 32), (3.0, (-.2, 1.3, 4.6), (-.1, .75, .2), 38), (5.5, (0, 1.2, 3.3), (0, 1.05, .3), 45), (10, (.1, 1.25, 4.1), (0, .95, .2), 38)], fokus=f)      # (second, position, looks at, focal length in mm)
film_rendern(sys.argv[-1], vorschau='vorschau' in sys.argv[-1])          # last
```
More commands of a character: `.winkt(t0, t1, seite=1)`, `.zeigt(t0, t1, (x, y, z))`, `.springt(t0, t1, height)`, `.hand(seite, t0, t1, target)`, `.dreht(t0, t1, degrees)`, `.geht` as often as you like. Two characters: two `Figur` with different names; they can look at each other. When they meet, their targets are at least 0.9 m apart (1.2 m if both raise their arms); objects that move past stay behind them or at least 1.5 m in front of the camera. `wo(t)` = position of the body.

| Part | Use |
|---|---|
| `bewege(obj, ort=[(t, (x, y, z)), ...], dreh=[(t, (degrees x, y, z)), ...], skala=[(t, value), ...], kurve)` | moves any object. Curve: weich, raus, rein, hoch, feder, linear. `backen(obj, ort=lambda t: ...)` for formulas |
| `huepfen(obj, [(t, x, z), ...], hoehe, radius)` | ball or thing that jumps, with squash and stretch |
| `leuchten_spur(material, [(t, strength)])`, `licht_spur(light, [(t, watt)])` | glow and light over time |
| `raum(b, t, h, wand_farbe, boden_farbe, fenster)`, `tisch`, `regal`, `kiste`, `lampe` | inside |
| `draussen(b, wiese, himmel_farbe, baeume)` | meadow with hills, trees, clouds, sun. Free middle: x -5 to 5, z -5 to 6 |
| `fassade`, `hochhaus`, `nasser_boden`, `neon`, `sportwagen()`, `himmel`, `licht(color, watt, x, y, z, size, target)`, `material(name, color, metal, roughness, coat, leuchten=)`, `kasten(b, h, t, x, y, z, mat)`, `_kugel(r, mat)`, `_klotz(b, h, t, mat, round)`, `haut`, `rohr`, `drehkoerper` | street, car and basic shapes, same as in the skill nachbau. `g, m = sportwagen()`; move the car with `bewege(g, ...)` |

Anything the story needs and that is not in the list you build from basic shapes: 5 to 15 parts, rounded edges, own color.

## 3. Render and check
1. Preview first, always through the tool Entladen (load it with ToolSearch "entladen"; Blender needs the graphics card for itself, PowerShell is blocked for this): `& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" -b --factory-startup -P film.py -- "$PWD\vorschau.mp4"` (check the path with Test-Path). It takes about half a minute.
2. `VideoView("vorschau.mp4")`, then every important moment closely with von, bis, zahl 8. Ask: Do I understand the story without words? Do the hands touch the object? Is the character ever cut off, too small, hidden by furniture or turned away in the emotional moment? Does it stand IN something?
3. Collect ALL corrections, change the script, new preview. At least 2 rounds.
4. Final: same command with `"$PWD\film.mp4"` (about 1 s per frame). Check it with VideoView. Tell the user what happens in the clip and where it is.
