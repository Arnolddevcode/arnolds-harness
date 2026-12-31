---
name: 3d-szene
description: 3D-Szenen, Spiele und Animationen mit Three.js oder WebGL bauen (Landschaft, Stadt, Haus, Fahrzeug, Raum, Produkt). Load before writing any 3D scene, game or animation with Three.js / WebGL.
---
# A 3D scene that looks finished

`szene.js` contains tested parts: sky, light, water, rain, reflections, glow, camera, materials, houses, plants, people, animals, vehicles, and a measurement that tells you in text what is wrong. **Use them. Do not write your own renderer, sky, water, shaders, shadows, camera path or tone mapping.** Your work is the idea, the arrangement, and the special objects of this task, built with much detail.

## 1. Set up
Copy the parts into the project folder (never retype or change them):
```powershell
Copy-Item "SKILLORDNER\szene.js" .
```
If the user demands ONE single file: work with `szene.js` next to it, and as the very last step put its content into the HTML: `$h=[IO.File]::ReadAllText("$PWD\index.html"); $s=[IO.File]::ReadAllText("$PWD\szene.js"); [IO.File]::WriteAllText("$PWD\index.html",$h.Replace('<script src="szene.js"></script>','<script>'+$s+'</script>'))`, then delete `szene.js` and take one last screenshot.

## 2. Plan (in your thinking, short)
- List every item the user named. Each becomes its own `S.teil('Name', ...)` with exactly that name. Then add 6 to 10 details of your own that tell a story (a cup on the table, a ladder, a cat on the wall, a lamp above the door).
- **Every scene stands somewhere.** Decide what is behind and beside the main subject and build it as a part of its own: in town `kulisse('strasse')` (a row of houses, lit at night) plus your own street details, in the country `'huegel'`, `'wald'`, `'berge'`, at the sea `S.wasser`. A house alone on an empty plane looks like a toy.
- One main view. The main subject faces the camera (+z) and stands near (0, 0, 0). Small important things (animal, bicycle, sign) stand IN FRONT, near the camera side, not behind or at the edge.
- Sizes in meters: person 1.7, door 2.1, table 0.75, car 4, floor of a house 2.8.
- One time of day, 5 to 7 colors. What matters must differ in brightness from what is behind it: dark cat in front of a bright window, not in front of a dark wall.

## 3. Example of the whole structure
First copy the parts into the project, do not search for them:
`Copy-Item "SKILLORDNER\szene.js","SKILLORDNER\fahrzeug.js","SKILLORDNER\..\edit\three.min.js" .`
```html
<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Hofladen</title></head><body>
<script src="three.min.js"></script><script src="szene.js"></script><script>
const { mat, kasten, zylinder, kugel, rohr, ring, gedreht, platte, fels, gelaende, gras, baum, busch, fenster, tuer, schild, mensch, tier, vogel, rad, fahrrad, boot, auto, tisch, stuhl, bank, laterne, zaun, haus, kulisse, zufall, berg } = Teile;
const S = new Szene({ zeit: 'gold', wetter: 'klar' });
S.boden(mat('gras', 0x7a9a50));
S.teil('Hofladen', [0, 0, -4], g => {                          // g = group, its origin is on the ground at that place
  g.add(haus({ breite: 8, wand: 'holz', farbe: 0x9c5a3c, laden: 0x3f6a58 }));
  S.leuchte([1.1, 2.4, 3.3], { an: g, staerke: .6 });         // lamp next to the door, relative to the group
});
S.teil('Schild', [2.6, 0, 1.6], g => { const h = mat('holz', 0x6b4a34);
  for (const x of [-.8, .8]) g.add(kasten(.09, 1.7, .09, h, x)); const s = schild('Hofladen\nBrandt', { breite: 1.5, hoehe: .7 }); s.position.set(0, .9, .06); g.add(s);
}, { dreh: 15 });
S.teil('Obstkiste', [1.2, 0, .4], g => { const h = mat('holz', 0xb98a55);
  g.add(kasten(.8, .05, .5, h)); for (const z of [-.24, .24]) for (const y of [.06, .2]) g.add(kasten(.8, .1, .025, h, 0, y, z)); for (const x of [-.39, .39]) g.add(kasten(.025, .3, .5, h, x));
  for (let i = 0; i < 26; i++) g.add(kugel(.055, mat('lack', 0xc23a2c), zufall(-.32, .32), zufall(.24, .32), zufall(-.18, .18)));
}, { dreh: 12 });
const hund = S.teil('Hund', [-1.4, 0, 1], g => { g.add(tier('hund', { haltung: 'sitzt' })); }, { dreh: 20, bewegt: true });
S.teil('Wiesengras', [0, 0, 0], g => { g.add(gras([-14, 14, -2, 9], { frei: (x, z) => Math.abs(x) > 1.2 })); });
S.teil('Hügel', [0, 0, 0], g => { g.add(kulisse('huegel')); }, { schwebt: true });
S.kamera({ ziel: ['Hofladen', 'Hund'], seite: 24, hoehe: 8, fuellt: .85, schwenk: 14, dauer: 40 });
S.los(t => { hund.children[0].userData.schwanz(t, 2); });
</script></body></html>
```

