// node test/hardware.test.mjs   Bekannte PCs und das Modell, das die App dort vorschlagen muss. Laeuft vor jeder Veroeffentlichung.
import { geht, modelle } from '../kern/strata.mjs';
const NV = 0x10de, AMD = 0x1002, PCS = [
  ['RTX 5060 Laptop, 24 GB RAM', { name: 'NVIDIA GeForce RTX 5060 Laptop GPU', vendor: NV, vram: 7.96 }, 23.4, 'GSQ-RCO-IQ2_S'],
  ['RTX 5080, 32 GB RAM', { name: 'NVIDIA GeForce RTX 5080', vendor: NV, vram: 15.92 }, 31.7, 'GSQ-RCO-Q3_K_XXS'],
  ['RX 9070 XT, 32 GB RAM', { name: 'AMD Radeon RX 9070 XT', vendor: AMD, vram: 15.92 }, 31.7, 'GSQ-RCO-Q3_K_XXS'],
  ['RX 9070, 32 GB RAM', { name: 'AMD Radeon RX 9070', vendor: AMD, vram: 15.92 }, 31.7, 'GSQ-RCO-Q3_K_XXS'],
  ['RTX 4070, 32 GB RAM', { name: 'NVIDIA GeForce RTX 4070', vendor: NV, vram: 11.99 }, 31.7, 'GSQ-RCO-Q3_K_XXS'],
  ['RTX 4090, 64 GB RAM', { name: 'NVIDIA GeForce RTX 4090', vendor: NV, vram: 23.99 }, 63.7, 'GSQ-RCO-Q4_K_S'],
  ['RX 7900 XTX, 32 GB RAM', { name: 'AMD Radeon RX 7900 XTX', vendor: AMD, vram: 23.98 }, 31.7, 'GSQ-RCO-Q4_K_S'],
  ['RTX 3060 Ti, 16 GB RAM', { name: 'NVIDIA GeForce RTX 3060 Ti', vendor: NV, vram: 8 }, 15.8, null],
  ['GTX 1650, 16 GB RAM', { name: 'NVIDIA GeForce GTX 1650', vendor: NV, vram: 4 }, 15.8, null],
  ['RX 5700 XT, 32 GB RAM', { name: 'AMD Radeon RX 5700 XT', vendor: AMD, vram: 8 }, 31.7, null],
  ['nur Intel-Grafik', { name: 'Intel(R) Graphics', vendor: 0x8086, vram: 0 }, 31.7, null]
];
let falsch = 0;
for (const [pc, k, ram, soll] of PCS) { const ist = modelle({ karte: { ...k, ...geht(k) }, ram }).find(m => m.empfohlen)?.id ?? null; if (ist !== soll) falsch++; console.log(ist === soll ? 'ok    ' : 'FALSCH', pc.padEnd(28), ist, ist === soll ? '' : 'erwartet ' + soll); }
process.exit(falsch ? 1 : 0);
