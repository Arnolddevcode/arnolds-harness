// node bauen.mjs [zielordner]   Baut die Webseite (Startseite und Qwen4-Seite, Englisch und Deutsch). Texte in texte.mjs und texte_qwen4.mjs, Aussehen in stil.css
// Ohne Zielordner nach update/repo/docs, das mit quellcode.mjs online geht. Mit Zielordner entsteht dort eine Vorschau
import fs from 'node:fs'; import path from 'node:path'; import { T } from './texte.mjs'; import { Q, PFAD, DATUM } from './texte_qwen4.mjs';
import { hier, V, MB, WEB, GH, DL, e, nackt, LOGO, SYMBOLE, video, knoepfe, kopf, daten, fragen, fuss, dokument } from './teile.mjs';
const DOCS = path.join(hier, '..', 'repo', 'docs'), Z = process.argv[2] ? path.resolve(process.argv[2]) : DOCS, TAG = new Date().toISOString().slice(0, 10);
const faq = t => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: t.fragen.map(([f, a]) => ({ '@type': 'Question', name: f, acceptedAnswer: { '@type': 'Answer', text: nackt(a) } })) }), autor = { '@type': 'Person', name: 'Arnolddev', url: 'https://github.com/Arnolddevcode' };
const kachel = (w, n, text, art = '') => `<figure class="kachel ${art}">${video(w, n, text)}<figcaption>${e(text)}</figcaption></figure>`;

