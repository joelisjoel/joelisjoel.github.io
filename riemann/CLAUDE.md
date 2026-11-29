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
