// Laeuft beim Bauen (electron-builder afterPack): merkt sich, welche Dateien zur App gehoeren. Die Reparatur erkennt damit, was ein
// Virenscanner geloescht oder veraendert hat.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
module.exports = async c => {
  const w = c.appOutDir, r = path.join(w, 'resources'), l = {};
  const geh = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { geh(p); continue; } const n = path.relative(w, p).replaceAll('\\', '/'); if (n === 'resources/pruefsummen.json') continue; const ex = !n.startsWith('resources/'); l[n] = ex ? { g: /\.exe$/i.test(n) ? 0 : fs.statSync(p).size } : { g: fs.statSync(p).size, s: crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex') }; } };
  geh(w); fs.writeFileSync(path.join(r, 'pruefsummen.json'), JSON.stringify(l)); console.log(`  • pruefsummen     ${Object.keys(l).length} Dateien`);
};
