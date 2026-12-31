// node bauen.mjs   Baut die Webseite (GitHub Pages) auf Englisch und Deutsch nach update/repo/docs. Texte stehen unten in T, Aussehen in stil.css
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const hier = path.dirname(fileURLToPath(import.meta.url)), Z = path.join(hier, '..', 'repo', 'docs'), V = JSON.parse(fs.readFileSync(path.join(hier, '..', '..', 'app', 'package.json'), 'utf8')).version, TAG = new Date().toISOString().slice(0, 10);
// Groesse des zuletzt gebauten Setups, damit die Angabe stimmt
const MB = Math.round(fs.statSync(path.join(hier, '..', 'bau', `Arnolds-Harness-Setup-${V}.exe`)).size / 1e6);
const WEB = 'https://arnolddevcode.github.io/arnolds-harness/', GH = 'https://github.com/Arnolddevcode/arnolds-harness', DL = GH + '/releases/latest/download/Arnolds-Harness-Setup.exe';
const STAND = (await import('node:crypto')).createHash('sha1').update(['stil.css', 'seite.js'].map(f => fs.readFileSync(path.join(hier, f), 'utf8')).join('')).digest('hex').slice(0, 8);      // neue Fassung, neue Adresse: sonst zeigt der Browser bis zu 10 Minuten das alte Aussehen
const e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const T = {
  en: {
    lang: 'en', pfad: '', andere: 'de/', andereName: 'Deutsch', andereLang: 'de',
    titel: 'Arnolds Harness: free local AI agent for Windows (8 GB VRAM)',
    kurz: 'Free, open-source AI agent harness that runs on your own graphics card. It codes, builds 3D scenes and games, browses and controls your PC. No account.',
    h1: 'A local AI agent for Windows that runs on your own graphics card',
    unter: 'Arnolds Harness reads and edits your files, runs commands, browses the web, controls your PC and builds things like the scenes on this page. It is free and open source. No account, no subscription, no message limit.',
    laden: 'Download for Windows', ladenKlein: `Version ${V}, ${MB} MB. The model (36 to 44 GB) follows on first start.`, code: 'Source code on GitHub',
    buehneTitel: 'One request, one result', buehneText: 'These are real results of the local model on a laptop with an RTX 5060 and 8 GB of graphics memory. The requests are shortened and translated.',
    pause: 'Pause video', weiter: 'Play video',
    szenen: [
      ['lighthouse', 'Lighthouse', 'Build an animated 3D scene: a small rocky island with a lighthouse whose beam turns, a fishing boat rocking on the waves, gulls, a wooden jetty and surf. It is dusk.', 'Built in 20 minutes'],
      ['cafe', 'Corner café', 'Build a small corner café at night in the rain: lit shop windows, a sign saying “Café Mond”, a striped awning, two tables, a bicycle and a cat on the window sill that wags its tail.', 'Built in 33 minutes'],
      ['street', 'Street', 'Build an animated 3D city scene with three houses, grass and details of your choice. Make it look as good as you can.', 'Built in 13 minutes'],
      ['station', 'Mountain station', 'Build a small mountain station on a winter evening in the snow, with a steam engine, two different carriages, a station clock and a dog that is waiting.', 'Built in 46 minutes']
    ],
    realTitel: 'New: films with real light', realText: 'Give it a reference video and your own 3D models and say that it should look realistic. The model chooses places, time of day, weather and camera, and Blender renders the film on your graphics card. You need Blender 4.2 or newer.',
    real: 'Parts of a film the local model wrote alone in 75 minutes on a laptop with 8 GB of graphics memory, including 33 minutes of measuring, which now takes about 15. The car models were supplied, the choreography follows an existing TikTok edit. We only started the last step, joining the finished pictures.',
    editTitel: 'It rebuilds video edits', editText: 'Give it a video as a reference and say what should be different. The app measures cuts, camera moves, the beat and the things in the picture, and the model builds the edit from finished parts. One sentence is enough to improve it later. Measuring a new reference takes about 10 minutes.',
    edit: 'A VW Passat as a line drawing with a running engine. The first full version took about 30 minutes, engine and ending followed after short requests of 10 and 6 minutes. The 3D model of the car was supplied, the choreography follows an edit by @gerxmmvp on TikTok.', comic: 'The same car in comic style, built in 7 minutes after a reference video. Everything moves to the beat.',
    mehrTitel: 'Games and films too', spiele: 'Breakout with five different figures and minigolf with five holes. The model wrote and tested both. A script plays them here.', film: 'A short Blender film with characters, and an ad with music. Both come out as a finished MP4.',
    tempoTitel: 'Up to 2.7 times as fast as before', tempoText: 'Both sides write at their real speed, measured on the RTX 5060 laptop: 38 tokens per second in version 1.5.6, 102 in version 1.6.0. Part of the gain comes from lifting a CPU limit in Windows.', nochmal: 'Run again',
    kannTitel: 'What it can do',
    kann: [
      ['Code and files', 'Reads, edits and tests whole projects. It keeps a backup of every file it changes.'],
      ['Browser', 'Has a browser of its own next to the chat and can also use your Edge, Chrome, Brave or Opera through an extension.'],
      ['PC control', 'Operates mouse and keyboard in any program. Esc stops it at once.'],
      ['3D, video, Blender', 'Comes with tested kits. The app measures each 3D scene and tells the model what floats, is hidden or gets cut off.'],
      ['Video edits', 'Measures a reference video, rebuilds it with your own content and compares the result in numbers.'],
      ['Ultracode', 'For large tasks: it checks its result against your request up to three times and fixes what it finds.'],
      ['Your own models', 'Finds models in Ollama, LM Studio, llama.cpp, Jan, KoboldCpp and vLLM. Cloud models work with your own key.'],
      ['Skills and plugins', 'Uses skills from GitHub and skills.sh and connects services through the open standard MCP.']
    ],
    fragtTitel: 'You decide how much it may do alone', fragtText: 'Four levels, from asking before every change to working freely. At every level it asks before it buys, sends or deletes something on websites, except on pages from your own PC in the highest level.',
    fragt: [['Ask always', 'Asks before every change, command and website'], ['Medium', 'Edits files in the project, asks for commands and new websites'], ['LAuto', 'Runs what the model itself rates as harmless'], ['Onlydel', 'Almost everything runs, it asks before several things get deleted']],
    pcTitel: 'What your PC needs',
    pc: [['System', 'Windows 11'], ['Graphics card', 'NVIDIA RTX or AMD Radeon RX 6000 and newer, 8 GB or more'], ['RAM', '24 GB'], ['Free disk space', '52 to 64 GB'], ['Tested with', 'RTX 5060 laptop, 8 GB, 24 GB of RAM. AMD cards are not tested yet.']],
    fragenTitel: 'Questions',
    fragen: [
      ['What is an agent harness?', 'It is the program around a language model. A model on its own only writes text. The harness gives it tools: it opens files, runs commands, uses a browser, looks at screenshots and asks you before anything risky. Arnolds Harness is built for models that run on your own PC.'],
      ['Which AI agent runs locally with 8 GB of VRAM?', 'Arnolds Harness does. It uses Qwen4-35B-A3B in a compressed version. Part of the model sits on the graphics card, the rest in your RAM. On our laptop with an RTX 5060 and 24 GB of RAM it writes about 100 tokens per second when enough RAM is free.'],
      ['Is it really free?', 'Yes. The app is open source under the MIT license and the model runs on your PC, so nobody bills you per message. You only pay if you connect a cloud model with your own key.'],
      ['Does it work offline?', 'The model does, once it is downloaded. Web search, websites and updates need a connection, of course.'],
      ['Is a local model as good as a cloud model?', 'Not everywhere. In our own checklist test with five tasks the local model reached 95 of 100 points and Claude Sonnet 100, with one run per task. Sonnet was faster and its scenes looked better. In return you get no bill, no limit, and your files stay with you.'],
      ['Can I use it with Ollama or LM Studio?', 'Yes. On first start the app looks for models that are already on your PC and offers them. Its own model stays the recommendation.'],
      ['Why does Windows warn me about the installer?', 'Because the installer has no purchased certificate. Choose “More info”, then “Run anyway”. The full source code is on GitHub, and updates are signed and checked before they are installed.']
    ],
    schlussTitel: 'Try it on your own PC', schluss: 'Something does not work or you have an idea? Open an issue on GitHub, in English or German.', fehler: 'Report a problem',
    fuss: 'Free software under the MIT license. This page sets no cookies and loads nothing from other companies. VW and Passat are trademarks of Volkswagen, which has nothing to do with this project.', bildAlt: 'Animated 3D scene built by the local model: '
  },
  de: {
    lang: 'de', pfad: 'de/', andere: '../', andereName: 'English', andereLang: 'en',
    titel: 'Arnolds Harness: kostenloser lokaler KI-Agent für Windows',
    kurz: 'Kostenloser KI-Agent, der auf deiner eigenen Grafikkarte läuft (ab 8 GB). Er programmiert, baut 3D-Szenen und Spiele, surft und bedient deinen PC. Ohne Konto.',
    h1: 'Ein lokaler KI-Agent für Windows, der auf deiner eigenen Grafikkarte läuft',
    unter: 'Arnolds Harness liest und ändert Dateien, führt Befehle aus, surft im Web, bedient deinen PC und baut Dinge wie die Szenen auf dieser Seite. Er ist kostenlos und quelloffen. Kein Konto, kein Abo, kein Nachrichtenlimit.',
    laden: 'Für Windows herunterladen', ladenKlein: `Version ${V}, ${MB} MB. Das Modell (36 bis 44 GB) folgt beim ersten Start.`, code: 'Quellcode auf GitHub',
    buehneTitel: 'Ein Auftrag, ein Ergebnis', buehneText: 'Das sind echte Ergebnisse des lokalen Modells auf einem Laptop mit RTX 5060 und 8 GB Grafikspeicher. Die Aufträge sind gekürzt.',
    pause: 'Video anhalten', weiter: 'Video abspielen',
    szenen: [
      ['lighthouse', 'Leuchtturm', 'Baue eine animierte 3D-Szene: eine kleine Felseninsel mit einem Leuchtturm, dessen Lichtkegel sich dreht, ein Fischerboot auf den Wellen, Möwen, ein Holzsteg und Brandung. Es ist Abenddämmerung.', 'Gebaut in 20 Minuten'],
      ['cafe', 'Eckcafé', 'Baue ein kleines Eckcafé in der Nacht bei Regen: beleuchtete Schaufenster, ein Schild „Café Mond“, eine gestreifte Markise, zwei Tische, ein Fahrrad und eine Katze auf der Fensterbank, die mit dem Schwanz wedelt.', 'Gebaut in 33 Minuten'],
      ['street', 'Straße', 'Baue eine animierte 3D-Stadtszene mit drei Häusern, Gras und Einzelheiten deiner Wahl. Mach sie so schön, wie du kannst.', 'Gebaut in 13 Minuten'],
      ['station', 'Bergbahnhof', 'Baue einen kleinen Bergbahnhof an einem Winterabend bei Schneefall, mit einer Dampflok, zwei verschiedenen Wagen, einer Bahnhofsuhr und einem Hund, der wartet.', 'Gebaut in 46 Minuten']
    ],
    realTitel: 'Neu: Filme mit echtem Licht', realText: 'Gib ihm ein Video als Vorlage und deine eigenen 3D-Modelle und sag, dass es realistisch aussehen soll. Das Modell wählt Orte, Tageszeit, Wetter und Kamera, und Blender rechnet den Film auf deiner Grafikkarte. Du brauchst Blender ab Version 4.2.',
    real: 'Ausschnitte aus einem Film, den das lokale Modell allein in 75 Minuten auf einem Laptop mit 8 GB Grafikspeicher geschrieben hat, davon 33 Minuten Ausmessen, das jetzt rund 15 dauert. Die 3D-Modelle der Autos waren gegeben, die Choreografie folgt einem vorhandenen TikTok-Edit. Nur den letzten Schritt, das Zusammensetzen der fertigen Bilder, haben wir gestartet.',
    editTitel: 'Er baut Video-Edits nach', editText: 'Gib ihm ein Video als Vorlage und sag, was anders sein soll. Die App misst Schnitte, Kamerafahrten, Takt und die Dinge im Bild aus, und das Modell baut den Edit aus fertigen Bausteinen. Zum Verbessern genügt später ein Satz. Das Ausmessen einer neuen Vorlage dauert rund 10 Minuten.',
    edit: 'Ein VW Passat als Strichzeichnung mit laufendem Motor. Die erste ganze Fassung dauerte rund 30 Minuten, Motor und Schluss kamen nach kurzen Nachfragen von 10 und 6 Minuten dazu. Das 3D-Modell des Autos war gegeben, die Choreografie folgt einem Edit von @gerxmmvp auf TikTok.', comic: 'Dasselbe Auto im Comic-Stil, in 7 Minuten nach einem Vorlage-Video gebaut. Alles bewegt sich im Takt.',
    mehrTitel: 'Auch Spiele und Filme', spiele: 'Breakout mit fünf verschiedenen Figuren und Minigolf mit fünf Bahnen. Das Modell hat beide geschrieben und getestet. Hier spielt ein Skript.', film: 'Ein kurzer Blender-Film mit Figuren und ein Werbespot mit Musik. Beide kommen als fertiges MP4 heraus.',
    tempoTitel: 'Bis zu 2,7-mal so schnell wie vorher', tempoText: 'Beide Seiten schreiben im echten Tempo, gemessen auf dem Laptop mit RTX 5060: 38 Tokens pro Sekunde in Version 1.5.6, 102 in Version 1.6.0. Ein Teil davon kommt daher, dass eine CPU-Bremse in Windows gelöst wurde.', nochmal: 'Noch einmal',
    kannTitel: 'Was er kann',
    kann: [
      ['Code und Dateien', 'Liest, ändert und testet ganze Projekte. Von jeder geänderten Datei behält er eine Sicherung.'],
      ['Browser', 'Hat einen eigenen Browser neben dem Chat und kann über eine Erweiterung auch dein Edge, Chrome, Brave oder Opera benutzen.'],
      ['PC-Steuerung', 'Bedient Maus und Tastatur in jedem Programm. Esc stoppt ihn sofort.'],
      ['3D, Video, Blender', 'Bringt getestete Baukästen mit. Die App vermisst jede 3D-Szene und sagt dem Modell, was schwebt, verdeckt oder abgeschnitten ist.'],
      ['Video-Edits', 'Misst ein Vorlage-Video aus, baut es mit deinen eigenen Inhalten nach und vergleicht das Ergebnis in Zahlen.'],
      ['Ultracode', 'Für große Aufträge: Er prüft sein Ergebnis bis zu dreimal gegen deinen Auftrag und behebt, was er findet.'],
      ['Deine eigenen Modelle', 'Findet Modelle in Ollama, LM Studio, llama.cpp, Jan, KoboldCpp und vLLM. Cloud-Modelle gehen mit deinem eigenen Schlüssel.'],
      ['Skills und Plugins', 'Nutzt Skills von GitHub und skills.sh und verbindet Dienste über den offenen Standard MCP.']
    ],
    fragtTitel: 'Du bestimmst, was er allein darf', fragtText: 'Vier Stufen, von der Frage vor jeder Änderung bis zum freien Arbeiten. Auf jeder Stufe fragt er, bevor er auf Webseiten etwas kauft, abschickt oder löscht, außer in der höchsten Stufe auf Seiten von deinem eigenen PC.',
    fragt: [['Alles fragen', 'Fragt vor jeder Änderung, jedem Befehl und jeder Webseite'], ['Mittel', 'Ändert Dateien im Projekt, fragt bei Befehlen und neuen Webseiten'], ['LAuto', 'Führt aus, was das Modell selbst als harmlos einstuft'], ['Onlydel', 'Fast alles läuft, er fragt, bevor mehreres gelöscht wird']],
    pcTitel: 'Was dein PC braucht',
    pc: [['System', 'Windows 11'], ['Grafikkarte', 'NVIDIA RTX oder AMD Radeon ab RX 6000, ab 8 GB'], ['RAM', '24 GB'], ['Freier Speicherplatz', '52 bis 64 GB'], ['Getestet mit', 'Laptop mit RTX 5060, 8 GB, 24 GB RAM. AMD-Karten sind noch nicht getestet.']],
    fragenTitel: 'Fragen',
    fragen: [
      ['Was ist ein Agent-Harness?', 'Das ist das Programm um ein Sprachmodell herum. Ein Modell allein schreibt nur Text. Der Harness gibt ihm Werkzeuge: Er öffnet Dateien, führt Befehle aus, benutzt einen Browser, sieht sich Bilder vom Bildschirm an und fragt dich vor allem, was riskant ist. Arnolds Harness ist für Modelle gebaut, die auf deinem eigenen PC laufen.'],
      ['Welcher KI-Agent läuft lokal mit 8 GB Grafikspeicher?', 'Arnolds Harness. Er nutzt Qwen4-35B-A3B in einer verkleinerten Fassung. Ein Teil des Modells liegt auf der Grafikkarte, der Rest im RAM. Auf unserem Laptop mit RTX 5060 und 24 GB RAM schreibt er rund 100 Tokens pro Sekunde, wenn genug RAM frei ist.'],
      ['Ist er wirklich kostenlos?', 'Ja. Die App ist quelloffen unter der MIT-Lizenz, und das Modell läuft auf deinem PC. Niemand rechnet Nachrichten ab. Kosten entstehen nur, wenn du mit deinem eigenen Schlüssel ein Cloud-Modell verbindest.'],
      ['Geht das ohne Internet?', 'Das Modell läuft nach dem Download ohne Internet. Websuche, Webseiten und Updates brauchen natürlich eine Verbindung.'],
      ['Ist ein lokales Modell so gut wie eins aus der Cloud?', 'Nicht überall. In unserem eigenen Test mit Prüflisten und fünf Aufträgen kam das lokale Modell auf 95 von 100 Punkten und Claude Sonnet auf 100, bei einem Lauf je Auftrag. Sonnet war schneller, und seine Szenen sahen besser aus. Dafür hast du keine Rechnung, kein Limit, und deine Dateien bleiben bei dir.'],
      ['Kann ich ihn mit Ollama oder LM Studio nutzen?', 'Ja. Beim ersten Start sucht die App nach Modellen, die schon auf deinem PC sind, und bietet sie an. Empfohlen bleibt das eigene Modell.'],
      ['Warum warnt Windows vor dem Setup?', 'Weil das Setup kein gekauftes Zertifikat hat. Wähle „Weitere Informationen“ und dann „Trotzdem ausführen“. Der ganze Quellcode liegt auf GitHub, und Updates sind unterschrieben und werden vor dem Einspielen geprüft.']
    ],
    schlussTitel: 'Probier ihn auf deinem PC aus', schluss: 'Etwas klappt nicht, oder du hast eine Idee? Schreib es auf GitHub, auf Deutsch oder Englisch.', fehler: 'Problem melden',
    fuss: 'Freie Software unter der MIT-Lizenz. Diese Seite setzt keine Cookies und lädt nichts von anderen Firmen. VW und Passat sind Marken von Volkswagen, das mit diesem Projekt nichts zu tun hat.', bildAlt: 'Animierte 3D-Szene, gebaut vom lokalen Modell: '
  }
};
const LOGO = '<svg viewBox="0 0 256 256" aria-hidden="true"><rect x="8" y="8" width="240" height="240" rx="56" fill="#f2b84b"/><path fill="#14232a" fill-rule="evenodd" d="M158 50H214V206H168V180H124L105 206H52ZM168 106 136 152H168ZM66 84H120L111 97H66ZM40 116H97L88 129H40Z"/></svg>';

