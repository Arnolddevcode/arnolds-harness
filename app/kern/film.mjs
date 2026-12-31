// Videos: eine Webseite Bild fuer Bild als MP4 aufnehmen und fertige Videos ansehen. Alles mit dem eingebauten Chromium, ohne ffmpeg.
// Beim Aufnehmen steht die Uhr der Seite still und wird je Bild weitergestellt. Darum ruckelt nichts, egal wie lange ein Bild zum Zeichnen braucht.
import { tx } from './sprache.mjs';
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL, fileURLToPath } from 'node:url';
import * as electron from 'electron';
import { mp4 } from './mp4.mjs';

// Laeuft in der Seite vor allen anderen Skripten: eigene Uhr fuer performance.now, Date, requestAnimationFrame, Timer, CSS- und Web-Animationen und <video>
const UHR = `(() => {
  const raf = requestAnimationFrame.bind(window), D = Date, t0 = D.now(), Z = window.__uhr = { t: 0, an: false }; let nr = 1; const bilder = new Map(), zeiten = new Map();
  performance.now = () => Z.t; const ND = function (...a) { return new.target ? (a.length ? new D(...a) : new D(t0 + Z.t)) : new D(t0 + Z.t).toString(); }; ND.now = () => t0 + Z.t; ND.parse = D.parse; ND.UTC = D.UTC; ND.prototype = D.prototype; window.Date = ND;
  window.requestAnimationFrame = f => { bilder.set(++nr, f); return nr; }; window.cancelAnimationFrame = n => bilder.delete(n);
  const timer = wieder => (f, ms = 0, ...a) => { if (typeof f !== 'function') return 0; ms = Math.max(1, +ms || 0); zeiten.set(++nr, { f: () => f(...a), am: Z.t + ms, ms: wieder ? ms : 0 }); return nr; }; const echt = setTimeout.bind(window);
  window.setTimeout = timer(false); window.setInterval = timer(true); window.clearTimeout = window.clearInterval = n => zeiten.delete(n);
  Z.stell = async ms => {
    while (true) { let k = null; for (const [n, z] of zeiten) if (z.am <= ms && (!k || z.am < k[1].am)) k = [n, z]; if (!k) break; Z.t = Math.max(Z.t, k[1].am); if (k[1].ms) k[1].am += k[1].ms; else zeiten.delete(k[0]); try { k[1].f(); } catch (e) { console.error(String(e?.stack || e)); } }
    Z.t = ms; const l = [...bilder.values()]; bilder.clear(); for (const f of l) try { f(ms); } catch (e) { console.error(String(e?.stack || e)); }
    try { const r = window.film?.zeit?.(ms / 1000); if (r?.then) await r; } catch (e) { console.error(String(e?.stack || e)); }
    for (const a of document.getAnimations({ subtree: true })) { if (!a.__ab && a.__ab !== 0) a.__ab = Z.erst ? ms : 0; try { a.pause(); a.currentTime = ms - a.__ab; } catch {} } Z.erst = true;
    await Promise.all([...document.querySelectorAll('video')].map(v => new Promise(r => { v.pause(); const z = Math.min(ms / 1000, v.duration || 0); if (!v.duration || Math.abs(v.currentTime - z) < .004) return r(); v.onseeked = () => r(); echt(r, 1500); v.currentTime = z; })));
    // Erst weiter, wenn dieses Bild wirklich gemalt ist: Nach zwei Bildtakten zeigte das Foto oft noch den vorigen Zeitpunkt (27.12.2026). Ein unsichtbarer Punkt, der sich je Takt
    // bewegt, zwingt den Browser, jeden Takt abzuschliessen; der naechste beginnt erst, wenn der vorige auf dem Schirm ist
    const m = Z.punkt && Z.punkt.isConnected ? Z.punkt : (Z.punkt = document.createElement('i')); if (!m.isConnected) { m.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:.004;background:#000;pointer-events:none;will-change:transform;z-index:2147483647'; (document.body || document.documentElement).append(m); }
    for (let k = 0; k < 4; k++) { m.style.transform = 'translate(' + ((Z.n = (Z.n || 0) + 1) % 3) + 'px,0)'; await new Promise(r => raf(r)); }
  };
})();`;
// Kodierer-Seite: nimmt JPEG-Bilder, gibt H.264-Teile zurueck. Eine zweite Funktion kodiert den Ton
const KODIERER = `window.K = { teile: [], cfg: null, fehler: '' };
K.start = async (w, h, fps, rate) => { const basis = { width: w, height: h, framerate: fps, bitrate: rate, latencyMode: 'quality', avc: { format: 'avc' } }; let c = null; for (const codec of ['avc1.640033', 'avc1.640028', 'avc1.4d0028', 'avc1.42002a']) for (const hardwareAcceleration of ['prefer-software', 'no-preference', 'prefer-hardware']) if (!c) { const x = { ...basis, codec, hardwareAcceleration }; try { if ((await VideoEncoder.isConfigSupported(x)).supported) c = x; } catch {} }
  if (!c) throw new Error('H.264'); K.fps = fps; K.n = 0; K.cv = new OffscreenCanvas(w, h); K.g = K.cv.getContext('2d', { alpha: false }); K.e = new VideoEncoder({ output: (t, m) => { const b = new Uint8Array(t.byteLength); t.copyTo(b); if (m?.decoderConfig?.description) K.cfg = new Uint8Array(m.decoderConfig.description.slice ? m.decoderConfig.description.slice(0) : m.decoderConfig.description); K.teile.push([t.timestamp, t.type === 'key', b]); }, error: e => { K.fehler = String(e); } }); K.e.configure(c); return c.codec + ' ' + c.hardwareAcceleration; };
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), zu64 = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768)); return btoa(s); };
K.bild = async s => { if (K.fehler) throw new Error(K.fehler); const i = await createImageBitmap(new Blob([b64(s)], { type: 'image/jpeg' })); K.g.drawImage(i, 0, 0, K.cv.width, K.cv.height); i.close(); const f = new VideoFrame(K.cv, { timestamp: Math.round(K.n * 1e6 / K.fps), duration: Math.round(1e6 / K.fps) }); K.e.encode(f, { keyFrame: K.n % (K.fps * 2) === 0 }); f.close(); K.n++; while (K.e.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 5)); return K.n; };
K.ende = async () => { await K.e.flush(); K.e.close(); if (K.fehler) throw new Error(K.fehler); K.teile.sort((a, b) => a[0] - b[0]); return { cfg: zu64(K.cfg), n: K.teile.length }; };
K.hol = (a, b) => K.teile.slice(a, b).map(t => [t[1], zu64(t[2])]);
K.ton = async (kan, rate) => { const c = { codec: 'mp4a.40.2', sampleRate: rate, numberOfChannels: 2, bitrate: 192000 }; if (!(await AudioEncoder.isConfigSupported(c)).supported) throw new Error('AAC'); const l = []; let cfg = null; const e = new AudioEncoder({ output: (t, m) => { const b = new Uint8Array(t.byteLength); t.copyTo(b); if (m?.decoderConfig?.description) cfg = new Uint8Array(m.decoderConfig.description.slice(0)); l.push(zu64(b)); }, error: x => { K.fehler = String(x); } }); e.configure(c); const L = new Float32Array(b64(kan[0]).buffer), R = new Float32Array(b64(kan[1]).buffer), S = 1024 * 32; for (let i = 0; i < L.length; i += S) { const n = Math.min(S, L.length - i), d = new Float32Array(n * 2); d.set(L.subarray(i, i + n), 0); d.set(R.subarray(i, i + n), n); const a = new AudioData({ format: 'f32-planar', sampleRate: rate, numberOfFrames: n, numberOfChannels: 2, timestamp: Math.round(i / rate * 1e6), data: d }); e.encode(a); a.close(); } await e.flush(); return { cfg: cfg ? zu64(cfg) : 'EZBW5QA=', l }; };1`;
// Windows macht kein Fenster groesser als den Bildschirm, auch kein unsichtbares: Hochformat 1080x1920 kam gestaucht heraus. Darum kleineres Fenster mit entsprechend
// mehr Bildpunkten und verkleinerter Seite: Die Seite sieht genau breite x hoehe, das Foto hat genau breite x hoehe.
export function passend(breite, hoehe) {
  let a = { width: 1280, height: 720 }; try { a = electron.screen.getPrimaryDisplay().workAreaSize; } catch {} const k = Math.max(1, Math.ceil(Math.max(breite / a.width, hoehe / a.height)));
  return { k, width: Math.ceil(breite / k), height: Math.ceil(hoehe / k), web: { offscreen: { deviceScaleFactor: k }, zoomFactor: 1 / k } };
}
const fenster = (breite, hoehe, mehr = {}) => new electron.BrowserWindow({ show: false, width: breite, height: hoehe, useContentSize: true, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, partition: 'film-' + Date.now() + Math.random(), ...mehr } });
// Fehler aus der Seite mit ihrem Text weiterreichen (Electron meldet sonst nur "Script failed to execute")
const js = async (w, t) => { const r = await w.webContents.executeJavaScript(`(async () => { try { return { v: await (${t}) }; } catch (e) { return { f: String(e?.message || e) }; } })()`, true); if (r.f) throw new Error(r.f); return r.v; };