function start(t) {
  const w = t.pfad ? '../' : '', url = WEB + t.pfad, bild = WEB + 'medien/vorschau.png';
  return dokument(t, { w, url, en: WEB, de: WEB + 'de/', bild, daten: [{ '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: 'Arnolds Harness', alternateName: 'Arnolds Harness local AI agent', description: t.kurz, url, image: bild, applicationCategory: 'DeveloperApplication', operatingSystem: 'Windows 11', softwareVersion: V, downloadUrl: DL, fileSize: MB + ' MB', license: 'https://opensource.org/license/mit', inLanguage: ['en', 'de'], isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' }, author: autor, sameAs: [GH] }, faq(t)], innen: `${kopf(t, './')}
<main>
<section class="held"><div class="in">
<h1>${e(t.h1)}</h1>
<p class="lead">${e(t.unter)}</p>
${knoepfe(t, t.code, GH)}
<p class="klein">${e(t.ladenKlein)}</p></div></section>
<section class="buehne" id="ergebnisse"><h2 class="nur-vorlesen">${e(t.buehneTitel)}</h2>
<ul class="galerie" tabindex="0" aria-label="${e(t.buehneTitel)}">${t.szenen.map(([n, name, text, zeit]) => `<li><figure>${video(w, n, t.bildAlt + name, '')}<figcaption><b>${e(name)}</b><span>${e(text)}</span><i>${e(zeit)}</i></figcaption></figure></li>`).join('\n')}</ul>
<div class="regler"><button type="button" class="halt" aria-label="${e(t.pause)}" data-an="${e(t.pause)}" data-aus="${e(t.weiter)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="p-an" d="M8 5h3v14H8zM13 5h3v14h-3z"/><path class="p-aus" d="M8 5v14l11-7z"/></svg></button><div class="punkte">${t.szenen.map(([, name], i) => `<button type="button" aria-label="${e(t.zeige + name)}"${i ? '' : ' aria-current="true"'}><i></i></button>`).join('')}</div></div>
<div class="in"><p class="klein mitte">${e(t.buehneText)}</p></div></section>
<section class="aussage"><div class="in"><p><span>${e(t.satz)}</span></p></div></section>
<section class="schwarz"><div class="in"><h2>${e(t.realTitel)}</h2><p class="lead">${e(t.realText)}</p>
<figure class="film">${video(w, 'real', t.real)}<figcaption>${e(t.real)}</figcaption></figure></div></section>
<section class="grau"><div class="in"><h2>${e(t.editTitel)}</h2><p class="lead">${e(t.editText)}</p>
<div class="kacheln edits">${kachel(w, 'edit', t.edit)}${kachel(w, 'comic', t.comic)}</div>
<h2 class="zweite">${e(t.mehrTitel)}</h2>
<div class="kacheln">${kachel(w, 'games', t.spiele, 'breit')}${kachel(w, 'film', t.film)}${kachel(w, 'ad', t.spot)}</div></div></section>
<section id="tempo"><div class="in"><h2>${e(t.tempoTitel)}</h2><p class="lead">${e(t.tempoText)}</p>
<div class="rennen" aria-hidden="true"><div><p><b>38</b> tok/s<span>1.5.6</span></p><canvas></canvas><pre></pre></div><div class="neu"><p><b>102</b> tok/s<span>1.6.0</span></p><canvas></canvas><pre></pre></div></div>
<p class="mitte"><button type="button" class="mehr nochmal">${e(t.nochmal)}</button></p>
<a class="schild" href="${PFAD}"><div><h3>${e(t.qTitel)}</h3><p>${e(t.qText)}</p><span class="mehr">${e(t.qLink)}</span></div><img src="${w}medien/qwen4.jpg" width="1280" height="720" alt="" loading="lazy"></a></div></section>
<section class="grau" id="kann"><div class="in"><h2>${e(t.kannTitel)}</h2><dl class="kann">${t.kann.map(([a, b], i) => `<div><dt>${SYMBOLE[i]}${e(a)}</dt><dd>${e(b)}</dd></div>`).join('')}</dl></div></section>
<section class="darf"><div class="in"><div><h2>${e(t.fragtTitel)}</h2><p class="lead">${e(t.fragtText)}</p>
<ol>${t.fragt.map(([a, b], i) => `<li><span class="stufe" aria-hidden="true">${[0, 1, 2, 3].map(j => `<i${j <= i ? ' class="an"' : ''}></i>`).join('')}</span><b>${e(a)}</b><span>${e(b)}</span></li>`).join('')}</ol></div><img src="${w}medien/frage.png" width="788" height="760" alt="${e(t.frageAlt)}" loading="lazy"></div></section>
<section class="zwei"><div class="in"><h2>${e(t.pcTitel)}</h2>${daten(t.pc)}</div></section>
${fragen(t)}
<section class="schluss"><div class="in">${LOGO}<h2>${e(t.schlussTitel)}</h2>${knoepfe(t, t.fehler, GH + '/issues')}<p class="klein">${e(t.schluss)}</p></div></section>
</main>
${fuss(t)}` });
}

function qwen(t) {
  const url = WEB + t.pfad, { w } = t, spanne = (a, b) => a === b ? a : `${a} ${t.lang === 'de' ? 'bis' : 'to'} ${b}`, groesste = t.rohre[0][1], de = t.lang === 'de';
  return dokument(t, { w, url, en: WEB + PFAD, de: `${WEB}de/${PFAD}`, bild: WEB + 'medien/qwen4.jpg', art: 'article', dunkel: true, daten: [{ '@context': 'https://schema.org', '@type': 'TechArticle', headline: t.h1, description: t.kurz, url, image: WEB + 'medien/qwen4.jpg', inLanguage: t.lang, datePublished: DATUM, dateModified: DATUM, author: autor, about: [{ '@type': 'SoftwareApplication', name: 'Arnolds Harness', operatingSystem: 'Windows 11', applicationCategory: 'DeveloperApplication', offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' } }] }, faq(t),
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Arnolds Harness', item: WEB + (de ? 'de/' : '') }, { '@type': 'ListItem', position: 2, name: t.titel, item: url }] }], innen: `${kopf(t, t.start)}
<main>
<section class="held schwarz"><div class="in">
<h1>${e(t.h1)}</h1>
<p class="lead">${e(t.unter)}</p>
${knoepfe(t, t.code, GH)}
<div class="gross">${video(w, 'qwen4', t.clip)}</div></div></section>
<section id="messwerte"><div class="in"><h2>${e(t.messT)}</h2><p class="lead">${e(t.mess)}</p>
<ol class="balken">${t.werte.map(([s, a, z]) => `<li><span>${e(s)}</span><i style="--a:${a};--z:${z}"></i><b>${spanne(a, z)}</b></li>`).join('')}</ol><p class="klein">${e(t.einheit)}</p>
<p class="text">${e(t.alltag)}</p>${daten(t.geraet)}</div></section>
<section class="grau" id="warum"><div class="in"><h2>${e(t.warumT)}</h2><div class="spalten"><div>${t.warum.map(p => `<p class="text">${p}</p>`).join('')}</div>
<figure>${t.rohre.map(([n, g]) => `<div class="rohr"><span>${e(n)}</span><b>${g} GB/s</b><i style="--g:${g / groesste * 100}%"></i></div>`).join('')}<figcaption>${e(t.rohreText)}</figcaption></figure></div></div></section>
<section id="anleitung"><div class="in"><h2>${e(t.tunT)}</h2><p class="lead">${e(t.tunText)}</p><ol class="schritte">${t.tun.map(([a, b]) => `<li><b>${e(a)}</b><span>${e(b)}</span></li>`).join('')}</ol></div></section>
<section class="grau" id="vergleich"><div class="in"><h2>${e(t.besteT)}</h2><div class="absaetze">${t.beste.map(p => `<p class="text">${p}</p>`).join('')}</div>
<h3 class="zweite">${e(t.wahlT)}</h3><div class="wahl">${t.wahl.map(([a, b, c]) => `<div><p>${e(a)}</p><b>${e(b)}</b><p>${e(c)}</p></div>`).join('')}</div></div></section>
<section class="zwei"><div class="in"><h2>${e(t.pcT)}</h2>${daten(t.pc)}</div></section>
${fragen(t)}
<section class="schluss"><div class="in">${LOGO}<h2>${e(t.schlussT)}</h2>${knoepfe(t, t.mehr, t.start)}</div></section>
</main>
${fuss(t, `<p>${e(t.standT)}</p>`)}` });
}
if (DOCS !== Z) fs.cpSync(DOCS, Z, { recursive: true });
const schreib = (pfad, text) => { fs.mkdirSync(path.join(Z, pfad), { recursive: true }); fs.writeFileSync(path.join(Z, pfad, 'index.html'), text); };
for (const t of Object.values(T)) schreib(t.pfad, start(t)); for (const t of Object.values(Q)) schreib(t.pfad, qwen(t));
for (const f of ['stil.css', 'seite.js']) fs.copyFileSync(path.join(hier, f), path.join(Z, f)); fs.cpSync(path.join(hier, 'schrift'), path.join(Z, 'schrift'), { recursive: true }); fs.cpSync(path.join(hier, 'medien'), path.join(Z, 'medien'), { recursive: true });
const paar = (x, datum) => Object.values(x).map(t => `<url><loc>${WEB + t.pfad}</loc><lastmod>${datum}</lastmod>${Object.values(x).map(y => `<xhtml:link rel="alternate" hreflang="${y.lang}" href="${WEB + y.pfad}"/>`).join('')}</url>`).join('\n');
fs.writeFileSync(path.join(Z, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${paar(T, TAG)}\n${paar(Q, DATUM)}\n</urlset>\n`); fs.writeFileSync(path.join(Z, '.nojekyll'), '');
for (const t of [...Object.values(T), ...Object.values(Q)]) console.log(t.lang, t.pfad || '/', 'Titel', t.titel.length, 'Beschreibung', t.kurz.length);
