# Kit for 3D worlds (weltfilm.js)

The reference shows real depth, light and shadow. Each hard cut is a new world. The measured code already contains for every world: time, size and direction of the main object, sun or window position, colors, beat and captions. **Your work is what stands in the world, and that a stranger recognizes each place at once.** Do not read `weltfilm.js` or `szene.js`.

```html
<!doctype html><html><head><meta charset="utf-8"></head><body>
<script src="three.min.js"></script><script src="szene.js"></script><script src="weltfilm.js"></script><script src="kanne.js"></script><script>
const { mat, kasten, zylinder, kugel, rohr, fels, baum, busch, mensch, tier, haus, auto, boot, laterne, zaun, schild, pixel, wuerfel } = Teile;
// ... the measured code, for example:
const W = new Weltfilm({ breite: 1080, hoehe: 1080, dauer: 6, schlag: [0.4, 0.5] });
const KANNE = W.modell(MODELL_KANNE);
W.welt(0, 3, { ding: KANNE, ansicht: 'vorn', kasten: [.2, .3, .8, 1], zeit: 'gold', licht: [.8, .2], wippen: { zeit: 1, dreh: 5, x: .04, phase: 0 }, stimmung: [[...], [...], [...]] }, S => {
  Orte.feld(S);
  S.ding('Windmuehle', [.62, .1, .95, .6], (g, b, h) => {          // b, h = size in meters, origin at the bottom in the middle, front to +z
    g.add(zylinder(b * .16, h * .7, mat('putz', 0xe8dcc4), 0, 0, 0, { oben: b * .1 }));
    for (let i = 0; i < 4; i++) { const f = kasten(b * .07, h * .45, .06, mat('holz', 0x6b4a34)); f.position.set(0, h * .7, b * .14); f.rotation.z = i * Math.PI / 2; g.add(f); }
  });
});
W.text([['OLD KETTLE ', '#ffffff'], ['[ FIRST TEA ]', '#ecd64a']], { kasten: [.02, .02, .6, .07], ab: 0, bis: 3, art: 'pixel' });
W.start();                                                            // always last
</script></body></html>
```

**Main object.** `W.modell(MODELL_X, { farbe: 0x1a6b5a })` (farbe = other paint, may be left out). Own object: `W.ding(group)`, a THREE.Group with the front to +z and the bottom at y = 0. Everything with wheels DRIVES by itself: the world passes by, the wheels turn, on the beat it steers left and right. `tempo: 6` = slower (m/s), `tempo: 0` = stands. Everything else sways as measured.

**Options of a world.** `ansicht`: vorn, schraeg vorn, seite, schraeg hinten, hinten, with "links" in front of it for the other side. `zeit`: morgen mittag gold abend daemmerung nacht. `wetter`: klar regen schnee nebel. `licht: [x, y]` = place of the sun or brightest light in the picture. `vorne: 1` = more light from the front if the object is too dark. `lichter: 0..2` = headlights. `nah: 1.4` = closer. `fahrt`: ran, weg, links, rechts, hoch, still. `blitz: .8` = white flash on the cut. `farbtreue: .72` = how strongly the colors of the reference are taken over.
`augen: [[0, 'offen'], [1.2, 'zu'], [1.4, 'wuetend links']]` = expression of the headlights: offen gross halb schmal zu wuetend boese traurig froh muede pupille links rechts oben unten zwinkern, two words may be combined. The measured list follows the eyes of the figure in the reference, keep it.

**Places** (`Orte.x(S, {...})`), choose what the picture shows, colors may be changed:
| Call | Options |
|---|---|
| `strasse` country road, `stadt` street with houses | nass, laternen, farbe, land, ferne: 'berge' 'huegel' 'wald' 'stadt' / neon: [colors], breite, hoch |
| `wald`, `feld`, `dorf`, `berge`, `wueste` | boden, farbe, art: 'nadel' 'laub', dicht / ferne, baeume / wand: [colors], berg, fackeln, weg / fels, schnee / sand, kakteen |
| `raum` room, `flur` corridor, `halle` garage | breite, tiefe, hoehe, wand: 'putz' 'ziegel' 'holz' 'platten', wandFarbe, boden, bodenFarbe, decke: 'platten' 'balken' 'glatt' null, fenster: 2, licht, schmutz / tueren, spinde: color of lockers / streifen, nass |
| `hoehle` cave, lava land, `meer` pier or beach, `buehne` stage | fels, glut: color or null, boden / steg: false, wellen, inseln / licht: [colors], farbe |
`look: 'klotz'` (wald feld dorf hoehle meer) builds everything from cubes with coarse pixels, for block and voxel games. Without a fitting place: `S.boden(mat('sand', 0xd9b06f))` and own parts.

**Own things.** `S.ding(name, [left, top, right, bottom], (g, b, h) => {...})` puts a thing where it is in the picture of the reference and tells you its size. `S.teil(name, [x, y, z], g => {...})` = place in meters: x right, z away from the viewer is negative, the object drives along x = 0, so stay outside of -3 to 3. Build 5 to 20 shapes per thing with colors like in the reference, never one gray box.
Shapes, origin at the bottom in the middle, the last numbers are the position: `kasten(w, h, d, m, x, y, z)`, `zylinder(r, h, m, x, y, z, { oben: r2 })`, `kugel(r, m, x, y, z, { sx, sy, sz })`, `rohr([[x, y, z], ...], r, m)`, `fels(size)`. Materials: `mat('holz', 0x8a5a34)` with putz ziegel holz stein pflaster platten asphalt gras sand fels dach stoff glatt lack metall glas, `mat('leucht', color, { hell: 3 })` glows, `pixel(color, { streu: .1 })` coarse pixels for the cube look.
Finished: `mensch({ oben, unten, haare })`, `tier('hund')`, `baum({ hoch })`, `busch(r)`, `haus({ breite, farbe })`, `auto({ art: 'kombi', farbe })`, `boot()`, `laterne()`, `zaun(length)`, `schild(text, { breite, hoehe })`. To fit a size: `const m = mensch({}); m.scale.setScalar(h / 1.7); g.add(m)`. Lamp: `S.leuchte([x, y, z], { farbe, staerke })`.

**Check** with `VideoCompare("index.html")`: score per world. Look at the pairs: same kind of place? as dark, as colorful? If two worlds look alike, change place, wall color or things. If the object vanishes in the dark, raise `vorne`.
