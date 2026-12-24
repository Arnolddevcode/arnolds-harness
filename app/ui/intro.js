// Vorhang beim Starten und Beenden. Gebaut aus dem Takt der App: Balken in Blau (liest) und Bernstein (schreibt).
// Kein Modul und ohne Abhaengigkeiten, damit das erste Bild steht, bevor der Rest der Oberflaeche geladen ist.
// Adresse: ?start=lang (erster Start, nach einem Update) | kurz (jeder andere Start) | fenster (App lief schon) | ende (kleines Fenster beim Beenden)
(() => {
  'use strict';
  const q = new URLSearchParams(location.search), art = q.get('start') || 'fenster', en = q.get('sprache') === 'en', ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches || q.get('ruhig') === '1';
  const huelle = document.getElementById('intro'), c = huelle.querySelector('canvas'), x = c.getContext('2d'), zeile = document.getElementById('introText'), funde = document.getElementById('introFunde');
  const f = (() => { const s = getComputedStyle(document.documentElement), h = n => s.getPropertyValue(n).trim(); return { tief: h('--tief'), grund: h('--grund'), linie: h('--linie'), text: h('--text'), gelb: '#f2b84b', dunkel: '#14232a', schreibt: h('--schreibt'), liest: h('--liest') }; })();
  const klemm = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), raus = t => 1 - Math.pow(1 - klemm(t), 4), rein = t => Math.pow(klemm(t), 3), weich = t => { t = klemm(t); return t * t * (3 - 2 * t); }, feder = t => { t = klemm(t); return t === 1 ? 1 : 1 + Math.pow(2, -9 * t) * Math.sin((t * 8 - .75) * 2.1) * -1; }, mix = (a, b, t) => a + (b - a) * t;
  const zufall = i => { const s = Math.sin(i * 91.7) * 43758.5; return s - Math.floor(s); };
  let B = 0, H = 0, D = 1, lauf = 0, t0 = performance.now(), zustand = 'an', wann = 0, fertigRuf = null, ziel = null, eile = false, bereit = false, endeText = false;
  const MIND = ruhig ? 250 : { lang: 2300, kurz: 1050, fenster: 0, ende: 0 }[art] ?? 0;
  function groesse() { D = Math.min(devicePixelRatio || 1, 2); B = innerWidth; H = innerHeight; c.width = Math.round(B * D); c.height = Math.round(H * D); x.setTransform(D, 0, 0, D, 0, 0); }

  // Das Zeichen der App, 256er-Raster wie icon.png. p: Platte, l: Tempolinien, a: das A (je 0..1)
  function zeichen(mx, my, g, p, l, a, deck = 1) {
    const s = g / 256; x.save(); x.globalAlpha = deck; x.translate(mx, my); x.scale(s * p, s * p); x.translate(-128, -128); if (p > .01) { x.fillStyle = f.gelb; x.beginPath(); x.roundRect(8, 8, 240, 240, 56); x.fill(); x.save(); x.beginPath(); x.roundRect(8, 8, 240, 240, 56); x.clip(); x.fillStyle = f.dunkel;
      const w = (1 - a) * -260; x.beginPath(); [[160, 50], [214, 50], [214, 206], [168, 206], [168, 180], [124, 180], [105, 206], [52, 206]].forEach(([u, v], i) => (i ? x.lineTo(u + w, v) : x.moveTo(u + w, v))); x.closePath(); x.moveTo(168 + w, 106); x.lineTo(136 + w, 152); x.lineTo(168 + w, 152); x.closePath(); x.fill('evenodd');
      const z = (1 - l) * 190; x.beginPath(); x.moveTo(66 - z, 84); x.lineTo(120 - z, 84); x.lineTo(111 - z, 97); x.lineTo(66 - z, 97); x.closePath(); x.moveTo(40 - z * 1.4, 116); x.lineTo(97 - z * 1.4, 116); x.lineTo(88 - z * 1.4, 129); x.lineTo(40 - z * 1.4, 129); x.closePath(); x.fill(); x.restore(); } x.restore();
  }
  const schrift = g => { x.font = `600 ${g}px Bahnschrift, "Segoe UI", sans-serif`; try { x.fontStretch = 'semi-condensed'; } catch {} x.textBaseline = 'middle'; };
  // Balkenreihe unter dem Zeichen. an: 0..1 wie viele stehen, puls: Hoehe, farbe: 0 = blau, 1 = bernstein
  function reihe(mx, y, breit, t, an, puls, farbe) {
    const n = Math.floor(breit / 6), h = 26; for (let i = 0; i < n; i++) { const r = i / n; if (r >= an) break; const w = .5 + .5 * Math.sin(t * 5.2 - i * .33) * Math.sin(t * 1.7 + i * .11), k = 2 + h * puls * (.12 + .88 * w * (.45 + .55 * zufall(i + Math.floor(t * 6) * .01))); x.globalAlpha = .28 + .72 * klemm(w + .15); x.fillStyle = r < farbe ? f.schreibt : f.liest; x.fillRect(Math.round(mx - breit / 2 + i * 6), Math.round(y - k), 4, Math.round(k)); } x.globalAlpha = 1;
  }
  // Der Vorhang: Streifen, die nacheinander nach unten wegfallen (zu = 0) oder von unten hochwachsen (zu = 1)
  function vorhang(p, hoch) {
    const n = Math.max(10, Math.round(B / 52)), b = B / n; for (let i = 0; i < n; i++) { const o = (hoch ? 1 - i / n : i / n) * .42 + zufall(i + 3) * .16, k = klemm((p - o) / .42), h = hoch ? raus(k) : 1 - rein(k); if (h <= 0) continue; const y = H * (1 - h); x.fillStyle = f.tief; x.fillRect(Math.floor(i * b), y, Math.ceil(b) + 1, H - y); if (k > 0 && k < 1) { x.fillStyle = zufall(i) > .45 ? f.schreibt : f.liest; x.fillRect(Math.floor(i * b), y, Math.ceil(b) - 2, 4); } }
  }
  const zielOrt = () => { const z = document.querySelector('#leiste .zeichen')?.getBoundingClientRect(), m = document.querySelector('#leiste .marke')?.getBoundingClientRect(); return z?.width && z.left >= 0 && m?.width ? { x: z.left + z.width / 2, y: z.top + z.height / 2, g: z.width, tx: m.left, ty: m.top + m.height / 2, ts: 18 } : null; };
  function malen(jetzt) {
    const t = (jetzt - t0) / 1000, klein = art === 'ende', g = klein ? 76 : Math.min(118, H * .19), mx = B / 2, my = klein ? H * .3 : H * .42; x.clearRect(0, 0, B, H);
    const wort = 'Arnolds Harness', ws = klein ? 23 : Math.min(34, B / 16);
    if (zustand === 'an') {
      x.fillStyle = f.tief; x.fillRect(0, 0, B, H); const s = art === 'lang' && !ruhig ? 1 : ruhig ? 99 : 1.9, u = t * s;
      if (art === 'fenster') { if (t > .22) weg(); return; }
      // Zwei Tempolinien schiessen herein und ziehen das Zeichen hinter sich her
      if (u < .75) for (const [v, y, b, fa] of [[0, -.09, .30, f.schreibt], [.07, .05, .42, f.liest], [.13, .16, .22, f.schreibt]]) { const k = raus((u - v) / .5), l = mix(-B * .6, mx - g * .4, k), e = klemm((u - v) / .32); x.globalAlpha = 1 - weich((u - .45) / .3); x.fillStyle = fa; x.fillRect(l - B * b * (1.15 - e * .9), my + y * g * 1.6, B * b * (1.15 - e * .9), Math.max(2, g * .045)); } x.globalAlpha = 1;
      const p = u < .3 ? 0 : ruhig ? 1 : Math.max(0, feder((u - .3) / .75)); zeichen(mx, my, g, p, raus((u - .52) / .42), raus((u - .42) / .42));
      schrift(ws); x.textAlign = 'left'; const wb = x.measureText(wort).width; let lx = mx - wb / 2; [...wort].forEach((z, i) => { const k = raus((u - .72 - i * .022) / .4); if (k > 0) { x.globalAlpha = k; x.fillStyle = f.text; x.fillText(z, lx, my + g * .5 + ws * 1.35 + (1 - k) * 14); } lx += x.measureText(z).width; }); x.globalAlpha = 1;
      reihe(mx, my + g * .5 + ws * 1.35 + (klein ? 52 : 74), Math.min(300, B * .5), t, raus((u - .95) / .8), endeText ? .12 : 1, endeText ? 0 : bereit ? raus((t - wann) / .5) : 0);
    } else if (zustand === 'weg') {
      const p = (jetzt - wann) / (ruhig ? 220 : art === 'fenster' ? 420 : 760); if (ruhig || (art === 'fenster')) { if (ruhig) { x.globalAlpha = 1 - weich(p); x.fillStyle = f.tief; x.fillRect(0, 0, B, H); x.globalAlpha = 1; } else vorhang(p * 1.02, false); }
      else { vorhang(klemm((p - .1) / .9), false); const k = weich(p * 1.25), z = ziel ||= zielOrt() || { x: mx, y: -g, g, tx: mx, ty: -40, ts: ws }, bogen = Math.sin(k * Math.PI) * -Math.min(60, H * .06); zeichen(mix(mx, z.x, k), mix(my, z.y, k) + bogen, mix(g, z.g, k), 1, 1, 1); schrift(mix(ws, z.ts, k)); x.textAlign = 'left'; const wb = x.measureText(wort).width; x.fillStyle = f.text; x.globalAlpha = p > .8 ? klemm(1 - (p - .8) * 5) : 1; x.fillText(wort, mix(mx - wb / 2, z.tx, k), mix(my + g * .5 + ws * 1.35, z.ty, k) + bogen); x.globalAlpha = 1; }
      if (p >= 1) { huelle.hidden = true; zustand = 'aus'; document.body.classList.remove('mitIntro'); cancelAnimationFrame(lauf); lauf = 0; fertigRuf?.(); return; }
    } else if (zustand === 'zu') {
      const p = (jetzt - wann) / (ruhig ? 200 : 560); if (p >= 1) { zustand = 'an'; t0 = jetzt - 5000; } else { vorhang(p * 1.05, true); const k = weich((p - .15) / .85), z = ziel ||= zielOrt() || { x: mx, y: H + g, g, tx: mx, ty: H + 60, ts: ws }; zeichen(mix(z.x, mx, k), mix(z.y, my, k), mix(z.g, g, k), 1, 1, 1); schrift(mix(z.ts, ws, k)); x.textAlign = 'left'; const wb = x.measureText(wort).width; x.fillStyle = f.text; x.fillText(wort, mix(z.tx, mx - wb / 2, k), mix(z.ty, my + g * .5 + ws * 1.35, k)); } }
  }
  const schleife = j => { lauf = requestAnimationFrame(schleife); malen(j); }, los = () => { if (!lauf) lauf = requestAnimationFrame(schleife); };
  function weg() { if (zustand !== 'an') return; zustand = 'weg'; wann = performance.now(); ziel = null; zeile.classList.add('fort'); funde.classList.add('fort'); los(); }
  const ort = () => { const klein = art === 'ende', g = klein ? 76 : Math.min(118, H * .19), my = klein ? H * .3 : H * .42, ws = klein ? 23 : Math.min(34, B / 16); huelle.style.setProperty('--y', Math.round(my + g * .5 + ws * 1.35 + (klein ? 64 : 92)) + 'px'); };
  addEventListener('resize', () => { groesse(); ort(); ziel = null; malen(performance.now()); });
  const schneller = () => { if (zustand === 'an' && !endeText) { eile = true; if (bereit) weg(); } }; huelle.addEventListener('pointerdown', schneller); addEventListener('keydown', e => { if (!huelle.hidden && !endeText) { schneller(); if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') e.preventDefault(); } }, true);
  groesse(); ort(); document.body.classList.add('mitIntro'); los();
  setTimeout(() => { if (!bereit && zustand === 'an' && !zeile.textContent && art !== 'fenster') zeile.textContent = en ? 'Loading' : 'Wird geladen'; }, 900);

  window.intro = {
    art,
    text: t => { if (zeile.textContent !== t) { zeile.textContent = t; zeile.classList.remove('frisch'); void zeile.offsetWidth; zeile.classList.add('frisch'); } },
    // Etwas gefunden (Ollama, LM Studio ...): erscheint als Schildchen unter dem Text
    fund: t => { const s = document.createElement('span'); s.textContent = t; s.style.animationDelay = funde.children.length * 90 + 'ms'; funde.append(s); },
    // Alles geladen: Vorhang auf. Wartet, bis die Animation einmal zu Ende gespielt hat. Klick oder Taste ueberspringt
    fertig: () => new Promise(res => { if (zustand === 'aus') return res(); fertigRuf = res; bereit = true; wann = performance.now(); setTimeout(weg, eile ? 0 : Math.max(art === 'fenster' ? 0 : 260, MIND - (performance.now() - t0))); }),
    // Beenden: Vorhang zu, darunter steht, was gerade passiert
    ende: t => { if (!endeText) { endeText = true; bereit = false; document.querySelectorAll('dialog[open]').forEach(d => d.close()); funde.textContent = ''; zeile.textContent = ''; zeile.classList.remove('fort'); if (huelle.hidden || zustand !== 'an') { huelle.hidden = false; document.body.classList.add('mitIntro'); groesse(); ort(); zustand = 'zu'; wann = performance.now(); ziel = null; } los(); } if (t) window.intro.text(t); }
  };
})();
