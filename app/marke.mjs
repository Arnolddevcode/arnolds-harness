// Beim Start aus dem Quellcode laeuft die rohe electron.exe. Hier bekommt sie Name und Symbol von Arnolds Harness,
// sonst stehen in Taskleiste und Task-Manager das Symbol und der Name von Electron. Das fertige Setup braucht das nicht.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
if (process.platform === 'win32') try {
  const hier = path.dirname(fileURLToPath(import.meta.url)), exe = (await import('electron')).default;   // laedt Electron beim ersten Mal herunter
  const R = await import('resedit');
  const bin = R.NtExecutable.from(fs.readFileSync(exe), { ignoreCert: true }), res = R.NtExecutableResource.from(bin), v = R.Resource.VersionInfo.fromEntries(res.entries)[0];
  const spr = v.getAllLanguagesForStringValues()[0];
  if (v.getStringValues(spr).FileDescription === 'Arnolds Harness') process.exit(0);
  const gruppe = R.Resource.IconGroupEntry.fromEntries(res.entries)[0];
  R.Resource.IconGroupEntry.replaceIconsForResource(res.entries, gruppe.id, gruppe.lang, R.Data.IconFile.from(fs.readFileSync(path.join(hier, 'ui', 'icon.ico'))).icons.map(i => i.data));
  v.setStringValues(spr, { FileDescription: 'Arnolds Harness', ProductName: 'Arnolds Harness' }); v.outputToResourceEntries(res.entries); res.outputResource(bin);
  fs.writeFileSync(exe + '.neu', Buffer.from(bin.generate())); fs.renameSync(exe + '.neu', exe); console.log('electron.exe heisst jetzt Arnolds Harness.');
} catch (e) { console.log('Name und Symbol bleiben von Electron:', e.code === 'EPERM' || e.code === 'EBUSY' ? 'Die App läuft noch.' : e.message); }
