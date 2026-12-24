---
name: webseite
description: Webseiten und Oberflächen in HTML/CSS gestalten und bauen (Landingpage, Formular, Dashboard, Portfolio, kleine Web-App). Load before building or restyling any web page or web UI.
---
# Building a web page people remember

## 1. Decide before writing (in your thinking)
- List every item and every behavior the user asked for. For each behavior note the exact states: empty, wrong input, success, after reload, on the phone.
- Subject first: what does this place, product or person look, smell, sound like? Derive the style from that, not from "modern website". Write down: 5 named colors with hex values, two typefaces (system fonts are fine: Georgia, "Iowan Old Style", Palatino, "Segoe UI", "Trebuchet MS", Rockwell, Candara), one shape idea that repeats, and one memorable element (an illustration, a huge word, an unusual layout of the main content).
- Avoid the default look: purple gradients, three equal rounded cards with icons, everything centered, a grey shadow under every box, emoji as icons, ALL CAPS labels above every heading.

## 2. Craft
- Type: body 17 to 19 px, line height 1.55, at most 70 characters per line. Headings clearly larger (clamp(2.2rem, 6vw, 4.5rem) for the main one), tight line height 1.05. Use text-wrap: balance.
- Space: one scale (4, 8, 16, 24, 40, 64, 104). Sections breathe, related things sit close together. Align everything to one grid (max-width 1120 px, padding-inline clamp(20px, 5vw, 48px)): left and right edges of all sections, boxes and pictures form one straight line from top to bottom, also in the footer. In a two-column section both columns start at the same height and fill their column width; no lonely small box in a big empty area.
- Color: background, surface, text, muted text, accent. Contrast of text at least 4.5:1, also in dark mode and on the accent color. Define everything as CSS variables on :root and override them in [data-theme="dark"].
- Real content: concrete names, prices, times, short sentences in the language of the user. No filler. Do not invent facts that sound like claims: founding years, awards, reviews, "loved for 60 years", origins, certificates. If the user gave none, write about the product itself.
- Texts are read more than anything else. Write short, plain sentences a shop owner would really say. No wordplay that does not work, no invented words, no half sentences, only products and terms that really exist. When unsure about a word, use a simpler one.
- Spelling: use real ä ö ü ß é everywhere in visible text, even if the user typed ae, oe, ue.
- Drawings in SVG: build them from 8 or more shapes with highlight, shadow and detail (a loaf has a crust, cuts, a light side, a shadow below). A circle with a line is not an illustration. viewBox set, width 100 %, at least 160 px visible size. Reuse the page colors.
- Vary the layout from section to section: a list with dotted lines, a table, a wide band, two unequal columns. Prices right-aligned with font-variant-numeric: tabular-nums.

## 3. Behavior that must work
```html
<script>document.documentElement.dataset.theme = localStorage.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');</script> <!-- in <head>, before the styles: no flash -->
```
- Theme button: real <button>, aria-pressed, saves to localStorage, visible label or aria-label.
- Sticky navigation: `position: sticky; top: 0; z-index: 10` on the header itself, no overflow hidden on its parents, solid background, `scroll-margin-top` on the targets.
- Forms: `novalidate` on the form and your own checks in the submit handler. Message directly below the field (role="alert"), field gets aria-invalid, focus jumps to the first wrong field, message disappears when corrected. Check: empty, only spaces, e-mail without @ or domain, number 0, negative, too large, decimals. Success replaces the form or appears right there with the entered data. Escape user input (textContent, never innerHTML).
- Times and dates: compute them from new Date(), handle lunch breaks, closed days and midnight. Today's row gets a visible highlight that does not rely on color alone.
- Phone: `<meta name="viewport" content="width=device-width, initial-scale=1">`, no fixed widths, grids with `repeat(auto-fit, minmax(min(100%, 260px), 1fr))`, tables that fit 390 px, touch targets 44 px. Navigation must stay usable: let it wrap or scroll inside itself.
- Keyboard: visible :focus-visible. `@media (prefers-reduced-motion: reduce)` turns animations off. Animate at most one or two things.

## 4. Check like a critic
Screenshots at 1280 and 390 px, light and dark, top and further down. Also really operate the page with the browser tools (ToolSearch "browser"): submit the form empty, wrong and right, switch the theme and reload. Then list every defect and fix them together:
1. Is every requested item there, visible without searching, and does it work?
2. Does anything overlap, get cut off, wrap badly or cause sideways scrolling? Lay a ruler along the left and right edges: do all boxes line up? Are there big empty holes next to small content?
3. Is every text readable in both themes?
4. Do the drawings look like what they are meant to be? Is any drawing or logo cut off at the edge of its viewBox?
   Proofread: read out the whole page text (BrowserRead) and go through it line by line. Every word must exist, every sentence must make sense, every description must fit its product.
5. Cover the logo: could this page belong to any other company? Then the style is not specific enough. Strengthen the memorable element.
Keep improving until you would show the page in a portfolio.
