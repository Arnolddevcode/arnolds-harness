// Gemeinsame Teile beider Seiten: Adressen, Kopf, Fuss, Video, Symbole
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createHash } from 'node:crypto';
export const hier = path.dirname(fileURLToPath(import.meta.url)), V = JSON.parse(fs.readFileSync(path.join(hier, '..', '..', 'app', 'package.json'), 'utf8')).version;
export const MB = Math.round(fs.statSync(path.join(hier, '..', 'bau', `Arnolds-Harness-Setup-${V}.exe`)).size / 1e6);      // Groesse des zuletzt gebauten Setups
export const WEB = 'https://arnolddevcode.github.io/arnolds-harness/', GH = 'https://github.com/Arnolddevcode/arnolds-harness', DL = GH + '/releases/latest/download/Arnolds-Harness-Setup.exe';
export const STAND = createHash('sha1').update(['stil.css', 'seite.js'].map(f => fs.readFileSync(path.join(hier, f), 'utf8')).join('')).digest('hex').slice(0, 8);      // neue Fassung, neue Adresse
export const e = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), nackt = s => s.replace(/<[^>]+>/g, '');
export const LOGO = '<svg viewBox="0 0 256 256" aria-hidden="true"><rect x="8" y="8" width="240" height="240" rx="56" fill="#f2b84b"/><path fill="#14232a" fill-rule="evenodd" d="M158 50H214V206H168V180H124L105 206H52ZM168 106 136 152H168ZM66 84H120L111 97H66ZM40 116H97L88 129H40Z"/></svg>';
export const video = (w, n, alt, extra = 'loop') => `<video ${extra} muted playsinline preload="none" poster="${w}medien/${n}.jpg" aria-label="${e(alt)}"><source src="${w}medien/${n}.mp4" type="video/mp4"></video>`;
export const knoepfe = (t, zwei, adresse) => `<p class="tun"><a class="knopf" href="${DL}">${e(t.laden)}</a> <a class="mehr" href="${adresse}">${e(zwei)}</a></p>`;
export const kopf = (t, start) => `<header class="kopf"><div class="in"><a class="marke" href="${start}">${LOGO}<span>Arnolds Harness</span></a>
<nav>${t.menue.map(([a, b]) => `<a class="ort" href="${a}">${e(b)}</a>`).join('')}<a class="ort" href="${GH}">GitHub</a><a href="${t.andere}" hreflang="${t.andereLang}" lang="${t.andereLang}">${t.andereName}</a><a class="knopf" href="${DL}">${e(t.ladenKurz)}</a></nav></div></header>`;
export const daten = t => `<dl class="daten">${t.map(([a, b]) => `<div><dt>${e(a)}</dt><dd>${e(b)}</dd></div>`).join('')}</dl>`;
export const fragen = t => `<section class="zwei fragen" id="fragen"><div class="in"><h2>${e(t.frT || t.fragenTitel)}</h2><div>${t.fragen.map(([f, a]) => `<details><summary><h3>${e(f)}</h3></summary><p>${e(a)}</p></details>`).join('')}</div></div></section>`;
export const fuss = (t, mehr = '') => `<footer><div class="in"><p>${e(t.fuss)}</p>${mehr}</div></footer>`;
// Zahl und Einheit sowie Wortpaare in Ueberschriften nie am Zeilenende trennen
const fest = h => h.replace(/(\d) (GB|MB)/g, '$1\u00a0$2').replace(/<(h[123])\b[^>]*>.*?<\/\1>/gs, x => x.replace(/KI-Agent|Agent-Harness|Video-Edits|35B-Modell|Qwen4-35B-A3B|8-GB-Karte/g, '<span class="fest">$&</span>'));
// Gemeinsamer Kopf des Dokuments
export const dokument = (t, { w, url, en, de, bild, daten, art = 'website', dunkel = false, innen }) => `<!doctype html>
<html lang="${t.lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${e(t.titel)}</title>
<meta name="description" content="${e(t.kurz)}">
<meta name="google-site-verification" content="iQnW2fyFVGNcYYcSa1ZohaG5ghiNbBiRX4GAi__L8dM">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${en}">
<link rel="alternate" hreflang="de" href="${de}">
<link rel="alternate" hreflang="x-default" href="${en}">
<meta property="og:type" content="${art}">
<meta property="og:site_name" content="Arnolds Harness">
<meta property="og:title" content="${e(t.titel)}">
<meta property="og:description" content="${e(t.kurz)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${bild}">
<meta property="og:image:width" content="1280">
<meta property="og:image:height" content="720">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="${dunkel ? '#000000' : '#ffffff'}">
<link rel="icon" href="${w}medien/icon.png" type="image/png">
<link rel="stylesheet" href="${w}stil.css?v=${STAND}">
<script type="application/ld+json">${JSON.stringify(daten).replace(/</g, '\\u003c')}</script>
</head>
<body${dunkel ? ' class="nacht"' : ''}>
${fest(innen)}
<script src="${w}seite.js?v=${STAND}" defer></script>
</body>
</html>
`;
// Strichsymbole fuer "Was er kann", Reihenfolge wie in texte.mjs
export const SYMBOLE = ['<path d="m14 13-8 11 8 11M34 13l8 11-8 11M27 9l-6 30"/>', '<circle cx="24" cy="24" r="17"/><path d="M7 24h34M24 7c11 11 11 23 0 34C13 30 13 18 24 7Z"/>', '<path d="m13 8 24 16-11 3-6 11Z"/><path d="m27 29 8 11"/>', '<path d="m24 6 16 9v18l-16 9-16-9V15Z"/><path d="m8 15 16 9 16-9M24 24v18"/>', '<rect x="6" y="11" width="36" height="26" rx="5"/><path d="M14 11v26M34 11v26M6 19h8M6 29h8M34 19h8M34 29h8"/>', '<circle cx="24" cy="24" r="17"/><path d="m16 25 6 6 11-13"/>', '<rect x="13" y="13" width="22" height="22" rx="4"/><path d="M19 13V6M29 13V6M19 42v-7M29 42v-7M13 19H6M13 29H6M42 19h-7M42 29h-7"/>', '<path d="M19 12a5 5 0 0 1 10 0v3h8v9h-3a5 5 0 0 0 0 10h3v7H11V31H8a5 5 0 0 1 0-10h3v-6h8Z"/>'].map(p => `<svg viewBox="0 0 48 48" aria-hidden="true">${p}</svg>`);
