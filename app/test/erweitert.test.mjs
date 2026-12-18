// node test/erweitert.test.mjs   Erweiterte Startangaben: was durchgeht und was die App abfaengt
import { zusatzTeile, erweitertPruefen } from '../kern/strata.mjs';
let falsch = 0; const ok = (name, f) => { try { f(); console.log('ok    ', name); } catch (e) { falsch++; console.log('FEHLER', name, e.message); } };
const wirft = (f, muster) => { try { f(); } catch (e) { if (muster.test(e.message)) return; throw new Error('falsche Meldung: ' + e.message); } throw new Error('kein Fehler'); };
ok('eigene Angaben werden zerlegt', () => { const t = zusatzTeile('--set a=1 --mtp off "--set b=2 3"'); if (t.join('|') !== '--set|a=1|--mtp|off|--set b=2 3') throw new Error(t.join('|')); });
ok('Port und Zugang setzt die App', () => { wirft(() => zusatzTeile('--port 9000'), /--port/); wirft(() => zusatzTeile('--access=lan'), /--access/); wirft(() => zusatzTeile('--data-dir D:\\x'), /--data-dir/); });
ok('keine Shell-Zeichen', () => { wirft(() => zusatzTeile('--set a=1;calc'), /Zeichen/); wirft(() => zusatzTeile('x|y'), /Zeichen/); wirft(() => zusatzTeile('$(calc)'), /Zeichen/); });
ok('Werte werden geprueft', () => { wirft(() => erweitertPruefen({ kv: 'q9' }), /Unbekannt/); wirft(() => erweitertPruefen({ vramReserve: 10 }), /VRAM/); wirft(() => erweitertPruefen({ bildTokens: 99999 }), /256/); });
ok('gueltige Werte kommen durch', () => { const e = erweitertPruefen({ kv: 'q4_0', vramReserve: 0, bildTokens: 2048, drafting: 'mtp', bild: 'gpu', zusatz: '--mtp on' }); if (e.kv !== 'q4_0' || e.vramReserve !== 0 || e.bildTokens !== 2048 || e.zusatz !== '--mtp on') throw new Error(JSON.stringify(e)); });
process.exit(falsch ? 1 : 0);
