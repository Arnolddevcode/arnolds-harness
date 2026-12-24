// "Fuer diesen PC optimieren": laedt Qwen mehrmals mit verschiedenen Einstellungen, misst das Schreibtempo und behaelt die schnellste.
// Geaendert wird nur, was die Antworten nicht schlechter macht: Zahl der CPU-Arbeiter und VRAM-Reserve. Quant, KV-Format, Kontext und
// Drafter bleiben, wie sie sind. Jeder Versuch ist ein eigener Start, darum dauert es 5 bis 12 Minuten.
import { tx } from './sprache.mjs';
import { QWEN } from './konfig.mjs';

export const MINDEST = 1.05;                                  // so viel schneller muss etwas sein: darunter ist es Messrauschen
export const stand = { laeuft: false, text: '', schritt: 0, von: 0, zeilen: [], ergebnis: null };
let ab = null, danachLaden = true;

// Reine Suche ohne App, damit sie sich testen laesst.
// messen(w) -> { tps, arbeiter, ganzAufKarte }   w = { kerne, vramReserve }
export async function suchen({ start, messen, melden = () => {} }) {
  const alle = new Map(), key = w => `${w.kerne}/${w.vramReserve}`;
  const lauf = async (w, was) => { if (!alle.has(key(w))) { melden(was, alle.size + 1); let m; try { m = await messen(w); } catch (e) { if (e.abgebrochen) throw e; m = { tps: 0, fehler: e.message }; } alle.set(key(w), { ...w, ...m, was }); } return alle.get(key(w)); };
  const jetzt = await lauf(start, tx('Deine jetzigen Einstellungen'));
  if (!jetzt.tps) throw new Error(jetzt.fehler || tx('Das Tempo ließ sich nicht messen.'));
  let best = jetzt;
  const nimm = m => { if (m.tps > best.tps) best = m; return m; };
  // 1. CPU-Arbeiter. Liegt das ganze Modell auf der Karte, rechnet die CPU nicht mit und die Zahl ist egal.
  if (!jetzt.ganzAufKarte && jetzt.arbeiter > 3) {
    const n = jetzt.arbeiter, mit = k => lauf({ ...start, kerne: k }, tx`${k} CPU-Kerne`), z = f => Math.max(2, Math.round(n * f));
    const weniger = nimm(await mit(z(0.7)));
    if (weniger.tps > jetzt.tps) nimm(await mit(z(0.5))); else nimm(await mit(z(1.3)));
  }
  // 2. VRAM-Reserve: weniger Reserve heisst mehr Modell auf der Karte. Nicht unter 256 MiB, darunter kann Windows Grafikspeicher auslagern.
  if (!jetzt.ganzAufKarte && start.vramReserve !== 256 && !(start.vramReserve > 0 && start.vramReserve < 256)) nimm(await lauf({ kerne: best.kerne, vramReserve: 256 }, tx('Mehr Modell auf der Grafikkarte')));
  // 3. Gegenprobe: Sieger und Ausgangswert noch einmal, damit kein Zufallstreffer gewinnt
  if (best !== jetzt) {
    melden(tx('Gegenprobe: bisherige Einstellungen'), alle.size + 1); const a = await messen(start);
    melden(tx('Gegenprobe: schnellste Einstellungen'), alle.size + 2); const b = await messen({ kerne: best.kerne, vramReserve: best.vramReserve });
    jetzt.tps = a.tps; best.tps = b.tps;                       // nur die frischen Werte zaehlen: der Sieger wurde ja nach dem Glueck im ersten Lauf ausgesucht
    if (best.tps < jetzt.tps * MINDEST) best = jetzt;
  }
  return { vorher: jetzt, best, geaendert: best !== jetzt, alle: [...alle.values()] };
}

