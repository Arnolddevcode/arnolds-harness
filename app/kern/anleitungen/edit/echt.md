# Realistic film with Blender (echtfilm.py)

You write ONE short file, `film.py`. Light, places, roads, driving, wheels, headlights, fog and camera are finished parts. Never write Blender code (`bpy`) yourself and do not read `echtfilm.py`. A normal film.py has fewer than 40 lines.

```python
film(breite=1080, hoehe=1080, dauer=6, fps=30, schlag=(0.4, 0.5), musik="vorlage.mp4", einblenden=0.3, ausblenden=0.3)
BUS = ding("bus.glb", schild="LINE 7", farbe="#1b4fa8")
welt(0, 3, BUS, ort="stadt", neon=["#ff2a6d", "#05d9e8"], nass=True, zeit="nacht", ansicht="schraeg vorn", kasten=[.15, .3, .85, .92], wippen=dict(zeit=1, dreh=5, x=.05, phase=0), augen=[[0, "offen"], [1.5, "zu"], [1.7, "boese"]])
welt(3, 6, BUS, ort="wald", art="nadel", zeit="morgen", wetter="nebel", kasten=[.2, .3, .8, .9], lampen="#ffb000")
text([["LINE 7 ", "#ffffff"], ["[ NIGHT TOUR ]", "#ecd64a"]], kasten=[.02, .02, .6, .07], ab=0, bis=3, art="normal")
```

**`ding(file, ...)`** = main object, .blend .glb .gltf .fbx .obj. Front, size, wheels, headlights, paint and glass are found by themselves, missing wheels are built. `schild="TEXT"` license plate, `farbe` paint, `felgen` rim color, `gross` = height in meters for things without wheels, `vorn="y"` only if it shows its back. Two objects: two `ding`, alternate them. If the user names two plates, each car gets its own: `ding("a.blend", schild="⟪One⟫")`, `ding("b.blend", schild="@two")`, exactly as written, with all signs. Plates and names never go into the picture as extra text.

**`welt(from, to, ding, ...)`** = one scene, cut to cut:
| Option | Meaning |
|---|---|
| `ort` | place, see below. Its own knobs go directly into `welt(...)` |
| `ansicht` | vorn, schraeg vorn, seite, schraeg hinten, hinten; "links " in front of it for the other side |
| `kasten` | where the object stands in the picture [left, top, right, bottom], 0 to 1 |
| `zeit`, `wetter` | morgen mittag gold abend daemmerung nacht; klar nebel regen schnee |
| `licht=[x, y]` | where the sun or window is in the picture |
| `augen` | headlights as eyes: offen halb schmal zu wuetend boese traurig links rechts zwinkern, with times |
| `lampen` | color of the headlights, or "aus" |
| `wippen` | sway on the beat. Vehicles drive and steer, other things tilt |
| `tempo` m/s, `fahrt` ran weg links rechts hoch still | driving speed, camera move |
| `vorne=1.5`, `helligkeit=.3` | more light on the object, whole picture brighter |
| `stimmung`, `farbtreue=.32` | measured colors of the reference and how strongly they are used |
| `nah=1.5` | close-up, the object may reach beyond the picture |
| `blitz=.8` | white flash on the cut |

| Place | Knobs |
|---|---|
| `strasse` country road | ferne="berge" "huegel" "wald" None, haeuser, zaun, laternen, nass (True/False) |
| `stadt` | neon=[colors], hoch=26, nass |
| `dorf`, `berge` (schnee=True), `wueste` (felsen, staub) | |
| `wald` | art="nadel" "laub", dicht=1.0 |
| `feld` | gras="gold" "gruen", brand=True (burning land), baeume, ferne="berge" "huegel" |
| `raum` | wand= tapete putz beton holz ziegel fliesen, wandFarbe, boden, bodenFarbe, fenster=0..2, breite, tiefe, hoch, schmutz=0..1, lampe |
| `flur` | art="schule" (spinde="#406c80" lockers or None, tueren) or art="gelb" (endless yellow rooms) |
| `halle` garage | wand, licht="#dcebff", streifen, nass |
| `hoehle` | glut="#ff8a1c" lava or None, offen=True gorge or False cave, fels |
| `meer` | steg=True pier or False beach, laternen, wellen, inseln |
| `buehne` studio | licht=[colors] |

Captions: rebuild only what the reference shows as caption, one `text` per caption, with fitting names. No watermarks, no account names.

**Own things**, only if the reference needs them: `dazu=lambda S: (S.kasten(3.5, 4, 0, 1, 1, 2, S.stoff("holz")), S.modell("tree.glb", -4, 6))`. Meters: x right, y away from the viewer, z up; the object drives along x = 0, stay outside of -2 to 2. `S.kasten(x, y, z, w, d, h, m)`, `S.kugel(x, y, z, r, m)`, `S.rohr(a, b, r, m)`, `S.licht(x, y, z, watt, color)`, `S.stoff(holz beton putz ziegel fliesen metall lack glas matt, color)`, `S.stoff("matt", color, leucht=8)`.

## Work in this order
1. Write film.py completely.
2. `FilmRender(art: "probe")`: two pictures per scene, checked and scored. It unloads you for about a minute, so collect all corrections and change them at once. Unchanged scenes are not rendered again.
3. Look at every picture like a stranger: Is the place recognized at once? Is the object complete, big, well lit, front to the viewer? Are two scenes too similar? Fix it, probe again. Two or three rounds are normal.
4. Show the user the probe pictures with one sentence before the long run. Say how long it will take.
5. `FilmRender(art: "voll", ziel: "film.mp4")`. If the user writes in between, it stops, keeps all finished pictures, and you answer first. Then call it again.
6. Only text, colors or fades changed: `FilmRender(art: "fertig", ziel: "film.mp4")`, about one minute, no rendering.
7. `VideoView` once, then tell the user the result and what still differs.
Reports with FEHLER must be fixed (wheel wobbles, object leaves the picture). UNSICHER: check the picture, correct with the option it names.