## Cars and other vehicles
Never model a car body yourself. Call `MeasureShape(suche: "Porsche 911 992", laenge: 4.52, breite: 1.85)`: it measures a real side view and returns the finished call `Teile.fahrzeug({...})`. Include `<script src="fahrzeug.js"></script>` after `szene.js`. Take a screenshot from the side, the front and the back. If something looks wrong, change ONE parameter from the list the tool gave you, never add your own geometry over the body. Then animate the group: `position`, `rotation`, `scale`, `userData.fahren(m)`, `userData.lenken(degrees)`.

## 4. What there is
**Stage** `new Szene({ zeit, wetter, wolken: 0..1, blick: 42, sonneVon: -40, nebel: 1 })`. zeit: `morgen mittag gold abend daemmerung nacht`. wetter: `klar regen schnee nebel` (rain and snow stop at roofs by themselves).
- `S.boden(mat(...))`, or for wet streets, ice, polished floors `S.spiegelboden({ stoff: 'pflaster', farbe, nass: .8, pfuetzen: .5 })` (really mirrors the scene).
- `S.wasser({ wellen: .3 })` sea or lake at y = 0, foam appears by itself around everything that stands in the water. `S.schwimmt(teil, { laenge: 5 })` makes a boat rock. Land in water: `gelaende((x, z) => height, { breite, tiefe })`, height below 0 outside; put things on it with the same function.
- `S.leuchte([x, y, z], { an: g, farbe, staerke: 1, weit: 14 })` lamp with glow; `an` = the group it belongs to. At most 8. `S.strahl({ laenge, winkel, farbe })` visible light beam along +z (turn its group). `S.rauch([x, y, z], { an: g })` smoke or steam.
- `S.teil(name, [x, y, z], g => {...}, { dreh: degrees, gross: 1.5, schwebt: true, bewegt: true })`. `gross` makes the whole part larger. `schwebt` for everything that flies or is background, `bewegt` for everything that must move (gets checked).
- `S.kamera({ ziel: names, seite, hoehe, fuellt, schwenk, dauer })` calculates the distance by itself: `ziel` = names of the parts that must fill the picture (only the main ones, not ground, hills or trees). **For a shop, café or stall name the things at street level, not the whole house** (`ziel: ['Markise', 'Tische', 'Katze']`): then people see the details, and the upper floors may leave the picture. Always prefer `ziel`: put every item the user named into it if the scene is wide (a train, a market, a street). `weg: (t, camera) => {...}` only for games; with it you must keep everything in the picture yourself.
- `S.los(t => {...})` starts; the function runs every frame with the seconds.

