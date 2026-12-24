// Kontext-Regler: Schieber (logarithmisch, in 1K-Schritten), farbige Marken von 64K bis 1 Mio und eine Zahl, die man anklicken und eintippen kann.
import { tx, LOKAL } from './sprache.js';

const K = 1024, MIN = 8 * K;
const MARKEN = [[64 * K, 'gruen', '64K'], [128 * K, 'blau', tx('128K (Standard)')], [256 * K, 'rot', '256K'], [512 * K, 'viel', '512K'], [1024 * K, 'viel', tx('1 Mio')]];
export const kurz = n => n >= 1000 * K && n % (1024 * K) === 0 ? (n / (1024 * K)).toLocaleString(LOKAL) + tx(' Mio') : Math.round(n / K).toLocaleString(LOKAL) + 'K';
// "100k", "1m", "1 Mio", "131072" -> Tokens, auf ganze 1K gerundet
export function lesen(text) {
  const t = String(text).trim().toLowerCase().replace(/\s+/g, '').replace(',', '.');
  const m = t.match(/^(\d+(?:\.\d+)?)(k|m|mio)?$/); if (!m) return null;
  const z = Number(m[1]) * (m[2] === 'k' ? K : m[2] ? 1024 * K : 1);
  return Math.max(K, Math.round(z / K) * K);
}

// wert, max, maxEingabe in Tokens. aendern(tokens) wird erst beim Loslassen bzw. Bestaetigen gerufen
export function regler({ wert, max, maxEingabe = max, aendern, ziehen = () => {}, name = tx('Kontext') }) {
  const box = document.createElement('div'); box.className = 'kregler';
  const lg = v => Math.log2(Math.max(MIN, v)), an = v => (lg(v) - lg(MIN)) / (lg(max) - lg(MIN)) * 1000;
  const vonPos = p => Math.round(2 ** (lg(MIN) + p / 1000 * (lg(max) - lg(MIN))) / K) * K;
  const schieber = document.createElement('input'); schieber.type = 'range'; schieber.min = 0; schieber.max = 1000; schieber.step = 1; schieber.ariaLabel = name;
  const spur = document.createElement('div'); spur.className = 'kspur';
  const zahl = document.createElement('button'); zahl.type = 'button'; zahl.className = 'kzahl'; zahl.title = tx('Anklicken und eigene Zahl eintippen, z.B. 96k oder 200000');
  let jetzt = Math.min(max, Math.max(MIN, wert));
  const zeigen = v => { schieber.value = an(v); zahl.textContent = kurz(v); schieber.ariaValueText = kurz(v); spur.style.setProperty('--p', an(v) / 10 + '%'); ziehen(v); };
  const setzen = v => { v = Math.min(maxEingabe, Math.max(MIN, v)); jetzt = v; zeigen(Math.min(v, max)); zahl.textContent = kurz(v); if (v !== wert) { wert = v; aendern(v); } };
  for (const [v, farbe, text] of MARKEN) {
    if (v > max) continue;
    const m = document.createElement('button'); m.type = 'button'; m.className = 'kmarke ' + farbe; m.style.left = an(v) / 10 + '%'; m.title = text; m.ariaLabel = text;
    const s = document.createElement('span'); s.className = 'kname ' + farbe + (v === max ? ' ende' : ''); s.style.left = an(v) / 10 + '%'; s.textContent = kurz(v);
    m.onclick = () => setzen(v); spur.append(m, s);
  }
  schieber.oninput = () => { let v = vonPos(+schieber.value);
    for (const [m] of MARKEN) if (m <= max && Math.abs(an(v) - an(m)) < 14) v = m;      // rastet an den Marken ein
    zahl.textContent = kurz(v); spur.style.setProperty('--p', an(v) / 10 + '%'); schieber.ariaValueText = kurz(v); jetzt = v; ziehen(v); };
  schieber.onchange = () => setzen(jetzt);
  zahl.onclick = () => {
    const f = document.createElement('input'); f.className = 'kfeld'; f.value = kurz(jetzt).replace(/\./g, ''); f.ariaLabel = name; f.spellcheck = false;
    const fertig = ok => { if (!f.isConnected) return; const v = ok ? lesen(f.value) : null; f.replaceWith(zahl); if (v) setzen(v); };
    f.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); fertig(true); } if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); fertig(false); } };
    f.onblur = () => fertig(true);
    zahl.replaceWith(f); f.focus(); f.select();
  };
  spur.append(schieber); box.append(spur, zahl); zeigen(jetzt);
  return box;
}
export const KMAX_STRATA = 1024 * K;
// Nur eine Warnung, kein Verbot. Der Gespraechsspeicher liegt im RAM: rund 10 KB je Token (gemessen: 10,3 GB bei 1 Mio)
export function warnung(tokens, ram) {
  if (tokens <= 256 * K) return '';
  const gb = tokens * 10560 / 2 ** 30; return tx`Über 256K: Allein das Gespräch belegt dann bis zu ${gb.toLocaleString(LOKAL, { maximumFractionDigits: 1 })} GB RAM, dein PC hat ${ram} GB. Qwen antwortet dadurch langsamer. Reicht der Speicher nicht, lädt die App von selbst mit weniger.`;
}
// Regler mit der Warnung darunter, die beim Ziehen mitgeht
export function reglerMitWarnung({ ram, ziehen, ...o }) {
  const b = document.createElement('div'), p = document.createElement('p'); b.className = 'kwahl'; p.className = 'kwarnung'; p.setAttribute('role', 'status');
  const zeig = v => { const t = warnung(v, ram); if (p.textContent !== t) p.textContent = t; p.hidden = !t; ziehen?.(v); }; b.append(regler({ ...o, ziehen: zeig }), p); return b;
}
export const alsK = n => Math.round(n / K) + 'k';            // fuer Strata: "96k"
export const ausK = s => { const m = String(s).match(/^(\d+)k$/); return m ? +m[1] * K : 128 * K; };