const TEXTE = ['Schreibe eine Python-Klasse fuer einen LRU-Cache mit Docstrings und Tests.', 'Erklaere ausfuehrlich in ganzen Saetzen, wie ein Kuehlschrank funktioniert.'];
async function schreiben(text, tokens, signal) {
  const r = await fetch(QWEN + '/v1/messages', { method: 'POST', signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: 'qwen4', stream: true, max_tokens: tokens, temperature: 0, thinking: { type: 'disabled' }, messages: [{ role: 'user', content: text }] }) });
  if (!r.ok) throw new Error(tx`Der Server meldet Fehler ${r.status}.`);
  let rest = '', erst = 0; const dec = new TextDecoder();
  for await (const b of r.body) { rest += dec.decode(b, { stream: true }); if (!erst && rest.includes('content_block_delta')) erst = Date.now(); }
  const aus = Number([...rest.matchAll(/"output_tokens":\s*(\d+)/g)].at(-1)?.[1] || 0);
  if (aus < tokens / 3 || !erst) throw new Error(tx('Das Tempo ließ sich nicht messen.'));
  return { aus, ms: Math.max(1, Date.now() - erst) };
}
// Erst aufwaermen: der Expertenspeicher passt sich nach dem Start noch an. Danach Code und Deutsch, je einmal
export async function tempo(signal) {
  const kennung = () => ' (' + Math.random().toString(36).slice(2, 7) + ')';
  await schreiben(TEXTE[0] + kennung(), 300, signal);
  let aus = 0, ms = 0; for (const t of [...TEXTE, ...TEXTE]) { const m = await schreiben(t + kennung(), 300, signal); aus += m.aus; ms += m.ms; }
  return aus / (ms / 1000);
}

// laden(w, weg): Qwen mit diesen Werten laden (weg() wirft nach einem Abbruch), gibt { arbeiter, ganzAufKarte } zurueck. sichern(w): Ergebnis speichern. zuruecksetzen(): wie vorher
export async function starten({ start, laden, sichern, zuruecksetzen, melden }) {
  if (stand.laeuft) return;
  danachLaden = true; ab = new AbortController(); const signal = ab.signal;
  Object.assign(stand, { laeuft: true, text: tx('Wird vorbereitet'), schritt: 0, von: 6, zeilen: [], ergebnis: null, fehler: null }); melden(stand);
  const weg = () => { if (signal.aborted) throw Object.assign(new Error('abgebrochen'), { abgebrochen: true }); };
  try {
    const erg = await suchen({ start,
      melden: (text, schritt) => { Object.assign(stand, { text, schritt, von: Math.max(stand.von, schritt) }); melden(stand); },
      messen: async w => {
        weg(); let info, tps; try { info = await laden(w, weg); weg(); tps = await tempo(signal); } catch (e) { weg(); throw e; }
        stand.zeilen.push({ text: stand.text, tps }); melden(stand); return { ...info, tps };
      } });
    if (erg.geaendert) sichern({ kerne: erg.best.kerne, vramReserve: erg.best.vramReserve });
    stand.ergebnis = { geaendert: erg.geaendert, vorher: erg.vorher.tps, nachher: erg.best.tps, kerne: erg.best.kerne, vramReserve: erg.best.vramReserve };
    // Zuletzt lief der Sieger. War es doch der alte Stand, muss er wieder geladen werden
    if (!erg.geaendert && erg.alle.length > 1) { stand.text = tx('Deine Einstellungen werden wieder geladen'); melden(stand); await zuruecksetzen({ laden: true }); }
  } catch (e) {
    stand.fehler = e.abgebrochen ? tx('Abgebrochen. Es bleibt alles, wie es war.') : e.message;
    if (danachLaden) { stand.text = tx('Deine Einstellungen werden wieder geladen'); melden(stand); }
    await zuruecksetzen({ abbruch: true, laden: danachLaden }).catch(() => {});
  } finally { stand.laeuft = false; ab = null; melden(stand); }
}
// laden: false, wenn Qwen danach aus sein soll (Server beenden, App beenden)
export const abbrechen = ({ laden = true } = {}) => { danachLaden = laden; ab?.abort(); };