// url -> MP4. Dauer aus window.film.dauer oder sekunden. Ton: window.film.ton = async (ctx, dauer) => {...} baut Klaenge in einen OfflineAudioContext
export async function aufnehmen(url, { ziel, breite = 1920, hoehe = 1080, fps = 30, sekunden = 0, musik = '', musikAb = 0, guete = .16, signal, melden = () => {} }) {
  breite = Math.round(breite / 2) * 2; hoehe = Math.round(hoehe / 2) * 2; const g = passend(breite, hoehe), s = fenster(g.width, g.height, g.web), k = fenster(200, 200), fehler = new Map(), t0 = Date.now(), leer = path.join(path.dirname(ziel), '.kodierer-' + Date.now() + '.html'); let weg = false; const halt = () => { weg = true; }; signal?.addEventListener('abort', halt, { once: true });
  const merk = t => { t = String(t).slice(0, 400); if (!/Electron Security Warning|deprecated|favicon/i.test(t)) fehler.set(t, (fehler.get(t) || 0) + 1); };
  try {
    s.webContents.setFrameRate(60); s.webContents.setAudioMuted(true); s.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    s.webContents.on('console-message', (e, st, text) => { if ((e.level ?? st) === 'error' || (e.level ?? st) === 3) merk(`${e.message ?? text}${e.lineNumber ? ` (${path.basename(String(e.sourceId || '').split('?')[0])}:${e.lineNumber})` : ''}`); });
    await s.loadURL('about:blank'); const d = s.webContents.debugger; d.attach('1.3');      // ohne geladene Seite antwortet der Debugger nie
    await d.sendCommand('Page.enable'); await d.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: UHR });
    await Promise.race([s.loadURL(url), new Promise((_, x) => setTimeout(() => x(new Error(tx('Die Seite lädt nicht.'))), 30000))]); fs.mkdirSync(path.dirname(ziel), { recursive: true }); fs.writeFileSync(leer, '<!doctype html>'); await k.loadFile(leer); await k.webContents.executeJavaScript(KODIERER);      // WebCodecs gibt es nur auf sicheren Seiten: Datei ja, about:blank nein
    await js(s, 'document.fonts.ready.then(() => 1)'); { const w = await js(s, '[innerWidth, innerHeight]'); if (Math.abs(w[0] - breite) > 3 || Math.abs(w[1] - hoehe) > 3) throw new Error(tx`Die Seite hat ${w.join('x')} statt ${breite}x${hoehe} Punkte.`); } const dauer = Number(sekunden) || Number(await js(s, 'Number(window.film?.dauer) || 0')); if (!(dauer > 0)) throw new Error(tx('Wie lang ist das Video? Gib sekunden an oder setze window.film = { dauer: 20 } in der Seite.')); if (dauer > 600) throw new Error(tx('Höchstens 10 Minuten.'));
    const n = Math.max(1, Math.round(dauer * fps)); await js(k, `K.start(${breite}, ${hoehe}, ${fps}, ${Math.round(Math.min(40e6, breite * hoehe * fps * guete))})`);
    for (let i = 0; i < n; i++) {
      if (weg) throw new Error('abgebrochen'); await js(s, `__uhr.stell(${i * 1000 / fps}).then(() => 1)`);
      let b = await s.webContents.capturePage(); if (b.isEmpty()) b = await s.webContents.capturePage(); if (b.getSize().width !== breite || b.getSize().height !== hoehe) b = b.resize({ width: breite, height: hoehe, quality: 'best' }); await js(k, `K.bild('${b.toJPEG(96).toString('base64')}')`); if (i % fps === 0) melden(Math.round(100 * i / n));
    }
    const e = await js(k, 'K.ende()'), teile = []; for (let i = 0; i < e.n; i += 60) for (const [key, x] of await js(k, `K.hol(${i}, ${i + 60})`)) teile.push({ key, d: Buffer.from(x, 'base64') });
    let ton = null, tonFehler = '';
    if (musik) try {                                            // Musikdatei des Nutzers: ab musikAb unterlegen, am Ende kurz ausblenden
      await js(s, `(async () => { const x = atob('${fs.readFileSync(musik).toString('base64')}'), u = new Uint8Array(x.length); for (let i = 0; i < x.length; i++) u[i] = x.charCodeAt(i); window.__musik = u.buffer; const alt = window.film?.ton; window.film = window.film || {}; window.film.ton = async (c, d) => { if (typeof alt === 'function') await alt(c, d); const b = await c.decodeAudioData(window.__musik), q = c.createBufferSource(), g = c.createGain(); q.buffer = b; g.gain.setValueAtTime(1, Math.max(0, d - .06)); g.gain.linearRampToValueAtTime(0, d); q.connect(g); g.connect(c.destination); q.start(0, ${Number(musikAb) || 0}, d); }; return 1; })()`);
    } catch (x) { tonFehler = tx`Musik ging nicht: ${x.message}`; }
    if (await js(s, "typeof window.film?.ton === 'function'")) try {
      const kan = await js(s, `(async () => { const R = 48000, c = new OfflineAudioContext(2, Math.ceil(${dauer} * R), R); await window.film.ton(c, ${dauer}); const b = await c.startRendering(); let m = 0; const l = [0, 1].map(i => b.getChannelData(i)); for (const x of l) for (let i = 0; i < x.length; i += 3) m = Math.max(m, Math.abs(x[i])); const g = m > .98 ? .98 / m : 1; return l.map(x => { if (g < 1) for (let i = 0; i < x.length; i++) x[i] *= g; const u = new Uint8Array(x.buffer, x.byteOffset, x.byteLength); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }).concat(String(m)); })()`);
      if (Number(kan[2]) < .001) tonFehler = tx('Die Tonspur ist stumm.'); else { const a = await js(k, `K.ton(${JSON.stringify(kan.slice(0, 2))}, 48000)`); ton = { rate: 48000, kanaele: 2, asc: Buffer.from(a.cfg, 'base64'), teile: a.l.map(x => Buffer.from(x, 'base64')) }; }
    } catch (x) { tonFehler = tx`Ton ging nicht: ${x.message}`; }
    fs.mkdirSync(path.dirname(ziel), { recursive: true }); fs.writeFileSync(ziel, mp4({ bild: { breite, hoehe, fps, avcC: Buffer.from(e.cfg, 'base64'), teile }, ton }));
    return { ziel, bilder: n, dauer: n / fps, ton: !!ton, tonFehler, mb: +(fs.statSync(ziel).size / 1e6).toFixed(1), sek: Math.round((Date.now() - t0) / 1000), fehler: [...fehler].slice(0, 8).map(([t, z]) => z > 1 ? `${t} [${z}x]` : t) };
  } finally { fs.rmSync(leer, { force: true }); signal?.removeEventListener('abort', halt); for (const w of [s, k]) if (!w.isDestroyed()) w.destroy(); }
}

