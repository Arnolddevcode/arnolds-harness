# Kit for flat, drawn edits (flachfilm.js)

The reference is drawn: cartoon, comic, paper cut-out or motion graphics. If the measurement contains `LAYERS MEASURED`, copy that code, every number in it was measured and every layer was checked against the picture. A layer that is not in it does not exist in the reference: do not add sun rays, a checkered floor or rings on your own.
- Replace `HAUPTDING` and `WAS1`, `WAS2`. One `F.umkreist` is ONE thing for the whole video, never several that appear and disappear. Color per time comes from `F.farbwelt`.
- `HAUPTDING` in a drawn look: `F.comic(F.modell(window.MODELL_AUTO))` for a 3D model, or a picture with transparent background. Different objects over time: `[[0, F.comic(A)], [2.7, F.comic(B)]]`.
- Where the code says `HINTERGRUND`, the background is a drawing of its own: look at the picture pair and draw it with `F.lage({ z: 0, mal: (c, t) => { ... } })` in the measured colors (`F.farbe('hell', t)`, `F.farbe('dunkel', t)`): areas with bold outlines, the same shapes, the same number.
- Faces, characters, objects of the reference: `ImageParts("vorlage.mp4", zeit: 1.4, ziel: "teile1.js")` traces the flat shapes with their colors. Animate them with position, scale and rotation in `F.lage`: squash on the beat, eyes that move, lines that wobble.
- Extra texts: `F.text('...', { kasten: [l, t, r, b], ab, bis })`.
- `VideoCompare("index.html")` shows only the current stage. Work on that stage, then compare again.
