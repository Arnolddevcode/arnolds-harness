// Alles, was beim Start einmal aufgeht: was in dieser Version neu ist, die Frage nach der Optimierung, die Wahl zwischen Arnold und
// Modellen, die schon auf dem PC sind, und was das Kreuz am Fenster tun soll.
import { tx, LOKAL } from './sprache.js';
let k; export const bereit = o => { k = o; };                 // { ruf, dialog, el, einst, optimieren, einrichten, verb, geaendert }
const ruhig = () => k.einst.animation === false || matchMedia('(prefers-reduced-motion: reduce)').matches;
const klemm = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), raus = t => 1 - Math.pow(1 - klemm(t), 4), farbe = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

// Zeichenflaeche, die nur laeuft, solange sie zu sehen ist
function flaeche(b, malen) {
  const c = k.el('canvas'); c.setAttribute('aria-hidden', 'true'); b.append(c); const x = c.getContext('2d'), t0 = performance.now(); let id = 0;
  const bild = j => { if (!c.isConnected) return; id = requestAnimationFrame(bild); const d = Math.min(devicePixelRatio || 1, 2), w = c.clientWidth, h = c.clientHeight; if (!w) return; if (c.width !== Math.round(w * d) || c.height !== Math.round(h * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); malen(x, w, h, (j - t0) / 1000); };
  id = requestAnimationFrame(bild); return () => cancelAnimationFrame(id);
}
const din = (x, g, dick = 600) => { x.font = `${dick} ${g}px Bahnschrift, "Segoe UI", sans-serif`; try { x.fontStretch = 'semi-condensed'; } catch {} };

// ---------- Neu in 1.6.0 ----------
const CODE = `export function plan(tasks, now = Date.now()) {\n  const open = tasks.filter(t => !t.done);\n  open.sort((a, b) => a.due - b.due || b.weight - a.weight);\n  const day = 86_400_000, result = [];\n  let time = now;\n  for (const task of open) {\n    const start = Math.max(time, task.from ?? now);\n    const end = start + task.minutes * 60_000;\n    if (end > task.due + day) {\n      result.push({ ...task, late: true });\n      continue;\n    }\n    result.push({ ...task, start, end });\n    time = end + 5 * 60_000;\n  }\n  return result;\n}\n\nexport const free = (list, from, to) =>\n  list.reduce((sum, t) => sum - (t.end - t.start), to - from);\n\n`.repeat(6);
// Beide Versionen schreiben denselben Text im echten Tempo ihrer Messung (Testlaptop mit RTX 5060)
const TEMPO = [['1.5.6', 38], ['1.6.0', 102]];
function rennen(b) {
  const runde = 7.5; return flaeche(b, (x, w, h, t) => {
    if (ruhig()) t = 5; const u = t % runde, sp = w / 2, zeile = 15.5, weg = u > runde - .4 ? (runde - u) / .4 : 1; TEMPO.forEach(([v, tps], i) => {
      const l = i * sp, z = CODE.slice(0, Math.floor(klemm(u - .4, 0, 9) * tps * 3.4)).split('\n'), hoch = h - 74, platz = Math.floor(hoch / zeile), ab = Math.max(0, z.length - platz); if (i) { x.fillStyle = farbe('--flaeche'); x.fillRect(l, 0, sp, h); }
      x.globalAlpha = weg; x.save(); x.beginPath(); x.rect(l, 14, sp - 18, hoch); x.clip(); x.font = '11.5px "Cascadia Mono", Consolas, monospace'; x.textAlign = 'left'; x.fillStyle = i ? farbe('--text') : farbe('--leise'); z.slice(ab).forEach((q, n) => x.fillText(q, l + 22, 26 + n * zeile)); const letzte = z.at(-1), y = 26 + (z.length - 1 - ab) * zeile; x.fillStyle = farbe('--schreibt'); x.fillRect(l + 23 + x.measureText(letzte).width, y - 9, 6, 12); x.restore();
      din(x, 15); x.fillStyle = farbe('--leise'); x.fillText(v, l + 22, h - 20); din(x, 30); x.textAlign = 'right'; x.fillStyle = i ? farbe('--schreibt') : farbe('--leise'); x.fillText(Math.round(tps * raus((u - .4) / .8)), l + sp - 74, h - 17); din(x, 15); x.fillText('tok/s', l + sp - 24, h - 20); x.textAlign = 'left';
      const n = 26; for (let j = 0; j < n; j++) { x.globalAlpha = weg * (.3 + .7 * j / n); x.fillRect(l + 74 + j * 6, h - 16 - (2 + 24 * tps / 130 * (.7 + .3 * Math.sin(t * 9 + j * 1.3)) * klemm((u - .4) * 4 - (n - j) * .02)), 4, 2 + 24 * tps / 130 * (.7 + .3 * Math.sin(t * 9 + j * 1.3)) * klemm((u - .4) * 4 - (n - j) * .02)); } x.globalAlpha = 1;
    });
  });
}
// Vorher und nachher, mit der Maus oder den Pfeiltasten verschiebbar
function schieber(b) {
  const g = k.el('div', 'schieber'), a = k.el('img'), n = k.el('img'), r = k.el('input'); a.src = 'neues/haus-alt.webp'; n.src = 'neues/haus-neu.webp'; a.alt = tx('Häuser an einer Straße, gebaut von Version 1.5.6'); n.alt = tx('Dieselbe Aufgabe, gebaut von Version 1.6.0'); r.type = 'range'; r.min = 0; r.max = 100; r.value = 88; r.step = .5; r.ariaLabel = tx('Vorher und nachher verschieben'); const s1 = k.el('span', 'links'), s2 = k.el('span', 'rechts'); s1.textContent = '1.5.6'; s2.textContent = '1.6.0'; g.append(n, a, k.el('i'), s1, s2, r); b.append(g);
  const setz = v => g.style.setProperty('--x', v + '%'); let id = 0, frei = false; setz(88); r.oninput = () => { frei = true; setz(r.value); }; r.onpointerdown = () => { frei = true; };
  const t0 = performance.now(), lauf = j => { if (!g.isConnected || frei) return; const t = (j - t0) / 1000, v = t < .7 ? 88 : t < 2.6 ? 88 - 70 * (1 - Math.pow(1 - (t - .7) / 1.9, 3)) : 50 - 32 * Math.cos((t - 2.6) * .55); setz(v); r.value = v; id = requestAnimationFrame(lauf); }; if (ruhig()) setz(50); else id = requestAnimationFrame(lauf); return () => cancelAnimationFrame(id);
}
const video = b => { const i = k.el('img', 'voll'); i.src = 'neues/video.webp'; i.alt = tx('Ausschnitt aus einem Werbevideo, das das lokale Modell gebaut hat'); b.append(i); };
function werkbank(b) {
  const l = k.el('ul', 'pruefreihe'), P = [tx('App-Dateien'), tx('Einstellungen'), tx('Gespräche'), tx('Engine'), tx('Modell-Server'), tx('Updates')]; P.forEach((p, i) => { const z = k.el('li'), s = k.el('span'), e = k.el('em'); s.textContent = p; e.textContent = i === 3 ? tx('behoben') : tx('in Ordnung'); if (i === 3) z.className = 'repariert'; z.style.setProperty('--n', i); z.append(k.el('i'), s, e); l.append(z); }); b.append(l);
}
// Suche nach der besten Einstellung: Saeulen probieren sich durch, die hoechste leuchtet
function suche(b) {
  const W = [.46, .58, .71, .64, .92, .83, .55]; return flaeche(b, (x, w, h, t) => { if (ruhig()) t = 9; const u = t % 9, n = W.length, br = 46, l = 26, ges = n * br + (n - 1) * l, x0 = (w - ges) / 2, boden = h - 58; W.forEach((v, i) => { const da = klemm((u - .3 - i * .62) / .55), sieger = i === 4 && u > 5.1, weg = u > 5.1 && i !== 4 ? 1 - .72 * raus((u - 5.1) / .7) : 1, q = raus(da) * v * (h - 120) * (1 + .03 * Math.sin(t * 12 + i) * (da > 0 && da < 1 ? 1 : 0)); x.globalAlpha = weg * (u > 8.6 ? (9 - u) / .4 : 1); x.fillStyle = sieger ? farbe('--schreibt') : da < 1 && da > 0 ? farbe('--liest') : farbe('--linie'); x.fillRect(x0 + i * (br + l), boden - q, br, q); if (sieger) { din(x, 21); x.textAlign = 'center'; x.globalAlpha = raus((u - 5.3) / .5); x.fillText(tx('schnellste'), x0 + i * (br + l) + br / 2, boden - q - 14); } }); x.globalAlpha = 1; x.fillStyle = farbe('--linie'); x.fillRect(x0 - 20, boden, ges + 40, 1); });
}
const NEU = {
  '1.6.0': [
    { buehne: rennen, titel: tx('Schreibt bis zu 2,7-mal so schnell'), text: tx('Beide Seiten laufen im echten Tempo: 38 gegen 102 Tokens je Sekunde, gemessen auf unserem Testlaptop mit RTX 5060. Lange Texte liest das Modell dort 3,8-mal so schnell. Am meisten gewinnt, wessen CPU Windows bisher gebremst hat.') },
    { buehne: schieber, titel: tx('Baut gründlicher'), text: tx('Derselbe Auftrag, zweimal vom lokalen Modell gebaut. Rechts hat es sein Ergebnis am Ende mehrmals gegen den Auftrag geprüft und nachgebessert. Das macht jetzt Ultracode, der Modus für große Aufträge. Es dauert deutlich länger, du schaltest es unten beim Denken ein.') },
    { buehne: video, titel: tx('Macht fertige Videos'), text: tx('Werbung, Erklärvideos und Trailer als MP4 mit Musik, dazu animierte Kurzfilme mit Blender. Diesen Ausschnitt hat das Modell auf einem Laptop selbst gebaut, das ganze Video in 14 Minuten.') },
    { buehne: werkbank, titel: tx('Findet Fehler und repariert sie'), text: tx('Die App prüft sich nach jedem Start selbst und behebt Harmloses gleich. Von Hand geht es in den Einstellungen unter Reparatur. Neu sind auch drei Modellgrößen, das Nachbauen von Bildern und die Suche nach Modellen, die du schon hast.') }
  ]
};
const FRAGE = () => ({ buehne: suche, frage: true, titel: tx('Soll ich Qwen auf deinen PC abstimmen?'), text: tx('Ich lade das Modell mehrmals mit anderen Einstellungen, messe das Tempo und behalte die schnellste. Die Antworten bleiben gleich gut. Das dauert 5 bis 12 Minuten, so lange kann Qwen nicht antworten. Schließ am besten das Netzteil an.') });

// Fenster mit Buehne oben, Text darunter und einem Takt als Fortschritt. Gibt true zurueck, wenn optimiert werden soll
function vorfuehren(seiten) {
  return new Promise(res => {
    const d = k.dialog('neues', '<div class="buehne"></div><div class="neuText" aria-live="polite"><h2></h2><p></p></div><div class="neuFuss"><div class="neuTakt" role="group"></div><button class="knopf" data-weg></button><button class="knopf haupt" data-vor></button></div>'), q = s => d.querySelector(s), b = q('.buehne'), takt = q('.neuTakt'); let i = 0, halt = null, ja = false;
    seiten.forEach((s, n) => { const g = k.el('button'); g.ariaLabel = s.titel; for (let j = 0; j < 7; j++) { const x = k.el('i'); x.style.height = 5 + 13 * Math.abs(Math.sin(n * 2.3 + j * 1.1)) + 'px'; g.append(x); } g.onclick = () => zeig(n); takt.append(g); }); if (seiten.length < 2) takt.classList.add('leer');
    const zeig = n => { halt?.(); i = n; const s = seiten[i], neu = k.el('div', 'buehne'); d.querySelector('.buehne').replaceWith(neu); halt = s.buehne(neu) || null; q('h2').textContent = s.titel; q('p').textContent = s.text; q('.neuText').classList.remove('auf'); void d.offsetWidth; q('.neuText').classList.add('auf'); [...takt.children].forEach((g, j) => { g.classList.toggle('war', j < i); g.classList.toggle('ist', j === i); g.ariaCurrent = j === i ? 'step' : null; });
      const v = q('[data-vor]'), w = q('[data-weg]'), ende = i === seiten.length - 1; v.textContent = s.frage ? tx('Jetzt abstimmen') : ende ? tx('Los geht’s') : tx('Weiter'); w.textContent = s.frage ? tx('Später') : tx('Überspringen'); w.hidden = ende && !s.frage; v.focus(); };
    q('[data-vor]').onclick = () => { if (seiten[i].frage) { ja = true; d.close(); } else if (i < seiten.length - 1) zeig(i + 1); else d.close(); };
    q('[data-weg]').onclick = () => { const f = seiten.findIndex(s => s.frage); if (seiten[i].frage || f < 0) d.close(); else zeig(f); };      // Ueberspringen fuehrt noch an der Frage vorbei, sonst sieht sie nie jemand
    const tasten = e => { if (e.target.type === 'range') return; if (e.key === 'ArrowRight' && i < seiten.length - 1) zeig(i + 1); if (e.key === 'ArrowLeft' && i) zeig(i - 1); }; d.addEventListener('keydown', tasten);
    d.addEventListener('close', () => { d.removeEventListener('keydown', tasten); halt?.(); res(ja); }, { once: true }); zeig(0);
  });
}
// Optimieren anbieten: nur mit eingerichtetem eigenem Modell und nur einmal. Danach steht es weiter in den Einstellungen
const fragbar = () => !k.einst.optimierGefragt && k.verb().server?.eingerichtet && !k.verb().server?.optimiert;
const gefragt = () => { k.einst.optimierGefragt = true; k.ruf('einstSetzen', { optimierGefragt: true }).catch(() => {}); };
export async function neuigkeiten(version, { vonHand = false } = {}) {
  const v = NEU[version] ? version : Object.keys(NEU).at(-1), mit = !vonHand && fragbar(), ja = await vorfuehren([...NEU[v], ...(mit ? [FRAGE()] : [])]); if (!vonHand) k.ruf('neuheitenGesehen').catch(() => {}); if (mit) gefragt(); if (ja) k.optimieren(true); return ja;
}
export async function optimierFrage() { if (!fragbar()) return ''; gefragt(); const ja = await vorfuehren([FRAGE()]); if (ja) k.optimieren(true); return ja ? 'ja' : 'nein'; }

// ---------- Womit arbeiten? Arnold oder ein Modell, das schon da ist ----------
export async function modellwahl(funde, { vonHand = false } = {}) {
  const f = funde.filter(x => x.modelle.length); return new Promise(res => {
    const d = k.dialog('modellwahl', `<h2></h2><p class="einl"></p><div class="modellListe"></div><p class="klein" role="status"></p><div class="knoepfe"><button class="knopf" data-zu></button><button class="knopf haupt"></button></div>`), w = d.querySelector('.modellListe'), los = d.querySelector('.haupt'), st = d.querySelector('.klein'); let gewaehlt = null, weiter = false;
    d.querySelector('h2').textContent = f.length ? tx('Auf deinem PC sind schon Modelle') : tx('Keine anderen Modelle gefunden'); d.querySelector('.einl').textContent = f.length ? tx('Du kannst sofort mit einem davon anfangen oder Arnold laden. Wechseln geht jederzeit.') : tx('Weder Ollama noch LM Studio, llama.cpp, Jan, KoboldCpp oder vLLM haben Modelle, die ich hier sehe.'); d.querySelector('[data-zu]').textContent = vonHand ? tx('Schließen') : tx('Später');
    const eintrag = (n, titel, klein, wert, { empfohlen, zu } = {}) => { const l = k.el('label', zu ? 'zu' : ''), r = k.el('input'), s = k.el('span'), h = k.el('small'); r.type = 'radio'; r.name = 'wahl'; r.disabled = !!zu; r.onchange = () => { gewaehlt = wert; los.textContent = wert.arnold ? tx('Arnold einrichten') : wert.f.laeuft ? tx('Damit anfangen') : tx`${wert.f.name} starten`; los.disabled = false; st.textContent = wert.arnold ? '' : wert.f.vorlage === 'ollama' ? tx('Ollama rechnet ab Werk oft nur mit einem kleinen Kontextfenster. Stell es in Ollama unter Settings auf mindestens 32K, sonst vergisst das Modell mitten in der Aufgabe.') : tx('Werkzeuge klappen je nach Modell unterschiedlich gut. Arnold ist mit dieser App getestet.'); }; h.textContent = klein; s.append(titel); if (empfohlen) { const e = k.el('b'); e.textContent = tx('empfohlen'); s.append(' ', e); } s.append(h); l.append(r, s); n.append(l); return r; };
    let erster = null; if (!vonHand || !k.verb().server?.eingerichtet) { erster = eintrag(w, 'Arnold', tx('Für diese App ausgesucht und mit ihr getestet: Werkzeuge, Bilder, langer Kontext. Einmal laden, dann ohne Internet.'), { arnold: true }, { empfohlen: true }); }
    for (const x of f) { const g = k.el('div', 'quelle'), t = k.el('h3'); t.textContent = x.laeuft ? x.name : tx`${x.name} (läuft gerade nicht)`; g.append(t); x.modelle.slice(0, 5).forEach(m => { const r = eintrag(g, m.anzeige || m.id, m.geht ? [m.gb ? m.gb.toLocaleString(LOKAL) + ' GB' : '', m.kontext ? tx`${Math.round(m.kontext / 1024)}K Kontext` : '', m.bilder ? tx('versteht Bilder') : ''].filter(Boolean).join(', ') || tx('lokal auf diesem PC') : m.grund, { f: x, m }, { zu: !m.geht }); erster ||= m.geht ? r : null; }); if (x.modelle.length > 5) { const p = k.el('p', 'klein'); p.textContent = tx`und ${x.modelle.length - 5} weitere, zu finden in den Einstellungen unter Modell`; g.append(p); } w.append(g); }
    if (erster) { erster.checked = true; erster.onchange(); erster.focus(); } else los.hidden = true;
    los.onclick = async () => { if (gewaehlt.arnold) { weiter = true; d.close(); k.einrichten(); return; } los.disabled = true; st.textContent = gewaehlt.f.laeuft ? '' : tx`${gewaehlt.f.name} wird gestartet`; try { const e = await k.ruf('modellAusFund', { vorlage: gewaehlt.f.vorlage, url: gewaehlt.f.url, id: gewaehlt.m.id }); Object.assign(k.einst, e); weiter = true; d.close(); k.geaendert(); } catch (e) { st.textContent = String(e.message).replace(/^.*Error: /, ''); los.disabled = false; } };
    d.addEventListener('close', () => res(weiter), { once: true });
  });
}
// ---------- Das Kreuz am Fenster ----------
export function schliessenFragen() {
  if (document.querySelector('#dialog').open && document.querySelector('#dialog').dataset.art === 'kreuz') return;
  const d = k.dialog('kreuz', '<h2></h2><p></p><div class="kreuzwahl"><button class="knopf" data-w="tray"><b></b><small></small></button><button class="knopf" data-w="ende"><b></b><small></small></button></div><p class="klein"></p>'), t = (s, x) => { d.querySelector(s).textContent = x; };
  t('h2', tx('Was soll das Kreuz tun?')); t('p', tx('Arnold kann neben der Uhr weiterarbeiten, wenn das Fenster zu ist.')); t('[data-w=tray] b', tx('Im Hintergrund bleiben')); t('[data-w=tray] small', tx('Aufgaben laufen weiter, das Fenster ist sofort wieder da')); t('[data-w=ende] b', tx('Ganz beenden')); t('[data-w=ende] small', tx('Das Modell verlässt den Speicher')); t('.klein', tx('Ich merke mir das. Ändern geht in den Einstellungen unter Allgemein.'));
  d.querySelectorAll('[data-w]').forEach(b => { b.onclick = async () => { k.einst.schliessen = b.dataset.w; d.close(); if (b.dataset.w === 'tray') { window.intro.ende(tx('Läuft neben der Uhr weiter')); await new Promise(r => setTimeout(r, ruhig() ? 500 : 1500)); } k.ruf('schliessenWahl', b.dataset.w); }; }); d.querySelector('[data-w=tray]').focus();
}