// Messwerte je Zeitpunkt -> Hinweise in Worten. m: [{ t, hell, diff }], diff = mittlere Aenderung zum vorigen Zeitpunkt (0..255)
export function auffaelliges(m, dauer) {
  const l = [], z = (a, b) => `${a.toFixed(1)}-${b.toFixed(1)} s`; if (m.length < 3) return l;
  const strecke = (ok, min, text) => { let a = null; for (const [i, x] of [...m, null].entries()) { if (x && ok(x, i)) a ??= x.t; else if (a !== null) { const e = x ? m[i - 1].t : dauer; if (e - a >= min) l.push(text(z(a, e))); a = null; } } };
  strecke(x => x.hell < 6, .3, s => tx`${s}: Bild ist schwarz`); strecke((x, i) => i > 0 && x.diff < .12 && x.hell >= 6, 1.5, s => tx`${s}: nichts bewegt sich (Standbild)`);
  const d = m.slice(1).map(x => x.diff).sort((a, b) => a - b), mitte = d[d.length >> 1] || 0, sp = m.slice(1).filter(x => x.diff > 40 && x.diff > mitte * 8); if (sp.length) l.push(tx`Schnitte oder Spruenge bei: ${sp.slice(0, 12).map(x => x.t.toFixed(1) + ' s').join(', ')}`);
  return l;
}
// Video ansehen: Bildleiste mit Zeitangaben und Messwerte
export async function ansehen(datei, { von = 0, bis = 0, zahl = 12, ziel }) {
  const w = fenster(400, 300, { webSecurity: false }), tmp = path.join(path.dirname(ziel), '.ansicht-' + Date.now() + '.html');
  try {
    fs.mkdirSync(path.dirname(ziel), { recursive: true }); fs.writeFileSync(tmp, `<!doctype html><meta charset="utf-8"><video muted preload="auto" src="${pathToFileURL(datei).href}"></video>`); w.webContents.setAudioMuted(true); await w.loadFile(tmp);
    const r = await js(w, `(async () => { const v = document.querySelector('video'); await new Promise((r, x) => { if (v.readyState >= 2) return r(); v.onloadeddata = r; v.onerror = () => x(new Error(v.error?.message || 'Video')); setTimeout(() => x(new Error('Zeit')), 20000); });
      const D = v.duration, W = v.videoWidth, H = v.videoHeight, a = Math.max(0, ${Number(von) || 0}), b = Math.min(D, ${Number(bis) || 0} || D), n = ${Math.max(2, Math.min(24, Number(zahl) || 12))}, geh = t => new Promise(r => { t = Math.min(t, D - .02); if (Math.abs(v.currentTime - t) < .001) return r(); v.onseeked = r; v.currentTime = t; });
      const sp = W >= H ? (n <= 6 ? 2 : n <= 12 ? 3 : 4) : (n <= 8 ? 4 : 6), bw = Math.round(1440 / sp), bh = Math.round(bw * H / W), z = Math.ceil(n / sp), c = new OffscreenCanvas(sp * bw, z * bh), g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, c.width, c.height); g.font = 'bold 20px Segoe UI'; g.textBaseline = 'top';
      for (let i = 0; i < n; i++) { const t = a + (b - a) * (n === 1 ? 0 : i / (n - 1)); await geh(t); const x = i % sp * bw, y = (i / sp | 0) * bh; g.drawImage(v, x + 1, y + 1, bw - 2, bh - 2); const s = t.toFixed(1) + ' s', m = g.measureText(s).width; g.fillStyle = '#000b'; g.fillRect(x + 1, y + 1, m + 14, 28); g.fillStyle = '#fff'; g.fillText(s, x + 8, y + 5); }
      const k = new OffscreenCanvas(64, 36), q = k.getContext('2d', { willReadFrequently: true }), m = [], schritt = Math.max(.25, (b - a) / 160); let alt = null; for (let t = a; t < b; t += schritt) { await geh(t); q.drawImage(v, 0, 0, 64, 36); const d = q.getImageData(0, 0, 64, 36).data; let h = 0, f = 0; for (let i = 0; i < d.length; i += 4) { h += .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]; if (alt) f += (Math.abs(d[i] - alt[i]) + Math.abs(d[i + 1] - alt[i + 1]) + Math.abs(d[i + 2] - alt[i + 2])) / 3; } m.push({ t, hell: h / 2304, diff: f / 2304 }); alt = d; }
      const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); const ton = !!(v.webkitAudioDecodedByteCount || v.audioTracks?.length); return { D, W, H, m, ton, png: btoa(s) }; })()`);
    fs.writeFileSync(ziel, Buffer.from(r.png, 'base64')); return { dauer: r.D, breite: r.W, hoehe: r.H, bild: ziel, hinweise: auffaelliges(r.m, Math.min(r.D, Number(bis) || r.D)) };
  } finally { if (!w.isDestroyed()) w.destroy(); fs.rmSync(tmp, { force: true }); }
}
// Zwei Videos oeffnen und ausmessen: graue Bilder (30 je Sekunde) und Ton mit 8000 Werten je Sekunde fuer filmmass.mjs
const videoSeite = async (w, tmp, dateien) => { fs.mkdirSync(path.dirname(tmp), { recursive: true }); fs.writeFileSync(tmp, `<!doctype html><meta charset="utf-8">${dateien.map(d => `<video muted preload="auto" src="${pathToFileURL(d).href}"></video>`).join('')}`); w.webContents.setAudioMuted(true); await w.loadFile(tmp);
  return js(w, `(async () => { const l = [...document.querySelectorAll('video')]; await Promise.all(l.map(v => new Promise((r, x) => { if (v.readyState >= 2) return r(); v.onloadeddata = r; v.onerror = () => x(new Error(v.error?.message || 'Video')); setTimeout(() => x(new Error('Zeit')), 20000); }))); window.geh = (v, t) => new Promise(r => { t = Math.max(0, Math.min(t, v.duration - .015)); if (Math.abs(v.currentTime - t) < .0005) return r(); v.onseeked = r; v.currentTime = t; }); return l.map(v => [v.duration, v.videoWidth, v.videoHeight]); })()`); };
