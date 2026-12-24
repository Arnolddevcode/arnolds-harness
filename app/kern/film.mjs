// Videos: eine Webseite Bild fuer Bild als MP4 aufnehmen und fertige Videos ansehen. Alles mit dem eingebauten Chromium, ohne ffmpeg.
// Beim Aufnehmen steht die Uhr der Seite still und wird je Bild weitergestellt. Darum ruckelt nichts, egal wie lange ein Bild zum Zeichnen braucht.
import { tx } from './sprache.mjs';
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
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
    await new Promise(r => raf(() => raf(r)));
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
export async function aufnehmen(url, { ziel, breite = 1920, hoehe = 1080, fps = 30, sekunden = 0, signal, melden = () => {} }) {
  breite = Math.round(breite / 2) * 2; hoehe = Math.round(hoehe / 2) * 2; const g = passend(breite, hoehe), s = fenster(g.width, g.height, g.web), k = fenster(200, 200), fehler = new Map(), t0 = Date.now(), leer = path.join(path.dirname(ziel), '.kodierer-' + Date.now() + '.html'); let weg = false; const halt = () => { weg = true; }; signal?.addEventListener('abort', halt, { once: true });
  const merk = t => { t = String(t).slice(0, 400); if (!/Electron Security Warning|deprecated|favicon/i.test(t)) fehler.set(t, (fehler.get(t) || 0) + 1); };
  try {
    s.webContents.setFrameRate(60); s.webContents.setAudioMuted(true); s.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    s.webContents.on('console-message', (e, st, text) => { if ((e.level ?? st) === 'error' || (e.level ?? st) === 3) merk(`${e.message ?? text}${e.lineNumber ? ` (${path.basename(String(e.sourceId || '').split('?')[0])}:${e.lineNumber})` : ''}`); });
    await s.loadURL('about:blank'); const d = s.webContents.debugger; d.attach('1.3');      // ohne geladene Seite antwortet der Debugger nie
    await d.sendCommand('Page.enable'); await d.sendCommand('Page.addScriptToEvaluateOnNewDocument', { source: UHR });
    await Promise.race([s.loadURL(url), new Promise((_, x) => setTimeout(() => x(new Error(tx('Die Seite lädt nicht.'))), 30000))]); fs.mkdirSync(path.dirname(ziel), { recursive: true }); fs.writeFileSync(leer, '<!doctype html>'); await k.loadFile(leer); await k.webContents.executeJavaScript(KODIERER);      // WebCodecs gibt es nur auf sicheren Seiten: Datei ja, about:blank nein
    await js(s, 'document.fonts.ready.then(() => 1)'); { const w = await js(s, '[innerWidth, innerHeight]'); if (Math.abs(w[0] - breite) > 3 || Math.abs(w[1] - hoehe) > 3) throw new Error(tx`Die Seite hat ${w.join('x')} statt ${breite}x${hoehe} Punkte.`); } const dauer = Number(sekunden) || Number(await js(s, 'Number(window.film?.dauer) || 0')); if (!(dauer > 0)) throw new Error(tx('Wie lang ist das Video? Gib sekunden an oder setze window.film = { dauer: 20 } in der Seite.')); if (dauer > 600) throw new Error(tx('Höchstens 10 Minuten.'));
    const n = Math.max(1, Math.round(dauer * fps)); await js(k, `K.start(${breite}, ${hoehe}, ${fps}, ${Math.round(Math.min(40e6, breite * hoehe * fps * .16))})`);
    for (let i = 0; i < n; i++) {
      if (weg) throw new Error('abgebrochen'); await js(s, `__uhr.stell(${i * 1000 / fps}).then(() => 1)`);
      let b = await s.webContents.capturePage(); if (b.isEmpty()) b = await s.webContents.capturePage(); if (b.getSize().width !== breite || b.getSize().height !== hoehe) b = b.resize({ width: breite, height: hoehe, quality: 'best' }); await js(k, `K.bild('${b.toJPEG(96).toString('base64')}')`); if (i % fps === 0) melden(Math.round(100 * i / n));
    }
    const e = await js(k, 'K.ende()'), teile = []; for (let i = 0; i < e.n; i += 60) for (const [key, x] of await js(k, `K.hol(${i}, ${i + 60})`)) teile.push({ key, d: Buffer.from(x, 'base64') });
    let ton = null, tonFehler = '';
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
