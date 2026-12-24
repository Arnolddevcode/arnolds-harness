// Kleines Fenster beim Beenden, wenn das grosse schon zu ist. Zeigt nur den Vorhang mit dem Text aus dem Hauptprozess
window.intro.ende(new URLSearchParams(location.search).get('text') || '');
window.qwen.bei('ende', d => window.intro.ende(d.text));
