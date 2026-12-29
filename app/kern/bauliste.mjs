// Bauliste (bauliste.md) gegen die gebaute Seite und gegen die Messung halten.
// Anlass (27.12.2026, Gedanken des Modells gelesen): Es schrieb 92 Punkte auf, entschied beim Bauen im Stillen "skip" oder "close enough" und arbeitete danach nur noch ab,
// was gemeldet wurde. Was fehlte, meldete niemand. Ausserdem schrieb es "Kamera fast ruhig", wo gemessen eine Fahrt war.
import { tx } from './sprache.mjs';
// Text -> [{ nr: '1', titel, von, bis, punkte: [{ id: '1.3', text, weg }], kamera: [Zeilen] }]
export function lesen(text) {
  const l = []; let e = null; for (const z of String(text || '').split(/\r?\n/)) {
    const k = /^#{2,4}\s+(.*)$/.exec(z), q = /^\s*(?:[-*]\s+)?(?:\*\*)?(\d{1,3})\.(\d{1,3})[.):]?(?:\*\*)?\s+(.+)$/.exec(z), p = q && e && q[1] === e.nr ? [q[0], q[2], q[3]] : /^\s*(\d{1,3})[.)]\s+(.+)$/.exec(z);      // "3. Text" oder "2.3 Text", beides schreibt das Modell
    if (k) { const n = /(?:shot|einstellung|szene|scene|teil|cut)\s*(\d{1,3})/i.exec(k[1]) || /^\W*(\d{1,3})\b(?!\s*[.,]\d)/.exec(k[1]), b = /(\d+(?:[.,]\d+)?)\s*(?:s\s*)?(?:bis|to|-|–|—)\s*(\d+(?:[.,]\d+)?)\s*s?\b/i.exec(n ? k[1].slice(n.index + n[0].length) : k[1]); if (!n) { e = null; continue; } e = { nr: n[1], titel: k[1].trim(), von: b ? +b[1].replace(',', '.') : null, bis: b ? +b[2].replace(',', '.') : null, punkte: [], kamera: [] }; if (/kamera|camera/i.test(k[1])) e.kamera.push(k[1].trim()); l.push(e); continue; }
    if (!e) continue; if (/kamera|camera/i.test(z) || p && /\b(?:dreht|ride|orbit|pull back|pan)\b/i.test(z)) e.kamera.push(z.trim()); if (p) e.punkte.push({ id: `${e.nr}.${p[1]}`, text: p[2].trim(), weg: /entf(?:ae|ä)llt|\bENTF(?:AE|Ä)LLT|entfallen|weggelassen|not needed|dropped/i.test(p[2]) });
  } return l.filter(x => x.punkte.length || x.von != null);
}
// Was steht auf der Liste, aber nicht mit nr: in der Seite? gebaut = Nummern aus der Seite
export function fehlt(liste, gebaut, erklaert = []) {
  const e2 = liste.flatMap(e => e.punkte).filter(p => !p.weg && erklaert.map(String).includes(p.id)), nur = e2.length ? tx`\nNUR ALS ERLEDIGT ERKLAERT (R.erledigt), kein eigener Aufruf. Pruefe jeden im Bild neben der Vorlage: ${e2.slice(0, 14).map(p => `${p.id} ${p.text.slice(0, 60)}`).join('; ')}` : '';
  const da = new Set([...gebaut].map(String)), alle = liste.flatMap(e => e.punkte).filter(p => !p.weg), l = alle.filter(p => !da.has(p.id)); if (!alle.length) return '';
  if (!da.size) return tx`BAULISTE: ${alle.length} Punkte, aber kein Aufruf in der Seite traegt eine Nummer. Schreib an jeden Aufruf nr: 'Einstellung.Punkt', zum Beispiel nr: '${alle[0].id}'. Erst dann sieht man, was noch fehlt.`;
  if (!l.length) return tx`BAULISTE: alle ${alle.length} Punkte sind gebaut.` + nur;
  const leer = liste.filter(e => { const q = e.punkte.filter(p => !p.weg); return q.length && q.every(p => !da.has(p.id)); }), n = l.filter(p => !leer.some(e => p.id.startsWith(e.nr + '.'))), offen = leer.length ? tx`\n- noch gar nicht begonnen: Einstellung ${leer.map(e => e.nr).join(', ')} (${leer.reduce((s, e) => s + e.punkte.filter(p => !p.weg).length, 0)} Punkte)` : '';
  return tx`BAULISTE: ${alle.length - l.length} von ${alle.length} Punkten gebaut. ES FEHLEN ${l.length}:\n${n.slice(0, 25).map(p => `- ${p.id} ${p.text.slice(0, 110)}`).join('\n')}${n.length > 25 ? tx`\n- und ${n.length - 25} weitere` : ''}${offen}\nBaue sie jetzt, eine Einstellung nach der anderen. Ist einer wirklich unnoetig, schreib in bauliste.md hinter den Punkt "entfaellt: Grund".` + nur;
}
// Schreibt die Liste "Kamera ruhig", wo gemessen das ganze Bild faehrt? fahrten = [[von, bis], ...]
export function widerspruch(liste, fahrten) {
  const l = [], BEWEGT = /f(?:ae|ä)hrt|fahrt|\bride\b|\bpan\b|schwenk|orbit|push|pull|zoom|tilt|dreht|travel|moves|wandert/i, RUHIG = /ruhig|steht|still|static|statisch|stationary/i;
  for (const e of liste) { if (e.von == null) continue; const q = fahrten.map(f => [Math.max(f[0], e.von), Math.min(f[1], e.bis)]).filter(f => f[1] - f[0] > .4 && !e.kamera.some(k => { if (!BEWEGT.test(k)) return false; const z = [...k.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:s\s*)?(?:-|–|bis|to)\s*(\d+(?:[.,]\d+)?)/g)].map(m => [+m[1].replace(',', '.'), +m[2].replace(',', '.')]).filter(z => z[1] > z[0] && z[0] >= e.von - .5 && z[1] <= e.bis + .5); return !z.length || z.some(x => Math.min(x[1], f[1]) - Math.max(x[0], f[0]) > .25 * (f[1] - f[0])); }));
    const z = e.kamera.find(k => RUHIG.test(k) && !BEWEGT.test(k)) || e.kamera.find(k => RUHIG.test(k)); if (q.length) l.push(tx`Einstellung ${e.nr}: ${z ? tx`du schreibst "${z.slice(0, 90)}"` : tx('zur Kamera steht nichts da')}, gemessen faehrt sie aber bei ${q.map(f => `${f[0].toFixed(1)}-${f[1].toFixed(1)}`).join(', ')} s.`); }
  return l.length ? tx`WIDERSPRUCH ZUR MESSUNG (die Messung gilt, Kamera ist fast ein Drittel der Note):\n${l.map(x => '- ' + x).join('\n')}\nTrag dort ein, von welchem Ding zu welchem Ding die Kamera faehrt, mit Kasten je Zeitpunkt.` : '';
}
// Hat bei einer laengeren Fahrt jedes Ding einen Platz im Raum? Ohne Platz landete alles in der Mitte, das Logo steckte spaeter im Auto (27.12.2026)
export function ohneRaum(liste, fahrten) {
  const l = []; for (const e of liste) { if (e.von == null || !fahrten.some(f => Math.min(f[1], e.bis) - Math.max(f[0], e.von) > 1.4)) continue; const n = e.punkte.filter(p => !p.weg && /\b(linke wand|rechte wand|r(?:ue|ü)ckwand|left wall|right wall|back wall|raum\.|boden|floor|mitte|middle)\b/i.test(p.text)).length; if (n < 3) l.push(e.nr); }
  return l.length ? tx`PLATZ IM RAUM FEHLT in Einstellung ${l.join(', ')}: Dort faehrt die Kamera durch EIN Zimmer. Schreib hinter jedes Ding, wo es haengt: linke Wand vorn, linke Wand hinten, Rueckwand, Boden, Mitte (nur das Hauptding) oder Bild (klebt am Bildschirm). Zwei Dinge nie an denselben Ort.` : '';
}
