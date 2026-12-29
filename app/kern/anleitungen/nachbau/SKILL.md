---
name: nachbau
description: Ein Bild, Foto oder Screenshot nachbauen (Referenzbild, Vorlage, "1:1", "so wie auf dem Bild") in HTML, Three.js oder Blender. Load before recreating any reference image in HTML, 3D or Blender.
---
# Recreating a reference image

You see well but you misjudge your own result. So: MEASURE with the tools, calculate the camera, use the ready-made parts, and trust the measured score, not your feeling.
Never embed or load the reference picture itself in the result. That is not a recreation. Its shapes come from `ImageParts`: separate parts that you can move, recolor, leave out and replace.

## 1. Look and measure
1. Look at the image. Write down in your notes: viewpoint (which corner is closest, camera height), main object with its characteristic shapes, light sources with color and position, ground, background, mood.
2. `ImageMeasure(bild, objekte)` with 8 to 14 objects in English: the main object as a whole, 5 to 7 of its details that are far apart (left tail light, right tail light, license plate, rear left wheel, front left wheel, left side mirror), and the most important background items (red neon sign on the right wall, white lit sign, street lamp). Keep this list, you need it unchanged for every comparison.
3. Decide what it is:
   - **Flat picture** (graphic, technical drawing, chart, comic, poster, interface): do not measure objects and do not draw by hand. Call `ImageParts(bild)`, include the file, write the page at once with `TEILE.svg({...})`, pass the texts you can read in the second picture, drop watermarks with `ohne`. Then `Screenshot`, `ImageCompare`, and fix only what differs. A distorted or unwanted spot: clear it with `weg: [[left, top, right, bottom]]` and write clean text there with `neu: [{ text, kasten }]`, taking the box from the parts list, never by eye. If the score drops after a change, take the change back. This takes a few minutes, not twenty.
   - **Spatial scene with a small camera move** (parallax, slow push in, slight pan): `ImageParts(bild)`, then `TEILE.film(svg, { dauer, x, y, nah })`. The parts know their depth, near things move more, the ground tilts correctly. Do not rebuild it in Three.js, that takes far longer and looks worse.
   - **Three-dimensional scene that the camera moves around, or that has to look like a real render** (photo, room, street): build it in 3D. `ImageDepth(bild, objekte)` tells you what is in front, what is behind, what stands on the ground and where the ground starts. Flat things in the scene (signs, prints, screens) come from `ImageParts`.

## 2. Ready-made parts (Three.js)
The file `bausteine.js` in this skill's folder contains tested parts. Do not retype them. Write index.html with the line `/*BAUSTEINE*/` at the start of your script, then insert the file once with PowerShell (adjust the two paths):
```powershell
$h=[IO.File]::ReadAllText("$PWD\index.html"); $b=[IO.File]::ReadAllText("SKILLORDNER\bausteine.js"); [IO.File]::WriteAllText("$PWD\index.html", $h.Replace('/*BAUSTEINE*/', $b)); 'eingefuegt: ' + $h.Contains('/*BAUSTEINE*/')
```
After that change only your own part below it with Edit. The page needs `<body>` before the scripts. What is inside:

