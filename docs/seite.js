// Galerie mit den Ergebnissen, Videos nur im Blickfeld, das Tempo-Rennen im echten Tempo
(() => {
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches, spiel = v => v.play().catch(() => {}), sicht = (el, f, threshold = .2) => new IntersectionObserver(l => l.forEach(x => f(x.isIntersecting)), { threshold }).observe(el);
  for (const v of document.querySelectorAll('video')) { if (v.closest('.galerie')) continue; if (ruhig) v.controls = true; else sicht(v, da => da ? spiel(v) : v.pause()); }

  const g = document.querySelector('.galerie');
  if (g) {
    const karten = [...g.children], filme = karten.map(k => k.querySelector('video')), punkte = [...document.querySelectorAll('.punkte button')], halt = document.querySelector('.halt'), RUNDEN = 2; let nr = -1, runde = 0, gewollt = !ruhig, da = false;
    const zeig = () => { halt.classList.toggle('steht', !gewollt); halt.setAttribute('aria-label', gewollt ? halt.dataset.an : halt.dataset.aus); }, lauf = () => filme.forEach((v, i) => { if (i === nr && gewollt && da) spiel(v); else v.pause(); });
    const waehle = n => { if (n === nr) return; if (filme[nr]) filme[nr].currentTime = 0; nr = n; runde = 0; karten.forEach((k, i) => k.classList.toggle('weg', i !== n)); punkte.forEach((p, i) => { p.toggleAttribute('aria-current', i === n); if (i === n) p.setAttribute('aria-current', 'true'); p.firstChild.style.setProperty('--f', 0); }); lauf(); };
    const hin = n => g.scrollTo({ left: karten[n].offsetLeft - (g.clientWidth - karten[n].offsetWidth) / 2, behavior: ruhig ? 'auto' : 'smooth' });
    const mitte = () => { const m = g.scrollLeft + g.clientWidth / 2; return karten.reduce((b, k, i) => Math.abs(k.offsetLeft + k.offsetWidth / 2 - m) < Math.abs(karten[b].offsetLeft + karten[b].offsetWidth / 2 - m) ? i : b, 0); };
    g.addEventListener('scroll', () => waehle(mitte()), { passive: true }); punkte.forEach((p, i) => { p.onclick = () => hin(i); }); karten.forEach((k, i) => { k.onclick = () => { if (i !== nr) hin(i); }; });
    filme.forEach((v, i) => { v.addEventListener('timeupdate', () => { if (i === nr && v.duration) punkte[i].firstChild.style.setProperty('--f', (runde + v.currentTime / v.duration) / RUNDEN); }); v.addEventListener('ended', () => { if (i !== nr) return; if (++runde < RUNDEN) spiel(v); else if (i < karten.length - 1) hin(i + 1); else { gewollt = false; zeig(); } }); });
    halt.onclick = () => { gewollt = !gewollt; zeig(); if (gewollt && nr === karten.length - 1 && runde >= RUNDEN) hin(0); lauf(); };
    sicht(g, x => { da = x; lauf(); }); waehle(0); zeig();
  }

  const r = document.querySelector('.rennen'); if (!r) return;
  const CODE = `export function plan(tasks, now = Date.now()) {\n  const open = tasks.filter(t => !t.done);\n  open.sort((a, b) => a.due - b.due || b.weight - a.weight);\n  const day = 86_400_000, result = [];\n  let time = now;\n  for (const task of open) {\n    const start = Math.max(time, task.from ?? now);\n    const end = start + task.minutes * 60_000;\n    if (end > task.due + day) {\n      result.push({ ...task, late: true });\n      continue;\n    }\n    result.push({ ...task, start, end });\n    time = end + 5 * 60_000;\n  }\n  return result;\n}\n\nexport const free = (list, from, to) =>\n  list.reduce((sum, t) => sum - (t.end - t.start), to - from);\n\n`.repeat(5);
  const bahnen = [...r.children].map((d, i) => ({ text: d.querySelector('pre'), c: d.querySelector('canvas'), tps: [38, 102][i], farbe: ['#86868b', '#f2b84b'][i] })), DAUER = 12; let laeuft = false, t0 = 0;
  function malen(t) {
    for (const b of bahnen) {
      b.text.textContent = CODE.slice(0, Math.floor(t * b.tps * 3.4)).split('\n').slice(-22).join('\n') + (t < DAUER ? '▌' : '');
      const c = b.c, d = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight, x = c.getContext('2d'); if (c.width !== Math.round(w * d)) { c.width = w * d; c.height = h * d; } x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); x.fillStyle = b.farbe;
      for (let j = 0, n = Math.floor(w / 7); j < n; j++) { const k = (h - 4) * b.tps / 115 * (.6 + .4 * Math.abs(Math.sin(t * 5 + j * .7) * Math.sin(j * 1.9 + t))); x.globalAlpha = .25 + .75 * j / n; x.fillRect(j * 7, h - 2 - k, 4, k + 2); }
    }
  }
  function lauf(j) { if (!laeuft) return; const t = (j - t0) / 1000; malen(Math.min(t, DAUER)); if (t < DAUER) requestAnimationFrame(lauf); else laeuft = false; }
  function start(neu) { if (ruhig && !neu) { malen(DAUER); return; } if (laeuft) return; laeuft = true; t0 = performance.now(); requestAnimationFrame(lauf); }
  document.querySelector('.nochmal').onclick = () => { laeuft = false; requestAnimationFrame(() => start(true)); }; malen(DAUER); sicht(r, da => { if (da) start(); else laeuft = false; });
})();