export async function einlesen(datei, { bis = 0, g = 96, fps = 30, signal, melden = () => {} } = {}) {
  const w = fenster(300, 200, { webSecurity: false }), tmp = path.join(path.dirname(datei), '.messung-' + Date.now() + '.html');
  try {
    const [[D, W, H]] = await videoSeite(w, tmp, [datei]), dauer = Math.min(D, bis > 0 ? bis : D, 180), n = Math.max(1, Math.round(dauer * fps)), alle = [];
    await js(w, `(() => { const c = new OffscreenCanvas(${g}, ${g}); window.q = c.getContext('2d', { willReadFrequently: true }); q.imageSmoothingQuality = 'high'; window.v0 = document.querySelector('video'); return 1; })()`);
    for (let a = 0; a < n; a += 45) { if (signal?.aborted) throw new Error('abgebrochen'); const b = Math.min(n, a + 45), x = Buffer.from(await js(w, `(async () => { const G = ${g}, u = new Uint8Array(G * G * ${b - a}); for (let i = ${a}; i < ${b}; i++) { await geh(v0, (i + .5) / ${fps}); q.drawImage(v0, 0, 0, G, G); const d = q.getImageData(0, 0, G, G).data; for (let j = 0; j < G * G; j++) u[(i - ${a}) * G * G + j] = .2126 * d[j * 4] + .7152 * d[j * 4 + 1] + .0722 * d[j * 4 + 2]; } let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); })()`), 'base64'); for (let i = 0; i < b - a; i++) alle.push(new Uint8Array(x.subarray(i * g * g, (i + 1) * g * g))); melden(Math.round(100 * b / n)); }
    let ton = null; try { const x = Buffer.from(await js(w, `(async () => { const b = await (await fetch(v0.src)).arrayBuffer(), c = new OfflineAudioContext(1, Math.max(1, Math.round(${dauer} * 8000)), 8000), a = await c.decodeAudioData(b), k = c.createBufferSource(); k.buffer = a; k.connect(c.destination); k.start(); const f = (await c.startRendering()).getChannelData(0), u = new Uint8Array(f.buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); })()`), 'base64'); ton = new Float32Array(x.buffer.slice(x.byteOffset, x.byteOffset + x.length)); } catch {}
    return { alle, ton, dauer, breite: W, hoehe: H };
  } finally { if (!w.isDestroyed()) w.destroy(); fs.rmSync(tmp, { force: true }); }
}
// Alle Bilder klein und in Farbe (RGB), fuer das Verfolgen von Dingen: { bilder, b, h, fps }
export async function einlesenFarbe(datei, { bis = 0, b = 240, fps = 30, signal, melden = () => {} } = {}) {
  const w = fenster(300, 200, { webSecurity: false }), tmp = path.join(path.dirname(datei), '.farbe-' + Date.now() + '.html'); try {
    const [[D, W, H]] = await videoSeite(w, tmp, [datei]), h = Math.max(32, Math.round(b * H / W / 2) * 2), n = Math.max(1, Math.round(Math.min(D, bis > 0 ? bis : D, 60) * fps)), bilder = []; await js(w, `(() => { const c = new OffscreenCanvas(${b}, ${h}); window.q = c.getContext('2d', { willReadFrequently: true }); q.imageSmoothingQuality = 'high'; window.v0 = document.querySelector('video'); return 1; })()`);
    for (let a = 0; a < n; a += 24) { if (signal?.aborted) throw new Error('abgebrochen'); const e = Math.min(n, a + 24), N = b * h * 3, x = Buffer.from(await js(w, `(async () => { const u = new Uint8Array(${N} * ${e - a}); for (let i = ${a}; i < ${e}; i++) { await geh(v0, (i + .5) / ${fps}); q.drawImage(v0, 0, 0, ${b}, ${h}); const d = q.getImageData(0, 0, ${b}, ${h}).data; let o = (i - ${a}) * ${N}; for (let j = 0; j < d.length; j += 4) { u[o++] = d[j]; u[o++] = d[j + 1]; u[o++] = d[j + 2]; } } let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); })()`), 'base64'); for (let i = 0; i < e - a; i++) bilder.push(new Uint8Array(x.subarray(i * N, (i + 1) * N))); melden(Math.round(100 * e / n)); }
    return { bilder, b, h, fps };
  } finally { if (!w.isDestroyed()) w.destroy(); fs.rmSync(tmp, { force: true }); }
}
// Bildpaare: links das Ergebnis, rechts die Vorlage, je Zeitpunkt
export async function nebeneinander(ergebnis, vorlage, zeiten, ziel) {
  const w = fenster(300, 200, { webSecurity: false }), tmp = path.join(path.dirname(ziel), '.paare-' + Date.now() + '.html');
  try {
    const [[, W, H]] = await videoSeite(w, tmp, [ergebnis, vorlage]), sp = 2, bw = W > H * 1.2 ? 440 : 360, bh = Math.round(bw * H / W);
    const png = await js(w, `(async () => { const [e, v] = document.querySelectorAll('video'), z = ${JSON.stringify(zeiten)}, sp = ${sp}, bw = ${bw}, bh = ${bh}, c = new OffscreenCanvas(sp * (bw * 2 + 10), Math.ceil(z.length / sp) * (bh + 26)), g = c.getContext('2d'); g.fillStyle = '#5a2a78'; g.fillRect(0, 0, c.width, c.height); g.font = 'bold 17px Segoe UI'; g.textBaseline = 'middle';
      for (let i = 0; i < z.length; i++) { const x = i % sp * (bw * 2 + 10), y = (i / sp | 0) * (bh + 26); await Promise.all([geh(e, z[i]), geh(v, z[i])]); g.fillStyle = '#fff'; g.fillText(z[i].toFixed(1) + ' s  ${tx('DEINS')}', x + 6, y + 13); g.fillText('${tx('VORLAGE')}', x + bw + 6, y + 13); if (z[i] < e.duration) g.drawImage(e, x + 1, y + 26, bw - 2, bh - 2); g.drawImage(v, x + bw + 1, y + 26, bw - 2, bh - 2); }
      const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); })()`);
    fs.writeFileSync(ziel, Buffer.from(png, 'base64')); return ziel;
  } finally { if (!w.isDestroyed()) w.destroy(); fs.rmSync(tmp, { force: true }); }
}
// Je Zeitpunkt EIN grosses Bild: links das eigene Foto, rechts dieselbe Sekunde der Vorlage. Acht kleine Paare auf einem Bogen verwechselte das Modell
export async function paareGross(fotos, vorlage, ordner, { bis = 0, breit = 672 } = {}) {
  const w = fenster(300, 200, { webSecurity: false }), tmp = path.join(ordner, '.gross-' + Date.now() + '.html'), l = [];
  try {
    const [[D, W, H]] = await videoSeite(w, tmp, [vorlage]), ende = Math.min(D, bis || D), bw = W >= H ? breit : Math.round(breit * W / H), bh = Math.round(bw * H / W);
    for (const f of fotos) { if (f.t > ende) continue; const png = await js(w, `(async () => { const v = document.querySelector('video'), i = new Image(); await new Promise((r, x) => { i.onload = r; i.onerror = () => x(new Error('Bild')); i.src = ${JSON.stringify(pathToFileURL(f.datei).href)}; }); await geh(v, ${f.t}); const c = new OffscreenCanvas(${bw * 2 + 12}, ${bh + 30}), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#5a2a78'; g.fillRect(0, 0, c.width, c.height); g.font = 'bold 20px Segoe UI'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText('${f.t.toFixed(1)} s  ${tx('DEINS')}', 8, 15); g.fillText('${f.t.toFixed(1)} s  ${tx('VORLAGE')}', ${bw + 20}, 15); g.drawImage(i, 0, 30, ${bw}, ${bh}); g.drawImage(v, ${bw + 12}, 30, ${bw}, ${bh}); const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/png' })).arrayBuffer()); let s = ''; for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode(...u.subarray(k, k + 32768)); return btoa(s); })()`);
      const z = path.join(ordner, `paar-${Date.now().toString(36)}-${f.t.toFixed(1)}s.png`); fs.writeFileSync(z, Buffer.from(png, 'base64')); l.push({ t: f.t, datei: z }); }
    return l;
  } finally { if (!w.isDestroyed()) w.destroy(); fs.rmSync(tmp, { force: true }); }
}
// Seite mit angehaltener Uhr oeffnen, damit jedes Bild genau zu seinem Zeitpunkt gehoert. In Echtzeit fotografiert war das Bild "15.2 s" in Wahrheit 14.9 s:
// Bei Schnitten alle 0.66 s zeigte das die falsche Einstellung, und das Modell suchte Fehler, die es nicht gab (27.12.2026)
async function filmSeite(url, breite, hoehe) {
  const g = passend(breite, hoehe), s = fenster(g.width, g.height, g.web), fehler = new Map(), log = [], merk = t => { t = String(t).slice(0, 400); if (!/Electron Security Warning|deprecated|favicon/i.test(t)) fehler.set(t, (fehler.get(t) || 0) + 1); };
  try {
    s.webContents.setFrameRate(60); s.webContents.setAudioMuted(true); s.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    s.webContents.on('console-message', (e, st, text) => { const n = e.level ?? st, m = String(e.message ?? text); if (n === 'error' || n === 3) merk(`${m}${e.lineNumber ? ` (${path.basename(String(e.sourceId || '').split('?')[0])}:${e.lineNumber})` : ''}`); else if ((n === 'info' || n === 1) && !/Electron Security Warning/.test(m)) { log.push(m.slice(0, 4000)); if (log.length > 25) log.shift(); } });
    await s.loadURL('about:blank'); const d = s.webContents.debugger; d.attach('1.3'); await d.sendCommand('Page.enable'); await d.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: UHR });
    await Promise.race([s.loadURL(url), new Promise((_, x) => setTimeout(() => x(new Error(tx('Die Seite lädt nicht.'))), 30000))]); await js(s, 'document.fonts.ready.then(() => 1)');
    let dauer = 0; for (let i = 0; i < 60 && !dauer; i++) { dauer = Number(await js(s, 'Number(window.film?.dauer) || 0')); if (!dauer) await new Promise(r => setTimeout(r, 100)); }
    return { s, dauer, log, fehler: () => [...fehler].slice(0, 8).map(([t, n]) => n > 1 ? `${t} [${n}x]` : t) };
  } catch (e) { if (!s.isDestroyed()) s.destroy(); throw e; }
}
// Ist das eine Film-Seite (window.film oder raumfilm.js)? Nur dann gilt die angehaltene Uhr, andere Seiten laufen in Echtzeit
export function istFilm(url) { try { const f = decodeURIComponent(new URL(url).pathname).replace(/^\/(?=[a-z]:)/i, ''); return /^file:/i.test(url) && /window\.film|raumfilm\.js|flachfilm\.js|weltfilm\.js|nachher\.js/.test(fs.readFileSync(f, 'utf8')); } catch { return false; } }
// Fotos genau zu diesen Zeiten. { pfade: [{ t, datei }], fehler, log, dauer, leer }
export async function bilder(url, { breite = 1080, hoehe = 1080, zeiten = [1], ordner, signal }) {
  const q = await filmSeite(url, breite, hoehe); try {
    if (!q.dauer) return null; fs.mkdirSync(ordner, { recursive: true }); const stempel = new Date().toTimeString().slice(0, 8).replaceAll(':', ''), l = [];
    for (const [n, z] of [...new Set(zeiten)].sort((a, b) => a - b).entries()) { if (signal?.aborted) throw new Error('abgebrochen'); await js(q.s, `__uhr.stell(${Math.min(z, q.dauer - .01) * 1000}).then(() => 1)`); let b = await q.s.webContents.capturePage(); if (b.isEmpty()) b = await q.s.webContents.capturePage(); if (b.getSize().width !== breite || b.getSize().height !== hoehe) b = b.resize({ width: breite, height: hoehe, quality: 'best' }); const p = path.join(ordner, `${stempel}_${String(n + 1).padStart(2, '0')}_${z}s.png`); fs.writeFileSync(p, b.toPNG()); l.push({ t: z, datei: p }); }
    return { pfade: l, fehler: q.fehler(), log: q.log, dauer: q.dauer };
  } finally { if (!q.s.isDestroyed()) q.s.destroy(); }
}
// Fuer den Vergleich Teil fuer Teil: Graubilder (g x g) zu festen Zeiten und dazu, was die Seite dort zeigt
export async function teilbilder(url, { breite = 1080, hoehe = 1080, zeiten = [], g = 288, signal }) {
  const q = await filmSeite(url, breite, hoehe); try { if (!q.dauer) return null; const l = []; for (const z of [...new Set(zeiten)].sort((a, b) => a - b)) { if (signal?.aborted) throw new Error('abgebrochen'); if (z >= q.dauer) continue; await js(q.s, `__uhr.stell(${z * 1000}).then(() => 1)`); const d = (await q.s.webContents.capturePage()).resize({ width: g, height: g, quality: 'good' }).toBitmap(), u = new Uint8Array(g * g); for (let j = 0; j < g * g; j++) u[j] = .0722 * d[j * 4] + .7152 * d[j * 4 + 1] + .2126 * d[j * 4 + 2]; const inhalt = await js(q.s, `(() => window.film?.inhalt ? window.film.inhalt(${z}) : [])()`).catch(() => []); l.push({ t: z, grau: u, inhalt: inhalt || [] }); } return l; } finally { if (!q.s.isDestroyed()) q.s.destroy(); }
}
// Farbbilder der Seite zu festen Zeiten, klein (b Punkte breit), dazu was die Seite selbst ueber ihre Welten meldet (weltfilm.js)
export async function weltbilder(url, { breite = 1080, hoehe = 1080, zeiten = [], b = 240, signal, melden = () => {} }) {
  const q = await filmSeite(url, breite, hoehe); try { if (!q.dauer) return { bilder: [], welten: null, fehler: q.fehler(), log: q.log, dauer: 0 }; const l = [], h = Math.round(b * hoehe / breite), Z = [...new Set(zeiten)].sort((x, y) => x - y).filter(z => z < q.dauer); for (const [n, z] of Z.entries()) { if (signal?.aborted) throw new Error('abgebrochen'); await js(q.s, `__uhr.stell(${z * 1000}).then(() => 1)`); const r = (await q.s.webContents.capturePage()).resize({ width: b, height: h, quality: 'good' }).toBitmap(), d = new Uint8Array(b * h * 3); for (let j = 0; j < b * h; j++) { d[j * 3] = r[j * 4 + 2]; d[j * 3 + 1] = r[j * 4 + 1]; d[j * 3 + 2] = r[j * 4]; } l.push({ t: z, d, b, h, inhalt: await js(q.s, `(() => window.film?.inhalt ? window.film.inhalt(${z}) : [])()`).catch(() => []) }); melden(Math.round(100 * (n + 1) / Z.length)); }
    return { bilder: l, welten: await js(q.s, '(() => window.film?.welten ? window.film.welten() : null)()').catch(() => null), fehler: q.fehler(), log: q.log, dauer: q.dauer }; } finally { if (!q.s.isDestroyed()) q.s.destroy(); }
}
// Schnellmessung ohne Aufnahme: dieselben grauen Kleinbilder wie einlesen(), direkt aus der Seite. Sekunden statt Minuten, darum nach jeder Aenderung
export async function probe(url, { breite = 1080, hoehe = 1080, g = 96, fps = 30, signal, melden = () => {} } = {}) {
  const q = await filmSeite(url, breite, hoehe); try {
    if (!q.dauer) throw new Error(tx('Die Seite setzt kein window.film = { dauer, zeit }.')); const n = Math.max(1, Math.round(Math.min(q.dauer, 180) * fps)), alle = [];
    const art = await js(q.s, `(() => { const c = [...document.querySelectorAll('canvas')].filter(x => x.width > 200), n = document.querySelectorAll('body *:not(script):not(style):not(canvas)').length; if (c.length !== 1 || n > 2 || typeof window.film?.zeit !== 'function') return 'foto'; const o = document.createElement('canvas'); o.width = o.height = ${g}; window.__g = o.getContext('2d', { willReadFrequently: true }); __g.imageSmoothingQuality = 'high'; window.__c = c[0]; return 'leinwand'; })()`);
    for (let a = 0; a < n; a += 15) { if (signal?.aborted) throw new Error('abgebrochen'); const e = Math.min(n, a + 15);
      if (art === 'leinwand') { const x = Buffer.from(await js(q.s, `(async () => { const G = ${g}, u = new Uint8Array(G * G * ${e - a}); for (let i = ${a}; i < ${e}; i++) { await window.film.zeit((i + .5) / ${fps}, 2); __g.drawImage(__c, 0, 0, G, G); const d = __g.getImageData(0, 0, G, G).data; for (let j = 0; j < G * G; j++) u[(i - ${a}) * G * G + j] = .2126 * d[j * 4] + .7152 * d[j * 4 + 1] + .0722 * d[j * 4 + 2]; } let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); })()`), 'base64'); for (let i = 0; i < e - a; i++) alle.push(new Uint8Array(x.subarray(i * g * g, (i + 1) * g * g))); }
      else for (let i = a; i < e; i++) { await js(q.s, `__uhr.stell(${(i + .5) * 1000 / fps}).then(() => 1)`); const d = (await q.s.webContents.capturePage()).resize({ width: g, height: g, quality: 'good' }).toBitmap(), u = new Uint8Array(g * g); for (let j = 0; j < g * g; j++) u[j] = .0722 * d[j * 4] + .7152 * d[j * 4 + 1] + .2126 * d[j * 4 + 2]; alle.push(u); }
      melden(Math.round(100 * e / n)); }
    const inhalte = await js(q.s, `(() => { if (typeof window.film?.inhalt !== 'function') return null; const l = []; for (let t = .25; t < ${n / fps}; t += .5) l.push({ t, l: window.film.inhalt(t) }); return l; })()`).catch(() => null);
    return { alle, ton: null, dauer: n / fps, breite, hoehe, log: q.log, fehler: q.fehler(), art, inhalte };
  } finally { if (!q.s.isDestroyed()) q.s.destroy(); }
}
// Einzelbilder fuer den Video-Blick des Modells: rund 100 Bild-Tokens je Bild (Vielfache von 32 Punkten), gleichmaessig verteilt
export async function folge(datei, { von = 0, bis = 0, zahl = 24, ordner, gross = 1, hell = 1, zeiten = null }) {
  const w = fenster(300, 200, { webSecurity: false }), tmp = path.join(ordner, '.folge-' + Date.now() + '.html');
  try {
    const [[D, W, H]] = await videoSeite(w, tmp, [datei]), a = Math.max(0, von), b = Math.min(D, bis || D), k = Math.sqrt(102400 * gross / (W * H)), bw = Math.max(64, Math.round(W * k / 32) * 32), bh = Math.max(64, Math.round(H * k / 32) * 32), n = zeiten ? zeiten.length : Math.max(2, Math.min(48, Math.round(zahl))), l = [];
    await js(w, `(() => { const c = window.c0 = document.createElement('canvas'); c.width = ${bw}; c.height = ${bh}; window.q = c.getContext('2d'); q.imageSmoothingQuality = 'high'; ${hell > 1 ? `q.filter = 'brightness(${hell})';` : ''} window.v0 = document.querySelector('video'); return 1; })()`);
    for (let i = 0; i < n; i++) { const t = zeiten ? zeiten[i] : a + (b - a) * (i + .5) / n, x = await js(w, `(async () => { await geh(v0, ${t}); q.drawImage(v0, 0, 0, ${bw}, ${bh}); return c0.toDataURL('image/jpeg', .88).split(',')[1]; })()`), p = path.join(ordner, `v${Date.now().toString(36)}${i}.jpg`); fs.writeFileSync(p, Buffer.from(x, 'base64')); l.push({ t, datei: p }); }
    return { bilder: l, dauer: D, von: a, bis: b };
  } finally { if (!w.isDestroyed()) w.destroy(); fs.rmSync(tmp, { force: true }); }
}
// ---------- Mess-Labor: Code des Modells laeuft in einem eigenen Fenster ohne Netz, ohne Dateien und ohne Node ----------
let labor = null; const laborZu = () => { clearTimeout(labor?.uhr); if (labor && !labor.w.isDestroyed()) labor.w.destroy(); labor = null; };
export async function laborRechnen(quellen, code, { signal, frist = 30000 } = {}) {
  if (!labor || labor.w.isDestroyed()) { const w = fenster(200, 150); w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', e => e.preventDefault()); await w.loadURL('about:blank'); w.webContents.session.webRequest.onBeforeRequest((d, r) => r({ cancel: !/^(about|devtools):/.test(d.url) })); labor = { w, da: new Map(), uhr: 0 };
    const q = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'labor.mjs'), 'utf8').split('// ---------- Die Analyse der Vorlage')[0].replace(/^export /gm, ''); await w.webContents.executeJavaScript(`(() => { ${q}; window.Film = Film; window.anpassen = anpassen; window.Q = {}; return 1; })()`); }
  clearTimeout(labor.uhr); labor.uhr = setTimeout(laborZu, 300000); const w = labor.w;
  for (const [n, f] of Object.entries(quellen)) { if (labor.da.get(n) === f.key) continue; await w.webContents.executeJavaScript(`window.T = []; 1`); for (let i = 0; i < f.alle.length; i += 30) { if (signal?.aborted) throw new Error('abgebrochen'); const b = Buffer.concat(f.alle.slice(i, i + 30).map(x => Buffer.from(x.buffer, x.byteOffset, x.length))).toString('base64'); await w.webContents.executeJavaScript(`(() => { const s = atob('${b}'), G = ${f.g * f.g}; for (let i = 0; i < s.length; i += G) { const u = new Uint8Array(G); for (let j = 0; j < G; j++) u[j] = s.charCodeAt(i + j); T.push(u); } return 1; })()`); } await w.webContents.executeJavaScript(`Q['${n}'] = Film({ alle: T, g: ${f.g}, fps: 30, dauer: ${f.dauer} }); delete window.T; 1`); labor.da.set(n, f.key); }
  const lauf = w.webContents.executeJavaScript(`(() => { const l = [], t = x => typeof x === 'string' ? x : JSON.stringify(x), print = (...a) => { if (l.length < 400) l.push(a.map(t).join(' ')); }; try { const r = new Function('V', 'M', 'anpassen', 'print', 'console', ${JSON.stringify(String(code).replace(/^(\s*)(?:const|let)\s+(?=[A-Za-z_$][\w$]*\s*=)/gm, '$1var ').replace(/^var\s+([A-Za-z_$][\w$]*)\s*=/gm, 'var $1 = window.$1 ='))})(Q.V, Q.M, anpassen, print, { log: print }); if (r !== undefined) print(r); } catch (e) { print('FEHLER: ' + (e && e.message || e)); } return l.join('\\n'); })()`);
  let uhr; const aus = await Promise.race([lauf, new Promise(r => { uhr = setTimeout(() => r(null), frist); }), new Promise((_, x) => signal?.addEventListener('abort', () => x(new Error('abgebrochen')), { once: true }))]).finally(() => clearTimeout(uhr)); if (aus === null) { laborZu(); return `FEHLER: laenger als ${frist / 1000} Sekunden gerechnet, abgebrochen. Weniger Zeitpunkte oder kleinere Kaesten nehmen.`; } return aus;
}
// ---------- Bild in Teile zerlegen (kern/zerlegen.mjs): rechnet in einem eigenen Fenster, damit die App nicht stockt ----------
// ohne: Kaesten, die wegfallen (Logo eines Dienstes). Ergebnis: teile, dazu zwei Bilder: Uebersicht mit Nummern und alle Textzeilen vergroessert
export async function zerlegeBild(datei, { ohne = [], kante = 1200 } = {}) {
  const w = fenster(200, 150); try { await w.loadURL('about:blank'); w.webContents.session.webRequest.onBeforeRequest((d, r) => r({ cancel: !/^(about|data|devtools):/.test(d.url) }));
    const q = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'zerlegen.mjs'), 'utf8').replace(/^export /gm, ''), d = 'data:image/' + (/\.jpe?g$/i.test(datei) ? 'jpeg' : 'png') + ';base64,' + fs.readFileSync(datei).toString('base64');
    return await js(w, `(async () => { ${q}
      const i = new Image(); i.src = ${JSON.stringify(d)}; await i.decode(); const k = Math.min(1, ${kante} / Math.max(i.width, i.height)) < 1 ? ${kante} / Math.max(i.width, i.height) : Math.min(2, ${kante} / Math.max(i.width, i.height)), b = Math.round(i.width * k), h = Math.round(i.height * k), c = document.createElement('canvas'); c.width = b; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, b, h); const p = x.getImageData(0, 0, b, h).data, e = new Uint8Array(b * h * 3); for (let j = 0; j < b * h; j++) { e[j * 3] = p[j * 4]; e[j * 3 + 1] = p[j * 4 + 1]; e[j * 3 + 2] = p[j * 4 + 2]; }
      const T = zerlegen({ b, h, d: e }, { ohne: ${JSON.stringify(ohne)} }), raus = c => c.toDataURL('image/png').split(',')[1];
      // Uebersicht: Bild abgedunkelt, Kaesten mit Nummern. Texte rosa, Linien blau, groessere Flaechen gelb
      x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 0, b, h); const fs = Math.max(13, Math.round(b * .013)); x.font = 'bold ' + fs + 'px Arial'; x.textBaseline = 'top'; const malen = (t, f) => { const [x0, y0, x1, y1] = t.kasten; x.strokeStyle = f; x.lineWidth = 2; x.strokeRect(x0 * b, y0 * h, (x1 - x0) * b, (y1 - y0) * h); const m = x.measureText(t.id).width + 6, X = Math.min(b - m, x0 * b), Y = Math.max(0, y0 * h - fs - 3); x.fillStyle = f; x.fillRect(X, Y, m, fs + 3); x.fillStyle = '#000'; x.fillText(t.id, X + 3, Y + 1); };
      for (const f of T.flaechen.slice(1, 26)) malen(f, '#ffd84a'); for (const l of T.linien.slice(0, 16)) malen(l, '#5ad1ff'); for (const l of T.texte.slice(0, 40)) malen(l, '#ff6ad5'); const uebersicht = raus(c);
      // Textblatt: jede Zeile gross und mit Nummer, damit sie sich lesen laesst
      const l = T.texte.slice(0, 40), Z = 58, sp = l.length > 14 ? 2 : 1, W = 1300 / sp, a = document.createElement('canvas'); a.width = 1300; a.height = Math.max(1, Math.ceil(l.length / sp)) * Z; const y = a.getContext('2d'); y.fillStyle = '#333'; y.fillRect(0, 0, a.width, a.height); y.imageSmoothingQuality = 'high'; y.font = 'bold 22px Arial'; y.textBaseline = 'middle';
      l.forEach((t, n) => { const X = (n % sp) * W, Y = Math.floor(n / sp) * Z, [x0, y0, x1, y1] = t.kasten, r = (y1 - y0) * .25, sx = Math.max(0, x0 - r) * i.width, sy = Math.max(0, y0 - r) * i.height, sw = Math.min(1, x1 + r) * i.width - sx, sh = Math.min(1, y1 + r) * i.height - sy, g = Math.min((W - 80) / sw, (Z - 8) / sh); y.fillStyle = '#ff6ad5'; y.fillText(t.id, X + 6, Y + Z / 2); y.drawImage(i, sx, sy, sw, sh, X + 62, Y + 4, sw * g, sh * g); });
      return { teile: T, uebersicht, texte: l.length ? raus(a) : null, breite: i.width, hoehe: i.height }; })()`);
  } finally { if (!w.isDestroyed()) w.destroy(); }
}