**Materials** `mat(art, farbe, { gross: meters per tile })`: `putz ziegel holz stein pflaster platten asphalt gras sand fels dach stoff glatt lack metall glas streifen leucht`. `streifen` takes two colors `[a, b]`; `leucht` glows by itself.
**Shapes**, origin always at the bottom center, last numbers = position: `kasten(w, h, d, m, x, y, z)`, `zylinder(r, h, m, x, y, z, { oben: r2 })`, `kugel(r, m, x, y, z, { sx, sy, sz })`, `rohr([[x,y,z], ...], r, m, { rund: false })` pipe through points (railings, cables, handles, frames), `ring(r, thick, m, x, y, z)` stands upright, `gedreht([[radius, height], ...], m, x, y, z)` turned shape (vase, bottle, lamp, tower), `platte([[x, y], ...], thick, m, x, y, z)` any outline cut from a board, `fels(size)`.
**Things**: `haus({ breite, tiefe, stock, wand, farbe, dach: 'sattel'|'walm'|'flach', dachFarbe, licht: 0xffb45e, laden })`, `fenster(w, h, { licht, rahmen, sprossen: [2, 2] })`, `tuer(w, h, { farbe, glas })`, `schild(text, { breite, hoehe, grund, schrift, leuchtet })`, `baum({ hoch, art: 'laub'|'nadel'|'palme', farbe })`, `busch(r)`, `gras([x0, x1, z0, z1], { frei: (x, z) => true, hoehe: (x, z) => 0 })`, `mensch({ oben, unten, haare, haltung: 'steht'|'sitzt'|'geht' })` with `.userData.gehen(t)`, `tier('katze'|'hund'|'fuchs'|'pferd'|'kuh'|'schaf'|'reh', { farbe, haltung: 'steht'|'sitzt'|'liegt' })` with `.userData.schwanz(t)` and `.userData.gehen(t)`, `vogel({ spanne, sitzt })` with `.userData.fliegen(t)`, `fahrrad({ farbe, korb })`, `auto({ art: 'klein'|'kombi'|'bus'|'laster', farbe, licht })`, `boot({ laenge, farbe, kajuete })`, `rad(r)`, `tisch({ r, eckig: [w, d] })`, `stuhl({ bistro: true, farbe })`, `bank()`, `laterne({ hoch: 3.6 })` (light: `S.leuchte([0, 3.18, 0], { an: g })`), `zaun(length)`, `kulisse('strasse', { abstand: 24 })` closed row of town houses behind the scene, `kulisse('stadt'|'huegel'|'berge'|'wald', { abstand })` far away.
All things look towards +z, windows, doors and signs too: put them at z = depth / 2 + 0.03 of the wall. To open a wall (shop window you look into), build the front from separate pieces (pillars, beam, base) instead of one box, put `mat('glas')` in between, and furnish the room behind with a lamp inside.

## 5. Build
- Write the file in steps: first stage, ground, main subject and camera, look at it; then the other parts, 3 to 5 per Edit; then the details. Never everything in one go.
- **Main subject: 25 to 60 shapes.** A single box is a rough draft. Ask at each part: what would I see from 5 meters away? Frame, edge, base, handle, joints, screws, gutter, plinth, curtain, step.
- Repeat with variation: loops with `zufall(a, b)` for size, color, rotation.
- Touching: compute positions from the same variables (`y = table height`), never type a height twice.
- Leaning things: tilt a little (`o.rotation.z = .12`) and move them so that they touch the wall.

## 6. Check, and this is what makes the difference
Take `Screenshot` with several `zeiten`. The page measures every part itself, and you get the result with the picture, sorted by how certain it is:
- **SZENE MAENGEL** is measured for certain: floating (SCHWEBT), hidden (VERDECKT), cut off by the picture edge (ABGESCHNITTEN), never visible, not moving. **Fix these.** What the user named must be seen whole. A line may only stay if it is clearly intended.
- **MOEGLICH** is uncertain, for example a weak color contrast. Look at that spot once. If the thing is easy to see, leave it. Do not think about it for long.
- **UNGELOEST** means two attempts did not help. Leave it, do the others first, and tell the user honestly at the end that it remains.
- **NICHT GEMESSEN** is what no number can tell you. That is your job, see the list below.

Then look yourself:
1. Would a stranger recognize each item at first sight? If you hesitate, view it alone: set `ziel: 'Name'` for one screenshot, improve the shape, set it back.
2. Is the picture full? Empty wall, empty ground, empty sky: add details there. If you catch yourself writing "a bit empty, but acceptable", it is not: build something there now.
   Does one thing hide another that the user named? Move it aside.
3. Does it look good at another time and in portrait format (`breite` 390, `hoehe` 780)?