| Part | Use |
|---|---|
| `kameraAusPunkten(camera, [[Vector3, u, v], ...], { fovVon, fovBis })` | computes camera position, direction and zoom from measured points. Returns `{ fehler, einzeln }` in % of the image width |
| `einpassen(camera, object, [u0, v0, u1, v1], target)` | puts any object exactly where the reference shows it: the box is "von u0 | v0 bis u1 | v1" from ImageMeasure. Calculates position AND size. target: `{ boden: 0 }` stands on the ground, `{ abstand: 20 }` that many meters from the camera, `{ punkt, normale }` hangs on this wall. Returns `{ ort, massstab, abweichung, zuBreit }`; zuBreit above 1 = your object is too wide in proportion. Add the object to its group first |
| `fluchtDrehung(camera, u)` | rotation.y for the group with street and walls (built along z), so that its lines meet at u in the image |
| `ortImBild(camera, u, v, target)`, `imBild(camera, Vector3)` | image position to scene position, and back |
| `sportwagen({ L, W, H, rad, radstand, achseH, farbe, licht, akzent, felge, speichen, lamellen, schild })` | complete car, rear at +z, front at -z, x = right seen from behind, ground y = 0. `.masse` holds named 3D points: leuchteL, leuchteR, schild, radHL, radVL, radHR, radVR (H = rear, V = front, L/R seen from behind), spiegelL, spiegelR, dach, bug, heckLinks, heckRechts |
| `rad(r, b, { felge, speichen, akzent })` | a wheel, outside faces +z |
| `haut({ schnitt, z0, z1 })`, `aufHaut(ort, corners)`, `rohr(points, r)`, `kurve([[t, value], ...])` | any curved body from cross-sections (boat, plane, bottle, shoe, other cars), windows and lines on top of it |
| `nasserBoden(renderer, scene, camera, { naesse, farbe })` | wet ground with real reflections: `scene.add(b.mesh)`, call `b.spiegeln()` every frame before rendering |
| `kamerabild(renderer, { fokus, schaerfe, unscharf, gluehen, belichtung, vignette, korn })` | film look: glow of bright lights, blurred background, vignette, grain. `film.zeigen(scene, camera, t)` instead of renderer.render, `film.groesse(w, h)` on resize |
| `umgebung(renderer, [{ farbe, staerke, ort, b, h }])` | light panels that are reflected in paint and glass: `scene.environment = ...`. Without it metal and paint look dead |
| `schild(text, { w, h, farbe, kern, grund, staerke })` | neon sign |
| `lichtEinstellen(renderer, scene, camera, colorTable, { vor, belichtung, fest })` | **calculates the strength of all lights** so that the picture gets the colors of the reference. colorTable = the table printed by ImageMeasure. Also adds weak fill lights where the reference needs them. Call it once at the very end, before the render loop: `console.log('Licht', JSON.stringify(lichtEinstellen(renderer, scene, camera, TABLE, { vor: () => boden.spiegeln() })))`. `nachher` below 8 is good |
| `fassade({ z0, z1, hoehe, seite, farbe, licht, saat })` | complete row of houses along z with shutters, doors, windows, pipes, awnings, sidewalk. seite 1 = left side of the street (faces +x), -1 = right side. Move it sideways with position.x |
| `fernlichter({ zahl, von, bis, breite, hoehe, farben })` | out-of-focus lights at the far end of a street |
| `ziegel()`, `rolltor()`, `hochhaus()`, `malen(w, h, draw)` | textures for brick, roller shutter, skyscraper with lit windows (on a large box, 80 to 120 m away), your own |

## 3. Order of work
1. **Main object first, alone, with the camera.** Enter its real size in meters. Then
```js
const auto = sportwagen({ farbe: 0x1d4d86 }), m = auto.masse; scene.add(auto);
const k = kameraAusPunkten(camera, [[m.leuchteL, .593, .476], [m.leuchteR, .815, .481], [m.schild, .719, .630], [m.radHL, .459, .628], [m.radVL, .304, .607], [m.spiegelL, .378, .434]], { fovVon: 24 });
console.log('Kamera', JSON.stringify(k));                  // the tool Screenshot gives you console.log and script errors as text: fehler below 2 is good
```
   Use only points that are visible in the reference and take u and v from ImageMeasure. Is one value in `einzeln` large? Then that part of your object has other proportions: change its measurements, or you mixed up left and right.
2. The camera is now fixed. Never move it by hand again. Everything else is placed so that it fits this camera: do not guess positions, let `einpassen` calculate them from the measured boxes (signs, lamps, houses, trees, mountains, people). Print values with console.log, never with an overlay in the page.
3. **Space around it.** Put street, walls and houses in a group of their own, built along z (`fassade` left and right for a street). Look where its lines meet in the reference and set `gruppe.rotation.y = fluchtDrehung(camera, u)` FIRST, then `gruppe.updateMatrixWorld(true)`; object and street are rarely parallel. Move the walls sideways until their lower edges match. Only then place signs and lamps with `einpassen`, because walls that turn afterwards leave the signs in the wrong place. Wall as target: `{ punkt: gruppe.localToWorld(new THREE.Vector3(3.2, 0, 0)), normale: new THREE.Vector3(-1, 0, 0).applyQuaternion(gruppe.quaternion) }`. Walls tall enough to leave the picture at the top.
4. **Lights where the reference has them.** Every visible lamp or sign is an emissive surface (`schild`, MeshBasicMaterial with color times 2 to 5) PLUS a PointLight of the same color about 0.8 m in front of it (intensity 20, give it a `.name`) PLUS a panel in `umgebung`: bright narrow panels left, right and above give paint its sharp light edges. Do not tune intensities by eye, `lichtEinstellen` calculates them.
5. Ground, reflections, background with skyscrapers and `fernlichter`, details, then the film look. `fokus` = distance from camera to main object.
6. **Last line before the render loop: `lichtEinstellen`** with the color table. Whenever you change something, it adapts by itself. If a light ends at almost 0, it is in the wrong place or has the wrong color. If `nachher` stays above 10, a large surface has the wrong color or is missing: compare the table cell by cell.

