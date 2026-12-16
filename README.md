# Qwen Lokal

Ein KI-Agent, der komplett auf deinem eigenen Windows-PC läuft: Dateien, Befehle, Web, Bilder. Ohne Konto, ohne Cloud.

**[Setup herunterladen](https://github.com/LoewolfERSTELLER/qwen-lokal/releases/latest/download/Qwen-Lokal-Setup.exe)**

## Was du brauchst
- Windows 11
- NVIDIA-Karte oder AMD Radeon RX 6000, 7000 oder 9000. Getestet ist 8 GB Grafikspeicher mit 24 GB RAM; für 16-GB-Karten schlägt die App ein besseres Modell vor
- rund 55 GB freien Platz und eine gute Internetverbindung (einmalig rund 37 GB Download)
- einen aktuellen Grafiktreiber

## So geht es
1. Setup öffnen. Windows warnt, weil das Programm nicht mit einem gekauften Zertifikat signiert ist: „Weitere Informationen“, dann „Trotzdem ausführen“.
2. Die App erkennt deine Karte und schlägt ein passendes Modell vor. Ein Klick lädt alles.
3. Updates kommen von allein. Sie sind unterschrieben und werden vor dem Einspielen geprüft.

**AMD:** Download und Installation der AMD-Engine sind geprüft, der Betrieb auf einer Radeon noch nicht.

## Woher die Teile kommen
- Engine: [Strata](https://github.com/Niko1221/Strata) (MIT), wird beim Einrichten von dort geladen
- Modell: Qwen4-35B-A3B in der Fassung von [ISTA-DASLab](https://huggingface.co/ISTA-DASLab/Qwen4-35B-A3B-GSQ-RCO-GGUF) (Apache 2.0), wird von Hugging Face geladen
