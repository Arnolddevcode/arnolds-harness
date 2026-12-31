// Rendert ein Befehl mit Blender? Dann muss Qwen vorher aus der Grafikkarte (Werkzeug Entladen), sonst droht ein Absturz des Grafiktreibers.
import fs from 'node:fs'; import path from 'node:path';
const RENDER_BEFEHL = /echtfilm\.py(?![^\n]*--nur-(lesen|pruefen))|blender[^\n]*(\s-f\s|\s-a(\s|$)|--render-(frame|anim)|render\.render\()/i;
// Blender mit --python/-P datei.py: rendert das Skript? (So lief am 20.12. ein ganzer Render an der Sperre vorbei.)
const RENDER_IM_SKRIPT = /bpy\.ops\.render\.(render|opengl)\s*\(|\.render\.render\s*\(|\b(film_rendern|bild_rendern|rendern|licht_einstellen)\s*\(/;      // auch die Teile aus blender_film.py und blender_bausteine.py
function rendertSkript(befehl, k, tiefe = 0) {
  // Startet der Befehl eine eigene .ps1/.bat/.cmd, deren Inhalt mitpruefen (eine Ebene tief)
  if (tiefe === 0) for (const m of befehl.matchAll(/(?:"([^"]+\.(?:ps1|bat|cmd))"|'([^']+\.(?:ps1|bat|cmd))'|([^\s"'&|;]+\.(?:ps1|bat|cmd)))/gi)) {
    try { const inhalt = fs.readFileSync(path.resolve(k.ordner || '.', m[1] || m[2] || m[3]), 'utf8'); if (RENDER_BEFEHL.test(inhalt) || rendertSkript(inhalt, k, 1)) return true; } catch { }
  }
  if (!/blender/i.test(befehl)) return false;
  for (const m of befehl.matchAll(/(?:--python|-P)\s+(?:"([^"]+)"|'([^']+)'|(\S+))/g)) {
    const f = m[1] || m[2] || m[3];
    try { if (RENDER_IM_SKRIPT.test(fs.readFileSync(path.resolve(k.ordner || '.', f), 'utf8'))) return true; } catch { }
  }
  return false;
}
export const rendert = (befehl, k) => RENDER_BEFEHL.test(befehl) || rendertSkript(befehl, k);
