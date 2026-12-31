// Zuerst laden: Diese Tests vergleichen mit den deutschen Saetzen im Code. Ohne das schlugen sie auf einem englischen Windows fehl (31.12.2026).
// Ein eigener Datenordner, damit eine gespeicherte Sprachwahl nichts aendert.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
process.env.QWEN_SPRACHE = 'de';
if (!process.env.QWEN_APP_DATEN) { const d = process.env.QWEN_APP_DATEN = fs.mkdtempSync(path.join(os.tmpdir(), 'test-daten-')); process.on('exit', () => { try { fs.rmSync(d, { recursive: true, force: true }); } catch {} }); }