**No clear object with known size (landscape, sea, sky)?** Then skip `kameraAusPunkten`: camera at (0, 1.7, 0) looking along -z, fov 40, and tilt it so that the horizon has the measured v: `camera.rotation.x = Math.atan((2 * v - 1) * Math.tan(fov / 2))` (fov in radians). Then place everything with `einpassen` and `ortImBild`: near things on the ground, mountains and sun at 300 to 2000 m (set `camera.far`). Sky as a large sphere or background with the measured color gradient, water with `nasserBoden` or a mirrored gradient, mountains as `PlaneGeometry` with noise, or as layered silhouettes with haze.

## 4. Compare by measuring
Screenshot with the same aspect ratio as the reference (breite 1280, matching hoehe). Then `ImageCompare(ergebnis, vorlage, objekte)` with the SAME list. You get the deviation of every object, target and actual colors, and a measured score.
- Fix the biggest deviations first, several at a time: position and size, then brightness and color, then details. Calculate the correction from the numbers instead of trying around.
- Then look at the picture yourself: what does a stranger notice first as different? Shape of the main object, light edges, texture, too clean, too empty?
- At least 4 rounds. If the score does not rise twice in a row, the cause is the shape or the light, not the position: work on that.
- Tell the user the measured score honestly and what still differs. A hand-built 3D scene does not become a photo; say so if they expect exactly that.

## Blender instead of HTML
Same method. The file `blender_bausteine.py` in this folder has the same parts for Blender (camera from points, car, wheels, wet road, neon, glow, depth of field). Here the helpers are called `kamera_aus_punkten`, `einpassen(kamera, objekt, (u0, v0, u1, v1), boden=0 | abstand=20 | wand=(punkt, normale))`, `flucht_drehung(kamera, u)` in degrees, `ort_im_bild`, `im_bild`; coordinates are the same as in Three.js (y up). Order for a street scene:
```python
exec(open(r"SKILLORDNER\blender_bausteine.py", encoding="utf8").read())
leeren(); g, m = sportwagen()                                  # m = named points as in the table above
k = kamera_aus_punkten([(m['leuchteL'], .593, .476), ...], 1280, 720, fov_von=24, blende=2.2, fokus=7.6)
w = flucht_drehung(k, .44); s = leere('Strasse', dreh=w)       # u where the street lines meet
fassade(seite=1, x=-6.4, saat=4, eltern=s); fassade(seite=-1, x=3.4, saat=9, eltern=s); fernlichter(eltern=s)
hochhaus(-7, -85, 12, 60, eltern=s); himmel(0x0a1422, .5); nasser_boden(160)
r = math.radians(w); n = (-math.cos(r), 0, math.sin(r)); p = (3.2 * math.cos(r), 0, -3.2 * math.sin(r))      # right wall
sign = einpassen(k, neon('POWER', 0, 0, 0, dreh=w - 90), (.66, 0, .76, .17), wand=(p, n))
q = sign.matrix_world.translation; licht(0xff4a24, 200, q[0] + n[0] * .8, q[2], -q[1] + n[2] * .8).name = 'Red'       # one light per visible lamp
licht_einstellen(TABLE)                                         # color table from ImageMeasure, always last before rendern
gluehen(.3); rendern(PATH, proben=128)
```
Replace names, boxes and numbers with what you measured. The whole script takes about one minute. Start your script with `exec(open(r"SKILLORDNER\blender_bausteine.py", encoding="utf8").read())`. Render only through the tool Entladen.
