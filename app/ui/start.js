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

// ---------- Neu in dieser Version ----------
const bild = (datei, text) => b => { const i = k.el('img', 'voll'); i.src = 'neues/' + datei; i.alt = text; b.append(i); };
// Vermessen: Ein Ring zeichnet sich um ein Ding, Masslinien und Zahlen folgen
function messen(b) {
  return flaeche(b, (x, w, h, t) => {
    if (ruhig()) t = 4; const u = t % 7, weg = u > 6.5 ? (7 - u) / .5 : 1, mx = w * .36, my = h * .5, r = h * .3, p = raus((u - .3) / 1.4), W = i => (-135 + i) * Math.PI / 180; x.globalAlpha = weg; x.lineCap = 'round';
    x.strokeStyle = farbe('--text'); x.lineWidth = 2; x.globalAlpha = weg * klemm(u * 3); x.beginPath(); x.moveTo(mx - 62, my + 20); x.lineTo(mx - 50, my - 4); x.lineTo(mx - 24, my - 10); x.lineTo(mx - 6, my - 32); x.lineTo(mx + 30, my - 32); x.lineTo(mx + 48, my - 8); x.lineTo(mx + 64, my - 2); x.lineTo(mx + 64, my + 20); x.closePath(); x.stroke(); for (const q of [-34, 38]) { x.beginPath(); x.arc(mx + q, my + 21, 13, 0, 7); x.fillStyle = farbe('--tief'); x.fill(); x.stroke(); } x.globalAlpha = weg;
    x.strokeStyle = farbe('--liest'); x.lineWidth = 2.4; x.beginPath(); x.arc(mx, my, r, W(0), W(360 * p)); x.stroke(); for (let i = 0; i < 72 * p; i++) { const l = i % 6 ? 6 : 12, a = W(i * 5); x.lineWidth = i % 6 ? 1.2 : 2; x.beginPath(); x.moveTo(mx + Math.cos(a) * r, my + Math.sin(a) * r); x.lineTo(mx + Math.cos(a) * (r + l), my + Math.sin(a) * (r + l)); x.stroke(); }
    const q = raus((u - 1.5) / .7); x.lineWidth = 1.5; x.beginPath(); x.moveTo(mx - 64 * q, my + 58); x.lineTo(mx + 64 * q, my + 58); x.moveTo(mx - 64 * q, my + 52); x.lineTo(mx - 64 * q, my + 64); x.moveTo(mx + 64 * q, my + 52); x.lineTo(mx + 64 * q, my + 64); x.stroke();
    [[tx('Mitte'), .5, .51], [tx('Größe'), .39, null], [tx('Beginn'), 1.93, null], [tx('Tiefe'), .72, null]].forEach(([n, a, c], i) => { const d = klemm((u - 1.9 - i * .45) / .6); if (!d) return; const y = my - 66 + i * 44, X = w * .62, z = v => (v * raus(d)).toLocaleString(LOKAL, { minimumFractionDigits: 2, maximumFractionDigits: 2 }); x.globalAlpha = weg * klemm(d * 3); din(x, 15, 400); x.textAlign = 'left'; x.fillStyle = farbe('--leise'); x.fillText(n, X, y); din(x, 24); x.fillStyle = i === 2 ? farbe('--schreibt') : farbe('--text'); x.fillText(c === null ? z(a) + (i === 2 ? ' s' : '') : `${z(a)}  ${z(c)}`, X + 84, y + 1); }); x.globalAlpha = 1;
  });
}
function liste(punkte) { return b => {
  const l = k.el('ul', 'pruefreihe'); punkte.forEach(([p, w], i) => { const z = k.el('li'), s = k.el('span'), e = k.el('em'); s.textContent = p; e.textContent = w; z.style.setProperty('--n', i); z.append(k.el('i'), s, e); l.append(z); }); b.append(l);
}; }
// Suche nach der besten Einstellung: Saeulen probieren sich durch, die hoechste leuchtet
function suche(b) {
  const W = [.46, .58, .71, .64, .92, .83, .55]; return flaeche(b, (x, w, h, t) => { if (ruhig()) t = 9; const u = t % 9, n = W.length, br = 46, l = 26, ges = n * br + (n - 1) * l, x0 = (w - ges) / 2, boden = h - 58; W.forEach((v, i) => { const da = klemm((u - .3 - i * .62) / .55), sieger = i === 4 && u > 5.1, weg = u > 5.1 && i !== 4 ? 1 - .72 * raus((u - 5.1) / .7) : 1, q = raus(da) * v * (h - 120) * (1 + .03 * Math.sin(t * 12 + i) * (da > 0 && da < 1 ? 1 : 0)); x.globalAlpha = weg * (u > 8.6 ? (9 - u) / .4 : 1); x.fillStyle = sieger ? farbe('--schreibt') : da < 1 && da > 0 ? farbe('--liest') : farbe('--linie'); x.fillRect(x0 + i * (br + l), boden - q, br, q); if (sieger) { din(x, 21); x.textAlign = 'center'; x.globalAlpha = raus((u - 5.3) / .5); x.fillText(tx('schnellste'), x0 + i * (br + l) + br / 2, boden - q - 14); } }); x.globalAlpha = 1; x.fillStyle = farbe('--linie'); x.fillRect(x0 - 20, boden, ges + 40, 1); });
}
const NEU = {
  '1.6.5': [
    { buehne: bild('edits.webp', tx('Zwei Video-Edits mit einem VW Passat, gebaut vom lokalen Modell')), titel: tx('Baut Video-Edits nach'), text: tx('Gib dem Modell ein Video als Vorlage und sag, was anders sein soll. Die App misst Schnitte, Kamerafahrten, Takt und die Dinge im Bild aus und gibt dem Modell fertige Bausteine dafür. Beide Edits hat das lokale Modell gebaut. Das Ausmessen einer neuen Vorlage dauert rund 10 Minuten.') },
    { buehne: bild('motor.webp', tx('Ausschnitt aus dem Edit: ein laufender Vierzylinder im Schnitt')), titel: tx('Ein Satz genügt zum Verbessern'), text: tx('„Im Intro fehlt der Ring“ reicht. Die App vergleicht deinen Edit selbst mit der Vorlage und nennt dem Modell die genaue Zeile. Neu sind auch bewegliche Bausteine: laufende Motoren, Messringe, Kurven, schnelle Zooms und Endlosschleifen.') },
    { buehne: messen, titel: tx('Misst, statt zu raten'), text: tx('Kleine Modelle sehen Einzelheiten schlecht. Darum rechnet jetzt die App: Umrisse, Farben, Tiefe, Zeiten und Abstände. Das hilft bei Videos und auch, wenn du ein Bild nachbauen lässt.') },
    { buehne: liste([[tx('Das Modell lädt schneller, mit Prozentanzeige'), tx('neu')], [tx('Denkstufe Auto ist der Standard'), tx('neu')], [tx('Die passende Anleitung lädt sich selbst'), tx('neu')], [tx('Das Modell sieht sich Videos an'), tx('neu')], [tx('Lange Gespräche mit vielen Bildern'), tx('behoben')]]), titel: tx('Und sonst'), text: tx('Ab dem zweiten Mal startet das Modell auf unserem Testlaptop in rund 25 statt 35 Sekunden. Denkstufe und passende Anleitung wählt die App jetzt von selbst.') }
  ],
  '1.6.6': [
    { buehne: bild('film.webp', tx('Ausschnitte aus einem realistischen Autofilm, gebaut vom lokalen Modell')), titel: tx('Filme mit echtem Licht'), text: tx('Gib dem Modell ein Video als Vorlage und deine 3D-Modelle, und sag, dass es realistisch aussehen soll. Es wählt Orte, Tageszeit, Wetter und Kamera, Blender rechnet die Bilder. Diesen Film hat das lokale Modell gebaut. Du brauchst dafür Blender ab Version 4.2.') },
    { buehne: bild('cafe.webp', tx('Ein Straßencafé am Abend mit Laterne, Fahrrad und einer Katze auf der Mauer')), titel: tx('Prüft 3D-Szenen genauer'), text: tx('Die App sagt dem Modell jetzt, was sicher falsch ist und was es sich nur ansehen soll. Steht etwas im Weg, nennt sie es beim Namen. Nach zwei erfolglosen Versuchen macht das Modell mit dem Nächsten weiter und nennt dir am Ende, was offen blieb.') },
    { buehne: liste([[tx('Setup selbst aus dem Quellcode bauen'), tx('behoben')], [tx('Tests auf englischem Windows'), tx('behoben')], [tx('Größe und Drehung in 3D-Szenen gingen verloren'), tx('behoben')], [tx('Realistische Vorlagen vermessen: 15 statt 33 Minuten'), tx('neu')]]), titel: tx('Eure Hinweise'), text: tx('Vieles davon haben Leute im Forum und bei Harness Lens gefunden. Danke! Fällt dir etwas auf, schreib es auf GitHub unter Issues.') }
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
