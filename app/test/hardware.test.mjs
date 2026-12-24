// node test/hardware.test.mjs   Bekannte PCs und das Modell, das die App dort vorschlagen muss. Laeuft vor jeder Veroeffentlichung.
import { geht, modelle, hipNummer, falscheKarte, auslagerungKlein, engineOrdner, mitAdapter } from '../kern/strata.mjs';
const NV = 0x10de, AMD = 0x1002, PCS = [
  ['RTX 5060 Laptop, 24 GB RAM', { name: 'NVIDIA GeForce RTX 5060 Laptop GPU', vendor: NV, vram: 7.96 }, 23.4, 'GSQ-RCO-IQ2_S'],
  ['RTX 5080, 32 GB RAM', { name: 'NVIDIA GeForce RTX 5080', vendor: NV, vram: 15.92 }, 31.7, 'GSQ-RCO-Q3_K_XXS'],
  ['RX 9070 XT, 32 GB RAM', { name: 'AMD Radeon RX 9070 XT', vendor: AMD, vram: 15.92 }, 31.7, 'GSQ-RCO-Q3_K_XXS'],
  ['RX 9070, 32 GB RAM', { name: 'AMD Radeon RX 9070', vendor: AMD, vram: 15.92 }, 31.7, 'GSQ-RCO-Q3_K_XXS'],
  ['RTX 4070, 32 GB RAM', { name: 'NVIDIA GeForce RTX 4070', vendor: NV, vram: 11.99 }, 31.7, 'GSQ-RCO-IQ2_S'],
  ['RX 7900 XT 20 GB, 32 GB RAM', { name: 'AMD Radeon RX 7900 XT', vendor: AMD, vram: 19.98 }, 31.7, 'GSQ-RCO-Q3_K_XXS'],
  ['RTX 4090, aber 16 GB RAM', { name: 'NVIDIA GeForce RTX 4090', vendor: NV, vram: 23.99 }, 15.8, 'GSQ-RCO-Q3_K_XXS'],
  ['RTX 4090, 64 GB RAM', { name: 'NVIDIA GeForce RTX 4090', vendor: NV, vram: 23.99 }, 63.7, 'GSQ-RCO-Q4_K_S'],
  ['RX 7900 XTX, 32 GB RAM', { name: 'AMD Radeon RX 7900 XTX', vendor: AMD, vram: 23.98 }, 31.7, 'GSQ-RCO-Q4_K_S'],
  ['RTX 3060 Ti, 16 GB RAM', { name: 'NVIDIA GeForce RTX 3060 Ti', vendor: NV, vram: 8 }, 15.8, null],
  ['GTX 1650, 16 GB RAM', { name: 'NVIDIA GeForce GTX 1650', vendor: NV, vram: 4 }, 15.8, null],
  ['RX 5700 XT, 32 GB RAM', { name: 'AMD Radeon RX 5700 XT', vendor: AMD, vram: 8 }, 31.7, null],
  ['nur Intel-Grafik', { name: 'Intel(R) Graphics', vendor: 0x8086, vram: 0 }, 31.7, null]
];
let falsch = 0;
for (const [pc, k, ram, soll] of PCS) { const ist = modelle({ karte: { ...k, ...geht(k) }, ram }).find(m => m.empfohlen)?.id ?? null; if (ist !== soll) falsch++; console.log(ist === soll ? 'ok    ' : 'FALSCH', pc.padEnd(28), ist, ist === soll ? '' : 'erwartet ' + soll); }
// Ryzen mit eingebauter Grafik: sie ist fuer die Engine Nummer 0, die RX 9070 XT Nummer 1
const IGPU = 'device 0: AMD Radeon(TM) Graphics\n  arch gfx1036, 15.6 GiB\n  cannot run: not compiled for (gfx1200,gfx1201)\n', RX = 'arch gfx1201, 15.9 GiB\n';
const pruefe = (was, ist, soll) => { if (ist !== soll) falsch++; console.log(ist === soll ? 'ok    ' : 'FALSCH', was, ist); };
pruefe('RX neben Ryzen-Grafik', hipNummer(IGPU + 'device 1: AMD Radeon RX 9070 XT\n' + RX, 'AMD Radeon RX 9070 XT'), 1);
pruefe('ohne gemerkten Namen', hipNummer(IGPU + 'device 1: AMD Radeon RX 9070 XT\n' + RX), 1);
pruefe('nur die RX', hipNummer('device 0: AMD Radeon RX 9070 XT\n' + RX, 'AMD Radeon RX 9070 XT'), 0);
pruefe('zwei Karten, gewaehlte', hipNummer('device 0: AMD Radeon RX 9070 XT\n' + RX + 'device 1: AMD Radeon RX 9060 XT\n arch gfx1200, 15.9 GiB', 'AMD Radeon RX 9060 XT'), 1);
pruefe('Werkzeug antwortet nicht', hipNummer('', 'AMD Radeon RX 9070 XT'), null);
pruefe('falsche Karte erkannt', falscheKarte('strata generate: GPU 0 (AMD Radeon(TM) Graphics, gfx1036) is not an architecture this Strata engine was compiled for (gfx1200,gfx1201); compile'), true);
pruefe('anderer Fehler', falscheKarte('strata generate: out of memory'), false);
pruefe('Auslagerung 2 GB', auslagerungKlein('PagingFiles REG_MULTI_SZ C:\\pagefile.sys 2048 4096'), true);
pruefe('Auslagerung automatisch', auslagerungKlein('PagingFiles REG_MULTI_SZ ?:\\pagefile.sys'), true);
pruefe('Auslagerung 64 GB', auslagerungKlein('PagingFiles REG_MULTI_SZ C:\\pagefile.sys 65536 65536'), false);
// Laengster Dateiname im AMD-Paket 149, Windows erlaubt 259 Zeichen
for (const o of ['C:\\Nutzer\\Max\\Arnolds Harness Modell', 'D:\\Arnolds Harness Modell', 'C:\\Nutzer\\Maximilian-Alexander\\Documents\\Programme\\Arnolds Harness Modell'])
  pruefe('Pfad kurz genug: ' + engineOrdner(o), (engineOrdner(o) + '\\shapes\\q4_lite\\engine\\0.1.83-windows-x86_64-hip-rx9070\\').length + 149 <= 259, true);
// Adapter: an und wieder aus, auch wenn Strata den Pfad schon in seine eigenen Argumente uebernommen hat
{ const D = '--native-dense-gguf', roh = { args: ['--pack', 'p', '--native', 'm.gguf', D, 'm.gguf', '--kv', 'int8'], user_args: ['--spec', '3'] }; roh.args_written = [...roh.args]; const an = mitAdapter(roh, 'a.gguf'), verschleppt = { ...an, args: an.args.map(x => x), args_written: an.args_written }; verschleppt.args[5] = 'a.gguf';
  pruefe('Adapter an', an.user_args.join(' '), '--spec 3 ' + D + ' a.gguf'); pruefe('Adapter aus', JSON.stringify(mitAdapter(verschleppt, null)), JSON.stringify({ args: roh.args, user_args: roh.user_args, args_written: roh.args_written })); pruefe('ohne Modell unveraendert', JSON.stringify(mitAdapter({ x: 1 }, 'a')), '{"x":1}'); }
process.exit(falsch ? 1 : 0);
