// Quellcode zu GitHub:  node quellcode.mjs "Was sich geaendert hat" [--hochladen]
// Kopiert nur, was auf der Liste steht, nach quelle\ und bricht ab, wenn etwas nach Zugangsdaten oder privaten Angaben aussieht.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const hier = path.dirname(fileURLToPath(import.meta.url)), SYSTEM = path.resolve(hier, '..'), Q = path.join(hier, 'quelle'), ziel = JSON.parse(fs.readFileSync(path.join(hier, 'ziel.json'), 'utf8')).github;
const [text, ...r] = process.argv.slice(2), halt = t => { console.error('FEHLER: ' + t); process.exit(1); }; if (!text) halt('Beschreibung fehlt.');
const gh = path.join(hier, 'gh', 'bin', 'gh.exe'), env = { ...process.env, GH_CONFIG_DIR: path.join(hier, 'geheim', 'gh'), GH_PROMPT_DISABLED: '1' };
const git = (...a) => { const p = spawnSync('git', ['-c', 'credential.helper=', '-c', `credential.helper=!'${gh.replaceAll('\\', '/')}' auth git-credential`, '-c', 'core.autocrlf=false', ...a], { cwd: Q, env, encoding: 'utf8' }); if (p.status !== 0) halt(`git ${a[0]}: ${p.stderr}`); return p.stdout.trim(); };
if (!fs.existsSync(path.join(Q, '.git'))) { fs.mkdirSync(Q, { recursive: true }); git('clone', `https://github.com/${ziel}.git`, '.'); } else git('pull', '--ff-only');
const LISTE = ['app/main.mjs', 'app/preload.cjs', 'app/marke.mjs', 'app/pruefsummen.cjs', 'app/package.json', 'app/package-lock.json', 'app/aktualisierung.json', 'app/kern', 'app/ui', 'app/test', 'browser-erweiterung', 'hand/hand.cs', 'hand/bauen.mjs', 'werkzeuge', 'claude_lokal_hook.py',
  'update/veroeffentlichen.mjs', 'update/veroeffentlichen.cmd', 'update/schluessel.mjs', 'update/quellcode.mjs', 'update/ziel.json', 'update/icon', 'update/repo/banner.html', 'update/repo/LICENSE', 'update/webseite'];
for (const f of fs.readdirSync(Q)) if (f !== '.git') fs.rmSync(path.join(Q, f), { recursive: true, force: true });
for (const f of LISTE) fs.cpSync(path.join(SYSTEM, f), path.join(Q, f), { recursive: true, filter: p => !/node_modules|__pycache__|\.log$|\.pem$/.test(p.slice(SYSTEM.length)) });
for (const f of ['README.md', 'README.de.md', 'LICENSE', 'images', 'docs']) fs.cpSync(path.join(hier, 'repo', f), path.join(Q, f), { recursive: true }); fs.copyFileSync(path.join(hier, 'repo', 'gitignore'), path.join(Q, '.gitignore'));
// Privates: Windows-Name dieses PCs, E-Mail-Adressen, Schluessel und Zugangsdaten
const eigene = [os.userInfo().username, os.hostname()].filter(x => x.length > 3).map(x => x.replace(/[^\w-]/g, '.')), name = new RegExp(`(^|[^a-z])(${eigene.join('|')})([^a-z]|$)`, 'i');
const GEHEIM = [/BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY/, /\b(gh[opsu]_|github_pat_|sk-|hf_|xox[bp]-|AKIA|AIza|tvly-)[A-Za-z0-9_-]{16,}/, /[\w.+-]+@(gmail|gmx|web|outlook|hotmail|icloud|t-online)\.\w+/i, /[A-Z]:\\+Users\\+(?!Public|\.\.\.|%|<)\w+/i];
const alle = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.name === '.git' ? [] : e.isDirectory() ? alle(path.join(d, e.name)) : [path.join(d, e.name)]); const treffer = [];
for (const f of alle(Q)) { if (/(token\.txt|creds\.json|tresor\.json|\.env|\.pem)$/i.test(f)) treffer.push(f); if (/\.(png|ico)$/.test(f)) continue; fs.readFileSync(f, 'utf8').split('\n').forEach((z, i) => { for (const m of [name, ...GEHEIM]) if (m.test(z)) treffer.push(`${path.relative(Q, f)}:${i + 1}  ${z.trim().slice(0, 140)}`); }); }
if (treffer.length) { console.log(treffer.join('\n')); halt('Das sieht privat aus. Nichts hochgeladen.'); }
git('add', '-A'); console.log(git('status', '--short') || 'Nichts geaendert.'); if (!r.includes('--hochladen') || !git('status', '--short')) process.exit(0);
const ich = JSON.parse(spawnSync(gh, ['api', 'user'], { env, encoding: 'utf8' }).stdout), wer = ['-c', `user.name=${ich.name || ich.login}`, '-c', `user.email=${ich.id}+${ich.login}@users.noreply.github.com`];
git(...wer, 'commit', '-m', text + '\n\nCo-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>'); git('push', 'origin', 'HEAD'); console.log('Hochgeladen: ' + git('log', '-1', '--format=%h %an <%ae> %s'));
