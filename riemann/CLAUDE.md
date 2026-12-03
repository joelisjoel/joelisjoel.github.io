# Riemann Proof Viz

Style: `viz/20261129a` (see `/style/README.md`). This page is where that
version (and `20261128a` before it) came from, so it already matches it:
plain-language popovers with a glossary, and the guided walk "How to read
this map" as example 0.

- Known difference: the controls live in `app.js`, not the shared
  `/style/viz/20261129a/controls.ts` and `viz-kit.css`. That works; switch to
  the shared kit only during the next substantial change, and keep the
  behavior identical when you do.
- Palette is its own (violet structure, cyan, amber emphasis), as the viz
  style allows.
- New conventions invented here belong upstream in a new style version, not
  only in this page.

## What people know (the water line)

On by default (Dec 3; Joel wants neutral colour where the labels are unknown): the readable edition (stage R) is
coloured by what people know and every other stage is neutral grey, since
only R has the notes. "Colours off" in the HUD brings back the depth colours
(violet). The walk is example "4 · Where the water line is";
`/riemann/#waterline` jumps to R (`waterline/` redirects there). Bump the
`?v=` on `app.js` (in `index.html`) and on the `viz.js` import (in `app.js`)
whenever either changes: Pages caches them for 10 minutes. Each file is coloured by
its own "Relation to the literature" note: gold the result and its reduction,
green known results in `New`, orange the new argument, blue `Lib`; a `Lib` file
with no note and no listed reference is grey; white threads are imports from the new argument into `Lib`.
Data: `data/waterline-readable.json` (categories, crossings, counts, walk
files) and `data/lit-readable.json` (notes, citations with links, GitHub
permalinks), built by `video/riemann/data-tools/waterline.py --stage` in
dendroslabs.github.io (see its README). `viz.js` draws it through
`addLayer`, `colorBy`, `catAlpha`, `rings` and `pairs`. Citations and their
links come from the proof repo, so only `https://` links are rendered. Say
only what the files say: the colours report each file's note, not a check of
it. The compact edition and the earlier stages have no such notes, so they
show grey.
