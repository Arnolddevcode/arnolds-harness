// node test/erweitert.test.mjs   Erweiterte Startangaben: was durchgeht und was die App abfaengt
import './deutsch.mjs';
import { kontextOk, kleinereStufe, kText, zusatzTeile, erweitertPruefen, startKontext, vollKontext, waechst, engineVersion, aufraeumStand, startLesen, speicherKnapp, freihalten, wachsenSperren } from '../kern/strata.mjs';
import { suchen } from '../kern/optimieren.mjs';
import { abnahme, merken } from '../kern/abnahme.mjs';
import { orteLesen, vergleichen, lageNote, farben, doppelte, stich } from '../kern/messen.mjs';
import { netzwert } from '../kern/energie.mjs';
import { einst } from '../kern/konfig.mjs';
let falsch = 0; const ok = (name, f) => { try { f(); console.log('ok    ', name); } catch (e) { falsch++; console.log('FEHLER', name, e.message); } };
const wirft = (f, muster) => { try { f(); } catch (e) { if (muster.test(e.message)) return; throw new Error('falsche Meldung: ' + e.message); } throw new Error('kein Fehler'); };
ok('eigene Angaben werden zerlegt', () => { const t = zusatzTeile('--set a=1 --mtp off "--set b=2 3"'); if (t.join('|') !== '--set|a=1|--mtp|off|--set b=2 3') throw new Error(t.join('|')); });
ok('Port und Zugang setzt die App', () => { wirft(() => zusatzTeile('--port 9000'), /--port/); wirft(() => zusatzTeile('--access=lan'), /--access/); wirft(() => zusatzTeile('--data-dir D:\\x'), /--data-dir/); });
ok('keine Shell-Zeichen', () => { wirft(() => zusatzTeile('--set a=1;calc'), /Zeichen/); wirft(() => zusatzTeile('x|y'), /Zeichen/); wirft(() => zusatzTeile('$(calc)'), /Zeichen/); });
ok('Werte werden geprueft', () => { wirft(() => erweitertPruefen({ kv: 'q9' }), /Unbekannt/); wirft(() => erweitertPruefen({ vramReserve: 10 }), /VRAM/); wirft(() => erweitertPruefen({ bildTokens: 99999 }), /256/); });
ok('gueltige Werte kommen durch', () => { const e = erweitertPruefen({ kv: 'q4_0', vramReserve: 0, bildTokens: 2048, drafting: 'mtp', bild: 'gpu', zusatz: '--mtp on' }); if (e.kv !== 'q4_0' || e.vramReserve !== 0 || e.bildTokens !== 2048 || e.zusatz !== '--mtp on') throw new Error(JSON.stringify(e)); });
const gleich = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${JSON.stringify(a)} statt ${JSON.stringify(b)}`); };
ok('Kontext waechst: klein starten, bei langem Gespraech gleich gross', () => {
  const alt = { ctx: einst.ctx, w: einst.kontextWaechst };
  try {
    einst.ctx = '256k'; einst.kontextWaechst = true; gleich([startKontext(0), startKontext(100000), startKontext(110000), vollKontext()], ['128k', '128k', '256k', 262144]);
    einst.ctx = '1024k'; gleich([startKontext(0), startKontext(150000), startKontext(300000), startKontext(500000), startKontext(150000, '256k'), startKontext(900000, '512k'), vollKontext()], ['128k', '256k', '512k', '1024k', '512k', '1024k', 1048576]);
    gleich([kontextOk('1024k'), kontextOk('1025k'), kontextOk('8k'), kontextOk('7k'), kleinereStufe('1024k'), kleinereStufe('600k'), kleinereStufe('512k'), kleinereStufe('200k'), kText('1024k'), kText('512k')], [true, false, true, false, '512k', '512k', '256k', '128k', '1 Mio', '512K']);
    wachsenSperren('256k'); gleich([startKontext(500000), vollKontext()], ['256k', 262144]); wachsenSperren(false); einst.ctx = '256k';
    einst.kontextWaechst = false; gleich([startKontext(0), waechst()], ['256k', false]);
    einst.kontextWaechst = true; einst.ctx = '64k'; gleich([startKontext(0), startKontext(200000), waechst()], ['64k', '64k', false]);
  } finally { einst.ctx = alt.ctx; einst.kontextWaechst = alt.w; }
});
ok('Speicher beim Laden zu knapp erkannt, normale Meldungen nicht', () => {
  gleich([speicherKnapp('a\nstrata serve: prefill: host buffers or events for a chunk of 4096 tokens'), speicherKnapp('not enough RAM for the expert arena (it needs 14 GiB)\nsession is up'), speicherKnapp('')], [true, false, false]);
  gleich([freihalten('128k'), freihalten('256k'), freihalten('256k', 2)], [1, 2, 4]);
  const alt = { ctx: einst.ctx, w: einst.kontextWaechst }; try { einst.ctx = '256k'; einst.kontextWaechst = true; wachsenSperren(true); gleich([startKontext(200000), waechst()], ['128k', false]); } finally { wachsenSperren(false); einst.ctx = alt.ctx; einst.kontextWaechst = alt.w; }
});
ok('CPU-Grenze aus powercfg, deutsch und englisch', () => {
  gleich(netzwert('Maximum: 0x00000064\n Index der aktuellen Wechselstromeinstellung: 0x00000032\n Index der aktuellen Gleichstromeinstellung: 0x00000064\n'), 50);
  gleich(netzwert('Current AC Power Setting Index: 0x00000064\nCurrent DC Power Setting Index: 0x00000005'), 100); gleich(netzwert('nichts'), null);
});
ok('neueste Engine nach Zahl, nicht nach Alphabet', () => gleich([engineVersion(['0.1.9-windows', '0.1.89-windows-x86_64-cuda', '0.1.84-x', 'temp']), engineVersion([])], ['0.1.89', null]));
ok('blockiertes Aufraeumen erkannt', () => gleich([aufraeumStand(1, 'FullyQualifiedErrorId : ScriptContainedMaliciousContent'), aufraeumStand(1, 'x'), aufraeumStand(0, '')], ['blockiert', 'fehler', 'ok']));
ok('Startmeldungen der Engine', () => {
  gleich(startLesen('profile x.bin: 10240 ranked pairs, built\nstrata generate: expert cache 2907 slots, 2.66 GiB\nstrata generate: 10 expert-pool workers + the host thread'), { arbeiter: 10, ganzAufKarte: false });
  gleich(startLesen('10240 ranked pairs\nexpert cache 10240 slots\n7 expert-pool'), { arbeiter: 0, ganzAufKarte: true });
});
// Optimieren gegen erfundene PCs. tempo(w) = Tokens je Sekunde, arbeiter = was Strata bei 0 waehlt
const pc = (tempo, arbeiter = 10, ganzAufKarte = false) => { const l = []; return { l, messen: async w => { l.push(w); const t = tempo(w, l.length); if (!t) throw new Error('Start fehlgeschlagen'); return { tps: t, arbeiter: w.kerne || arbeiter, ganzAufKarte }; } }; };
const alt = { kerne: 0, vramReserve: 256 };
const faelle = {
  'dieser PC: 7 statt 10 Kerne': async () => { const p = pc(w => ({ 0: 92, 7: 119, 5: 111 })[w.kerne]); const r = await suchen({ start: alt, messen: p.messen }); gleich([r.geaendert, r.best.kerne, p.l.length], [true, 7, 5]); },
  'schon das Beste: nichts aendern': async () => { const p = pc(w => w.kerne ? 80 : 100); const r = await suchen({ start: alt, messen: p.messen }); gleich([r.geaendert, r.best.kerne], [false, 0]); },
  'Zufallstreffer faellt in der Gegenprobe durch': async () => { const p = pc((w, n) => n === 2 ? 130 : 100); gleich((await suchen({ start: alt, messen: p.messen })).geaendert, false); },
  'knapper Vorsprung zaehlt nicht': async () => { const p = pc(w => w.kerne === 7 ? 103 : 100); gleich((await suchen({ start: alt, messen: p.messen })).geaendert, false); },
  'ganzes Modell auf der Karte: nur ein Start': async () => { const p = pc(() => 200, 10, true); const r = await suchen({ start: { kerne: 0, vramReserve: 0 }, messen: p.messen }); gleich([r.geaendert, p.l.length], [false, 1]); },
  'Startet ein Versuch nicht, geht es weiter': async () => { const p = pc(w => w.vramReserve === 256 ? 0 : w.kerne === 7 ? 120 : 90); const r = await suchen({ start: { kerne: 0, vramReserve: 0 }, messen: p.messen }); gleich([r.best.kerne, r.best.vramReserve], [7, 0]); },
  'Abbruch bricht sofort ab': async () => { let n = 0; try { await suchen({ start: alt, messen: async () => { if (++n === 2) throw Object.assign(new Error('x'), { abgebrochen: true }); return { tps: 90, arbeiter: 10 }; } }); } catch (e) { gleich([e.abgebrochen, n], [true, 2]); return; } throw new Error('lief weiter'); }
};
for (const [name, f] of Object.entries(faelle)) { try { await f(); console.log('ok    ', name); } catch (e) { falsch++; console.log('FEHLER', name, e.message); } }
ok('Abnahme: nur in Ultracode, nur nach groesserer Arbeit, mit dem Auftrag im Wortlaut, neue Runde nur nach Aenderungen', () => {
  const nutzer = t => ({ role: 'user', content: [{ type: 'text', text: 'x ' + t, _anzeige: t }] }), auftrag = 'Baue eine Seite mit drei Haeusern, Gras und Wolken in einer Datei.';
  const lauf = (z, m = [nutzer('alter Auftrag, der laengst erledigt ist und nicht zaehlt'), { role: 'assistant', content: [] }, nutzer(auftrag)]) => { const l = { chat: { denken: 'high', ultra: true, messages: m }, ab0: 2 }; merken(l, { name: 'Write', input: { file_path: 'a.html', content: 'x'.repeat(z) } }, false); return l; };
  const ohne = l => { l.chat.ultra = false; return l; }, l = lauf(5000), t = abnahme(l, {}); if (!t.includes(auftrag) || t.includes('laengst erledigt')) throw new Error('Auftrag falsch');
  gleich([abnahme(l, {}), abnahme(lauf(200), {}), abnahme(ohne(lauf(5000)), {}), abnahme(lauf(5000), { letzter: 'Welche Farbe willst du?' })], [null, null, null, null]);
  const aendern = x => merken(x, { name: 'Edit', input: { file_path: 'a.html', new_string: 'y' } }, false); aendern(l); if (!/Runde 2/.test(abnahme(l, {}))) throw new Error('Runde 2 fehlt'); aendern(l); abnahme(l, {}); aendern(l); gleich(abnahme(l, {}), null);
  { const w = lauf(5000); w.chat.archiv = [nutzer(auftrag)]; w.chat.messages = [{ role: 'assistant', content: [{ type: 'text', text: 'halb' }] }, nutzer('weiter')]; w.ab0 = 1; delete w.auftrag; const r = abnahme(w, {}); if (!r || !r.includes(auftrag)) throw new Error('Nach "weiter" faellt die Abnahme aus'); const k = lauf(5000); k.chat.messages = [nutzer('hallo')]; k.chat.archiv = []; k.ab0 = 0; delete k.auftrag; if (abnahme(k, {}) !== null) throw new Error('Kurzer Gruss loest eine Abnahme aus'); }
  const f = { chat: { denken: 'high', ultra: true, messages: [nutzer(auftrag)] }, ab0: 0 }; merken(f, { name: 'Write', input: { content: 'x'.repeat(9000) } }, true); gleich(abnahme(f, {}), null);
});
ok('Bild vermessen: dieselbe Stelle zweimal, Farbstich', () => {
  const m = new Map([['l', [.1, .1, .2, .2]], ['r', [.1, .1, .2, .205]], ['ganz', [0, 0, 1, 1]]]); if ([...doppelte(['l', 'r', 'ganz'], m)].join() !== 'r,l') throw new Error([...doppelte(['l', 'r', 'ganz'], m)].join());
  const b = (r, g, l) => ({ w: 2, h: 2, d: Buffer.from(Array(4).fill([l, g, r, 255]).flat()) }), x = [stich(b(30, 30, 35), b(80, 30, 30)), stich(b(30, 30, 35), b(31, 30, 34))]; if (!/zu rot|too red/.test(x[0]) || !/passt|fits/.test(x[1])) throw new Error(x.join('|'));
});
ok('Bild vermessen: Antwort des Modells lesen', () => {
  const m = orteLesen('```json\n[{"label": "Left tail-light", "bbox_2d": [500, 400, 600, 450]}, {"label": "car", "bbox_2d": [900, 800, 100, 200]}, {"label": "x", "bbox_2d": [1, 1, 1, 1]}]\n```', ['left tail light', 'car']);
  gleich([m.get('left tail light'), m.get('car'), m.size, orteLesen('keine Ahnung', ['a']).size], [[.5, .4, .6, .45], [.1, .2, .9, .8], 2, 0]);
});
ok('Bild vergleichen: gleich ist 10, verschoben und dunkler ist weniger, fehlend zaehlt voll', () => {
  const bild = (f, x0 = 20) => { const w = 60, h = 34, d = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = 4 * (y * w + x), i = x >= x0 && x < x0 + 15 && y > 10 && y < 24; d[k] = i ? 200 * f : 10; d[k + 1] = i ? 80 * f : 10; d[k + 2] = 20; } return { w, h, d }; };
  const k = new Map([['car', [.33, .3, .58, .7]], ['sign', [.8, .1, .9, .2]]]), o = ['car', 'sign'], a = bild(1), g = vergleichen(o, k, k, a, a), v = vergleichen(o, k, new Map([['car', [.6, .3, .85, .7]]]), a, bild(.4, 36));
  if (Math.abs(g.note - 10) > .01 || v.note > 4) throw new Error(g.note + ' ' + v.note); if (!/27\.0/.test(v.text) || !/FEHLT|MISSING/.test(v.text)) throw new Error(v.text); gleich([lageNote([0, 0, 1, 1], null), farben(a, [.4, .4, .5, .6]).mittel], [0, [20, 80, 200]]);
});
process.exit(falsch ? 1 : 0);
