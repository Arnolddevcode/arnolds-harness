---
name: video
description: Werbevideo, Erklaervideo, Trailer, Intro, Social-Media-Clip oder animierte Grafik als MP4 mit Musik bauen (Motion Design). Load before making any promo, ad, explainer, trailer, intro, vertical short or motion graphics video as MP4.
---
# Making a video that looks professional

You write one HTML page with the ready-made parts from `film.js`. The tool `VideoRecord` turns it into an MP4 with music, picture by picture. No ffmpeg, no screenshots, no CSS keyframes needed.

## 1. Plan first (in your thinking, then short as notes)
- **One message.** Who is it for, what problem, what is the answer, what should they do? Everything else is left out.
- **Scenes:** 20 s = 5 to 6 scenes, 30 s = 7 to 8. Usual order: hook with the problem (2 to 3 s), the answer with the name, 2 or 3 proofs (each SHOWS one benefit, does not only say it), ending with name and call to action (3 to 4 s, stands still long enough to read).
- **Every scene has one big thing in the center of attention** and at most 7 words of headline. A benefit is shown by something moving: a phone being used, a card flipping, a number counting, a curve rising, a bell ringing, a calendar filling up. A scene with only text is allowed at most twice.
- **Look:** choose colors that fit THIS product, not the first ones you think of: one background, one strong accent, one second color. Light backgrounds are allowed and often fresher; change the background between scenes (dark, accent color, light) so that every scene looks different at first sight. Same font everywhere, two sizes: headline 110 to 190 px, small text 42 to 56 px at 1920x1080. Vertical video (1080x1920): headline 100 to 150 px, nothing important in the top 250 and bottom 350 px.
- **Rhythm:** something new happens every 0.5 to 1 s. Elements come in one after the other (offset 0.1 to 0.2 s), never all at once. Text stands for at least 0.35 s per word after it is complete.

## 2. Set up
Copy the parts into the project and load them (adjust nothing in them):
```powershell
Copy-Item "SKILLORDNER\film.js" .
```
```html
<!doctype html><html lang="de"><head><meta charset="utf-8"></head><body><script src="film.js"></script><script>
const F = new Film({ breite: 1920, hoehe: 1080, farben: { grund: '#0e2a2b', text: '#fdf6e9', akzent: '#ff8a4c', zweit: '#bfe8d2' } });
F.musik({ art: 'froh' });                                  // froh | ruhig | energie | technik
F.szene(3, s => {                                          // 3 s long, times inside are seconds since the scene started
  s.grund('verlauf');
  const t = s.text('Zu wenig *Zeit?*', { y: 520, gr: 170, art: 'zeichen', ab: .2 });
});
F.szene(5, s => {
  s.grund('formen'); const h = s.handy({ x: 1370, y: 560 }); s.rein(h.el, .3, 'hoch', 1); s.schweben(h.el);
  s.text('Nur *5 Minuten*\nam Tag', { x: 150, y: 480, w: 900, gr: 130, aus: 'links', ab: .5, art: 'maske' });
}, { uebergang: 'wisch' });
F.start();                                                 // always last
</script></body></html>
```

## 3. Parts
| Call | What it does |
|---|---|
| `F.szene(seconds, s => {...}, { uebergang, ue, grund })` | next scene. uebergang: schnitt, blende, schieben, hoch, zoom, kreis, wisch. Use 2 or 3 kinds in one video, `wisch` or `kreis` for the big moments. `grund: '#ff8a4c'` gives the scene its own background |
| `s.text(text, { x, y, w, gr, aus, art, ab, farbe, dick })` | headline. `*word*` = accent color, `\n` = new line. aus: mitte, links, rechts (x is that edge). y = vertical middle. art: woerter, zeichen, maske, tippen, blende. ab = start. Returns `{ el, fertig }` |
| `s.box({ x, y, w, h, farbe, rund, schatten, html, css, mitte, in })` | any surface, card, button, picture. `mitte: true` = x, y is its center. `in` = parent element |
| `s.rein(el, t, art, d)`, `s.raus(el, t, art)` | entrance (hoch, links, rechts, plopp, dreh, fall, blende) and exit |
| `s.an(el, t, d, { x: [from, to], y, s, r, rx, ry, o, blur, w, h, links, rechts, oben, unten }, kurve)` | any movement: s = size, r = degrees, o = visibility, links/rechts/oben/unten = cut off in %. kurve: weich, raus, rein, hoch, feder, linear |
| `s.schweben(el, { a, r, d })` | gentle floating, so nothing stands still |
| `s.immer(t => {...})` | your own code for every frame; only use t, never Math.random or Date |
| `s.handy({ x, y, h, schirm })` | phone. Put the app into `r.schirm` (390 x 844) with `{ in: r.schirm }`: status, headline, cards, buttons, tab bar. An empty screen looks broken: at least 5 elements |
| `s.finger([[t, x, y], [t, x, y, true]], { in })` | finger that moves and taps (true), with ripple and click. Let what it taps react 0.1 s later |
| `s.symbol(name, { x, y, gr, farbe, kreis, t })` | icon that draws itself: haken glocke herz stern uhr blitz buch diagramm handy rakete schloss geld welt person lupe wolke pfeil. kreis = color of a disc behind it |
| `s.zahl({ von, bis, t, d, format, x, y, gr })`, `s.ring({ x, y, r, wert, t })`, `s.balken({ x, y, w, h, werte, namen, t })`, `s.linie({ x, y, w, h, werte, t })` | counter, progress ring, bars, rising curve |
| `s.konfetti(t)`, `s.grund('verlauf' \| 'formen' \| 'punkte' \| 'gitter', { farben, staerke })` | celebration, moving backgrounds |
| `s.kamera([[t, x, y, zoom], ...])` | moves the whole scene, for example slowly from 1 to 1.08 or into a detail |
| `s.klang('plopp' \| 'klick' \| 'ding' \| 'tick' \| 'whoosh' \| 'wumm', t, volume)` | sound. Transitions, pop-ins, taps and counters already have theirs |

For pictures use inline SVG or CSS shapes in `s.box({ html })`. Real 3D: a Three.js canvas inside a box, drawn in `s.immer`.

## 4. Record and check
1. `VideoRecord(url, ziel)`. It returns a strip with time stamps, measured problems and script errors. While you work, record smaller and faster: `breite: 960, hoehe: 540, fps: 15`. The final version in full size.
2. Look at the strip like a stranger: understandable without explanation? Is the main thing big? Anything cut off, overlapping, unreadable, empty? Does every scene look different?
3. Look closely at every scene with `VideoView(datei, von, bis, zahl: 8)`: the moment of entrance, the finger exactly on the button, text not covered by the phone.
4. Fix everything at once and record again. At least 2 rounds. Then the final version: 1920x1080, 30 fps (or what the user wants), and check it once more with VideoView.

Typical mistakes: text runs into the phone (keep 80 px distance), everything centered in every scene, headline too small, scene over before it can be read, same background everywhere, empty phone screen, ending too short.
