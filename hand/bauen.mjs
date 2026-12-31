// node bauen.mjs   Baut hand.exe mit dem C#-Compiler aus Windows (.NET Framework 4, kein Download)
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const hier = path.dirname(fileURLToPath(import.meta.url)), win = process.env.WINDIR || 'C:\\Windows', name = process.argv[2] || 'hand.exe';
const csc = ['Framework64', 'Framework'].map(f => path.join(win, 'Microsoft.NET', f, 'v4.0.30319', 'csc.exe')).find(f => fs.existsSync(f));
if (!csc) { console.error('csc.exe (.NET Framework 4) nicht gefunden'); process.exit(1); }
fs.mkdirSync(path.dirname(path.join(hier, name)), { recursive: true });      // im frisch geklonten Projekt fehlt dist\, dann brach csc ab
execFileSync(csc, ['/nologo', '/optimize+', '/target:exe', '/platform:anycpu', '/out:' + path.join(hier, name), '/r:System.Web.Extensions.dll', ...['UIAutomationClient.dll', 'UIAutomationTypes.dll', 'WindowsBase.dll'].map(d => '/r:' + path.join(path.dirname(csc), 'WPF', d)), path.join(hier, 'hand.cs')], { stdio: 'inherit' });
console.log('gebaut:', path.join(hier, name));
