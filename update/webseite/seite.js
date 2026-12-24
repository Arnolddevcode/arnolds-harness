// Auftrag waehlen, Videos nur laufen lassen, wenn man sie sieht, und das Tempo-Rennen im echten Tempo
(() => {
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches, film = document.getElementById('film'), halt = document.querySelector('.halt');
  const spiel = v => v.play().catch(() => {}), knopf = () => { halt.textContent = film.paused ? halt.dataset.aus : halt.dataset.an; };
  film.addEventListener('play', knopf); film.addEventListener('pause', knopf); let gewollt = !ruhig; if (ruhig) { film.autoplay = false; film.pause(); knopf(); }
  halt.onclick = () => { gewollt = film.paused; if (film.paused) spiel(film); else film.pause(); };
  const auftraege = [...document.querySelectorAll('.auftrag')];
  auftraege.forEach(b => { b.onclick = () => { if (b.ariaPressed === 'true') return; auftraege.forEach(x => { x.ariaPressed = x === b; }); film.poster = b.dataset.n + '.jpg'; film.setAttribute('aria-label', b.dataset.alt); film.querySelector('source').src = b.dataset.n + '.mp4'; film.load(); gewollt = true; spiel(film); }; });
  // Videos und Rennen nur im Blickfeld
  const seh = new IntersectionObserver(l => l.forEach(({ target: v, isIntersecting: da }) => { if (v.tagName !== 'VIDEO') { if (da) start(); else laeuft = false; return; } if (!da) v.pause(); else if (v === film ? gewollt : !ruhig) spiel(v); }), { threshold: .2 });
  if (ruhig) document.querySelectorAll('video[data-still]').forEach(v => { v.controls = true; });

  const CODE = `export function plan(tasks, now = Date.now()) {\n  const open = tasks.filter(t => !t.done);\n  open.sort((a, b) => a.due - b.due || b.weight - a.weight);\n  const day = 86_400_000, result = [];\n  let time = now;\n  for (const task of open) {\n    const start = Math.max(time, task.from ?? now);\n    const end = start + task.minutes * 60_000;\n    if (end > task.due + day) {\n      result.push({ ...task, late: true });\n      continue;\n    }\n    result.push({ ...task, start, end });\n    time = end + 5 * 60_000;\n  }\n  return result;\n}\n\nexport const free = (list, from, to) =>\n  list.reduce((sum, t) => sum - (t.end - t.start), to - from);\n\n`.repeat(5);
  const bahnen = [...document.querySelectorAll('.rennen > div')].map((d, i) => ({ text: d.querySelector('pre'), c: d.querySelector('canvas'), tps: [38, 102][i], farbe: ['#a9c0c3', '#f2b84b'][i] })), DAUER = 12; let laeuft = false, t0 = 0;
  function malen(t) {
    for (const b of bahnen) {
      b.text.textContent = CODE.slice(0, Math.floor(t * b.tps * 3.4)).split('\n').slice(-22).join('\n') + (t < DAUER ? '▌' : '');
      const c = b.c, d = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight, x = c.getContext('2d'); if (c.width !== Math.round(w * d)) { c.width = w * d; c.height = h * d; } x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); x.fillStyle = b.farbe;
      for (let j = 0, n = Math.floor(w / 7); j < n; j++) { const k = (h - 4) * b.tps / 115 * (.6 + .4 * Math.abs(Math.sin(t * 5 + j * .7) * Math.sin(j * 1.9 + t))); x.globalAlpha = .25 + .75 * j / n; x.fillRect(j * 7, h - 2 - k, 4, k + 2); }
    }
  }
  function lauf(j) { if (!laeuft) return; const t = (j - t0) / 1000; malen(Math.min(t, DAUER)); if (t < DAUER) requestAnimationFrame(lauf); else laeuft = false; }
  function start(neu) { if (ruhig && !neu) { malen(DAUER); return; } if (laeuft) return; laeuft = true; t0 = performance.now(); requestAnimationFrame(lauf); }
  document.querySelector('.nochmal').onclick = () => { laeuft = false; requestAnimationFrame(() => start(true)); };
  document.querySelectorAll('video').forEach(v => seh.observe(v)); seh.observe(document.querySelector('.rennen'));
})();
