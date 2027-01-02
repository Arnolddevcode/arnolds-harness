// Texte der Startseite, Englisch und Deutsch
import { V, MB } from './teile.mjs';
export const T = {
  en: {
    lang: 'en', pfad: '', andere: 'de/', andereName: 'Deutsch', andereLang: 'de',
    titel: 'Arnolds Harness: local AI agent for Qwen4 on Windows, 8 GB',
    kurz: 'Free, open-source AI agent harness that runs on your own graphics card. It codes, builds 3D scenes and games, browses and controls your PC. No account.',
    h1: 'A local AI agent for Windows that runs on your own graphics card',
    unter: 'Free and open source, from 8 GB of graphics memory. No account, no subscription, no message limit.',
    satz: 'It reads and edits your files, runs commands, browses the web, controls your PC and builds things like the scenes on this page.',
    menue: [['#ergebnisse', 'Results'], ['#tempo', 'Speed'], ['#kann', 'Features'], ['qwen4-8gb-vram/', 'Qwen4'], ['#fragen', 'Questions']], ladenKurz: 'Download', zeige: 'Show: ',
    qTitel: 'Qwen4 35B on a card with 8 GB', qText: 'Our measurements, the settings behind them and an honest answer on which harness fits you.', qLink: 'Read how it works', frageAlt: 'The app asks: May Qwen run this command? With the buttons Allow, Always in this chat and Reject.',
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
    mehrTitel: 'Games and films too', spiele: 'Breakout with five different figures and minigolf with five holes. The model wrote and tested both. A script plays them here.', film: 'A short Blender film with characters.', spot: 'An ad with music. Like the film, it comes out as a finished MP4.',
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
    titel: 'Arnolds Harness: lokaler KI-Agent für Windows mit Qwen4',
    kurz: 'Kostenloser KI-Agent, der auf deiner eigenen Grafikkarte läuft (ab 8 GB). Er programmiert, baut 3D-Szenen und Spiele, surft und bedient deinen PC. Ohne Konto.',
    h1: 'Ein lokaler KI-Agent für Windows, der auf deiner eigenen Grafikkarte läuft',
    unter: 'Kostenlos und quelloffen, ab 8 GB Grafikspeicher. Kein Konto, kein Abo, kein Nachrichtenlimit.',
    satz: 'Er liest und ändert Dateien, führt Befehle aus, surft im Web, bedient deinen PC und baut Dinge wie die Szenen auf dieser Seite.',
    menue: [['#ergebnisse', 'Ergebnisse'], ['#tempo', 'Tempo'], ['#kann', 'Funktionen'], ['qwen4-8gb-vram/', 'Qwen4'], ['#fragen', 'Fragen']], ladenKurz: 'Download', zeige: 'Zeige: ',
    qTitel: 'Qwen4 35B auf einer Karte mit 8 GB', qText: 'Unsere Messwerte, die Einstellungen dahinter und eine ehrliche Antwort, welcher Harness zu dir passt.', qLink: 'So funktioniert es', frageAlt: 'Die App fragt auf Englisch: Darf Qwen diesen Befehl ausführen? Mit den Knöpfen Erlauben, Immer in diesem Chat und Ablehnen.',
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
    mehrTitel: 'Auch Spiele und Filme', spiele: 'Breakout mit fünf verschiedenen Figuren und Minigolf mit fünf Bahnen. Das Modell hat beide geschrieben und getestet. Hier spielt ein Skript.', film: 'Ein kurzer Blender-Film mit Figuren.', spot: 'Ein Werbespot mit Musik. Wie der Film kommt er als fertiges MP4 heraus.',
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
