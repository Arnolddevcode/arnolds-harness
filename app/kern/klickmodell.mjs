// Klick-Modell: ein kleines Bildmodell (Holo 3.1, 0,8 Mrd. Parameter), das zu einem Bildschirmfoto und einer Beschreibung
// ("Rechteck-Werkzeug") den Klickpunkt findet. Gemessen auf der RTX 5060: 0,3 s pro Ziel, Qwen braucht allein fuers Einlesen
// eines neuen Bildes 13 s. Laeuft mit llama.cpp (Vulkan) neben Qwen; Qwen laesst dafuer 1.300 MiB Grafikspeicher frei.
// Vorerst nur aus dem Quellcode (system\klickmodell und system\akku\bin\vulkan), nicht im Setup.
import { tx } from './sprache.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { SYSTEM, einst } from './konfig.mjs';

const ORDNER = path.join(SYSTEM, 'klickmodell'), SERVER = path.join(SYSTEM, 'akku', 'bin', 'vulkan', 'llama-server.exe');
const MODELL = path.join(ORDNER, 'Holo-3.1-0.8B.Q8_0.gguf'), BILDTEIL = path.join(ORDNER, 'Holo-3.1-0.8B.mmproj-Q8_0.gguf');
const PORT = 8310;
export const RESERVE = 1300;                                  // so viel MiB laesst Qwen frei (gemessen: Qwen 55-58 statt 86 tok/s)
export const vorhanden = () => process.platform === 'win32' && [SERVER, MODELL, BILDTEIL].every(f => fs.existsSync(f));
export const an = () => einst.klickmodell === true && vorhanden();

// llama.cpp liest globale LLAMA_ARG_*-Variablen (auf diesem PC gesetzt): fuer das Klick-Modell weglassen
const umgebung = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('LLAMA_ARG_') && k !== 'ELECTRON_RUN_AS_NODE'));
let kind = null, start = null;
function geraet() {
  try {
    const l = execFileSync(SERVER, ['--list-devices'], { env: umgebung(), windowsHide: true, encoding: 'utf8', timeout: 20000 });
    return (/^\s*(Vulkan\d+):.*(NVIDIA|Radeon|AMD)/im.exec(l) || /^\s*(Vulkan\d+):/im.exec(l))?.[1] || null;
  } catch { return null; }
}
async function bereit() {
  if (kind && start) return start;
  start = (async () => {
    const d = geraet(); if (!d) throw new Error(tx('Keine Grafikkarte für das Klick-Modell gefunden.'));
    kind = spawn(SERVER, ['-m', MODELL, '--mmproj', BILDTEIL, '--device', d, '-ngl', '99', '-c', '4096', '--host', '127.0.0.1', '--port', String(PORT), '--no-webui'], { env: umgebung(), windowsHide: true, stdio: 'ignore' });
    kind.on('exit', () => { kind = null; start = null; });
    for (let i = 0; i < 120; i++) {
      await new Promise(r => setTimeout(r, 500));
      if (!kind) throw new Error(tx('Das Klick-Modell ist nicht gestartet.'));
      try { if ((await fetch(`http://127.0.0.1:${PORT}/health`)).ok) return true; } catch { }
    }
    throw new Error(tx('Das Klick-Modell startet nicht.'));
  })();
  return start.catch(e => { stoppen(); throw e; });
}
export function stoppen() { try { kind?.kill(); } catch { } kind = null; start = null; }

// Rueckgabe { x, y } von 0 bis 1000 im uebergebenen Bild
export async function finden(datei, ziel, signal) {
  await bereit();
  const text = `Localize an element on the GUI image according to the provided target and output a click position.\n * You must output a valid JSON following the format: {"x": int in [0, 1000], "y": int in [0, 1000]}\n Your target is:\n${ziel}`;
  const r = await fetch(`http://127.0.0.1:${PORT}/v1/chat/completions`, { method: 'POST', signal, headers: { 'content-type': 'application/json' }, body: JSON.stringify({
    messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: 'data:image/png;base64,' + fs.readFileSync(datei).toString('base64') } }, { type: 'text', text }] }],
    max_tokens: 40, temperature: 0, chat_template_kwargs: { enable_thinking: false },
    response_format: { type: 'json_schema', json_schema: { schema: { type: 'object', properties: { x: { type: 'integer', minimum: 0, maximum: 1000 }, y: { type: 'integer', minimum: 0, maximum: 1000 } }, required: ['x', 'y'] } } } }) });
  if (!r.ok) throw new Error(tx`Klick-Modell meldet ${r.status}.`);
  const j = JSON.parse((await r.json()).choices[0].message.content);
  return { x: Math.max(0, Math.min(1000, Math.round(j.x))), y: Math.max(0, Math.min(1000, Math.round(j.y))) };
}
