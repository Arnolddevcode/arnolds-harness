// Kontext-Regler: Schieber (logarithmisch, in 1K-Schritten), farbige Marken fuer 64K/128K/256K und eine Zahl, die man anklicken und eintippen kann.
import { tx, LOKAL } from './sprache.js';

const K = 1024, MIN = 8 * K;
const MARKEN = [[64 * K, 'gruen', '64K'], [128 * K, 'blau', tx('128K (Standard)')], [256 * K, 'rot', '256K']];
const kurz = n => n >= 1000 * K && n % (1024 * K) === 0 ? (n / (1024 * K)).toLocaleString(LOKAL) + ' Mio' : Math.round(n / K).toLocaleString(LOKAL) + 'K';
// "100k", "1m", "1 Mio", "131072" -> Tokens, auf ganze 1K gerundet
export function lesen(text) {
  const t = String(text).trim().toLowerCase().replace(/\s+/g, '').replace(',', '.');
  const m = t.match(/^(\d+(?:\.\d+)?)(k|m|mio)?$/); if (!m) return null;
  const z = Number(m[1]) * (m[2] === 'k' ? K : m[2] ? 1024 * K : 1);
  return Math.max(K, Math.round(z / K) * K);
}

// wert, max, maxEingabe in Tokens. aendern(tokens) wird erst beim Loslassen bzw. Bestaetigen gerufen
export function regler({ wert, max, maxEingabe = max, aendern, name = tx('Kontext') }) {
  const box = document.createElement('div'); box.className = 'kregler';
  const lg = v => Math.log2(Math.max(MIN, v)), an = v => (lg(v) - lg(MIN)) / (lg(max) - lg(MIN)) * 1000;
  const vonPos = p => Math.round(2 ** (lg(MIN) + p / 1000 * (lg(max) - lg(MIN))) / K) * K;
  const schieber = document.createElement('input'); schieber.type = 'range'; schieber.min = 0; schieber.max = 1000; schieber.step = 1; schieber.ariaLabel = name;
  const spur = document.createElement('div'); spur.className = 'kspur';
  const zahl = document.createElement('button'); zahl.type = 'button'; zahl.className = 'kzahl'; zahl.title = tx('Anklicken und eigene Zahl eintippen, z.B. 96k oder 200000');
  let jetzt = Math.min(max, Math.max(MIN, wert));
  const zeigen = v => { schieber.value = an(v); zahl.textContent = kurz(v); schieber.ariaValueText = kurz(v); spur.style.setProperty('--p', an(v) / 10 + '%'); };
  const setzen = v => { v = Math.min(maxEingabe, Math.max(MIN, v)); jetzt = v; zeigen(Math.min(v, max)); zahl.textContent = kurz(v); if (v !== wert) { wert = v; aendern(v); } };
  for (const [v, farbe, text] of MARKEN) {
    if (v > max) continue;
    const m = document.createElement('button'); m.type = 'button'; m.className = 'kmarke ' + farbe; m.style.left = an(v) / 10 + '%'; m.title = text; m.ariaLabel = text;
    const s = document.createElement('span'); s.className = 'kname ' + farbe; s.style.left = an(v) / 10 + '%'; s.textContent = kurz(v);
    m.onclick = () => setzen(v); spur.append(m, s);
  }
  schieber.oninput = () => { let v = vonPos(+schieber.value);
    for (const [m] of MARKEN) if (m <= max && Math.abs(an(v) - an(m)) < 14) v = m;      // rastet an den Marken ein
    zahl.textContent = kurz(v); spur.style.setProperty('--p', an(v) / 10 + '%'); schieber.ariaValueText = kurz(v); jetzt = v; };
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
export const KMAX_STRATA = 256 * K;
export const alsK = n => Math.round(n / K) + 'k';            // fuer Strata: "96k"
export const ausK = s => { const m = String(s).match(/^(\d+)k$/); return m ? +m[1] * K : 128 * K; };