function seite(t) {
  const w = t.pfad ? '../' : '', url = WEB + t.pfad, bild = WEB + 'medien/vorschau.png', video = (n, alt, extra = '') => `<video ${extra} muted loop playsinline preload="none" poster="${w}medien/${n}.jpg" aria-label="${e(alt)}"><source src="${w}medien/${n}.mp4" type="video/mp4"></video>`;
  const daten = [{ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Arnolds Harness', alternateName: 'Arnolds Harness local AI agent', description: t.kurz, url, image: bild, applicationCategory: 'DeveloperApplication', operatingSystem: 'Windows 11', softwareVersion: V, downloadUrl: DL, fileSize: MB + ' MB', license: 'https://opensource.org/license/mit', inLanguage: ['en', 'de'], isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }, author: { '@type': 'Person', name: 'Arnolddev', url: 'https://github.com/Arnolddevcode' }, sameAs: [GH] },
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: t.fragen.map(([f, a]) => ({ '@type': 'Question', name: f, acceptedAnswer: { '@type': 'Answer', text: a } })) }];
  return `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(t.titel)}</title>
<meta name="description" content="${e(t.kurz)}">
<meta name="google-site-verification" content="iQnW2fyFVGNcYYcSa1ZohaG5ghiNbBiRX4GAi__L8dM">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${WEB}">
<link rel="alternate" hreflang="de" href="${WEB}de/">
<link rel="alternate" hreflang="x-default" href="${WEB}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Arnolds Harness">
<meta property="og:title" content="${e(t.titel)}">
<meta property="og:description" content="${e(t.kurz)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${bild}">
<meta property="og:image:width" content="1280">
<meta property="og:image:height" content="720">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#14232a">
<link rel="icon" href="${w}medien/icon.png" type="image/png">
<link rel="stylesheet" href="${w}stil.css?v=${STAND}">
<script type="application/ld+json">${JSON.stringify(daten).replace(/</g, '\\u003c')}</script>
</head>
<body>
<header class="kopf"><a class="marke" href="${t.pfad ? './' : './'}">${LOGO}<span>Arnolds Harness</span></a>
<nav><a href="${GH}">GitHub</a><a href="${t.andere}" hreflang="${t.andereLang}" lang="${t.andereLang}">${t.andereName}</a></nav></header>
<main>
<section class="held"><div class="worte">
<h1>${e(t.h1)}</h1>
<p class="gross">${e(t.unter)}</p>
<p class="tun"><a class="knopf" href="${DL}">${e(t.laden)}</a> <a class="still" href="${GH}">${e(t.code)}</a></p>
<p class="klein">${e(t.ladenKlein)}</p></div>
<div class="bild">${video(t.szenen[0][0], t.bildAlt + t.szenen[0][1], 'id="film" autoplay')}<button class="halt" type="button" data-an="${e(t.pause)}" data-aus="${e(t.weiter)}">${e(t.pause)}</button></div>
</section>
<section class="auftraege" aria-labelledby="b"><h2 id="b">${e(t.buehneTitel)}</h2><p>${e(t.buehneText)}</p>
<div class="wahl">${t.szenen.map(([n, name, text, zeit], i) => `<button type="button" class="auftrag" data-n="${w}medien/${n}" data-alt="${e(t.bildAlt + name)}" aria-pressed="${!i}"><b>${e(name)}</b><span>${e(text)}</span>${zeit ? `<i>${e(zeit)}</i>` : ''}</button>`).join('\n')}</div>
</section>
<section class="echt" aria-labelledby="r"><h2 id="r">${e(t.realTitel)}</h2><p>${e(t.realText)}</p>
<figure>${video('real', t.real, 'data-still')}<figcaption>${e(t.real)}</figcaption></figure>
</section>
<section class="edits" aria-labelledby="e"><h2 id="e">${e(t.editTitel)}</h2><p>${e(t.editText)}</p>
<figure>${video('edit', t.edit, 'data-still')}<figcaption>${e(t.edit)}</figcaption></figure>
<figure>${video('comic', t.comic, 'data-still')}<figcaption>${e(t.comic)}</figcaption></figure>
</section>
<section class="mehr" aria-labelledby="m"><h2 id="m">${e(t.mehrTitel)}</h2>
<figure class="spiele">${video('games', t.spiele, 'data-still')}<figcaption>${e(t.spiele)}</figcaption></figure>
<figure class="filme"><div>${video('film', t.film, 'data-still')}${video('ad', t.film, 'data-still')}</div><figcaption>${e(t.film)}</figcaption></figure>
</section>
<section class="tempo" aria-labelledby="t"><h2 id="t">${e(t.tempoTitel)}</h2><p>${e(t.tempoText)}</p>
<div class="rennen" aria-hidden="true"><div><pre></pre><p><span>1.5.6</span><canvas></canvas><b>38</b> tok/s</p></div><div class="neu"><pre></pre><p><span>1.6.0</span><canvas></canvas><b>102</b> tok/s</p></div></div>
<button type="button" class="still nochmal">${e(t.nochmal)}</button></section>
<section class="kann" aria-labelledby="k"><h2 id="k">${e(t.kannTitel)}</h2><dl>${t.kann.map(([a, b]) => `<div><dt>${e(a)}</dt><dd>${e(b)}</dd></div>`).join('')}</dl></section>
<section class="fragt" aria-labelledby="f"><h2 id="f">${e(t.fragtTitel)}</h2><p>${e(t.fragtText)}</p><ol>${t.fragt.map(([a, b], i) => `<li><span class="stufe" aria-hidden="true">${[0, 1, 2, 3].map(j => `<i${j <= i ? ' class="an"' : ''}></i>`).join('')}</span><b>${e(a)}</b><span>${e(b)}</span></li>`).join('')}</ol></section>
<section class="pc" aria-labelledby="p"><h2 id="p">${e(t.pcTitel)}</h2><table>${t.pc.map(([a, b]) => `<tr><th scope="row">${e(a)}</th><td>${e(b)}</td></tr>`).join('')}</table></section>
<section class="fragen" aria-labelledby="q"><h2 id="q">${e(t.fragenTitel)}</h2>${t.fragen.map(([f, a], i) => `<details${i < 2 ? ' open' : ''}><summary><h3>${e(f)}</h3></summary><p>${e(a)}</p></details>`).join('')}</section>
<section class="schluss"><h2>${e(t.schlussTitel)}</h2><p class="tun"><a class="knopf" href="${DL}">${e(t.laden)}</a> <a class="still" href="${GH}/issues">${e(t.fehler)}</a></p><p>${e(t.schluss)}</p></section>
</main>
<footer><p>${e(t.fuss)}</p></footer>
<script src="${w}seite.js?v=${STAND}" defer></script>
</body>
</html>
`;
}
fs.mkdirSync(path.join(Z, 'de'), { recursive: true }); for (const t of Object.values(T)) fs.writeFileSync(path.join(Z, t.pfad, 'index.html'), seite(t));
for (const f of ['stil.css', 'seite.js']) fs.copyFileSync(path.join(hier, f), path.join(Z, f)); for (const f of fs.existsSync(path.join(hier, 'fest')) ? fs.readdirSync(path.join(hier, 'fest')) : []) fs.copyFileSync(path.join(hier, 'fest', f), path.join(Z, f));      // fest: Dateien wie die Google-Bestaetigung
fs.writeFileSync(path.join(Z, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${Object.values(T).map(t => `<url><loc>${WEB + t.pfad}</loc><lastmod>${TAG}</lastmod>${Object.values(T).map(x => `<xhtml:link rel="alternate" hreflang="${x.lang}" href="${WEB + x.pfad}"/>`).join('')}</url>`).join('\n')}\n</urlset>\n`);
fs.writeFileSync(path.join(Z, '.nojekyll'), '');
for (const t of Object.values(T)) console.log(t.lang, 'Titel', t.titel.length, 'Zeichen, Beschreibung', t.kurz.length);
