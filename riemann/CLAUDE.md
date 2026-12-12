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

## The knowledge stack (`stack/`)

Added Dec 4 after Joel pointed out that height on the map is import depth,
not how hard a file is. `stack/` is a separate page (`stack.js`, same
renderer, readable edition only via `loadStage`): each file is lifted onto
a floor by the mathematics it takes to read (K, grades 1-12, College, PhD,
Research, Frontier, the theorem on top); inside a floor a file sits above the
same-floor files it imports. `viz.alt` animates tree ↔ stack (the page opens
on the tree and lifts; `#tree` stays there), `viz.extra` draws the Mathlib
topics (school and college maths found in the code by Lean names, a text
match), `viz.threadA` fades the tree's threads. Colours are the same
what-people-know layer as the map.
Data: `data/stack-readable.json`, built by `video/riemann/data-tools/stack.py`
in dendroslabs.github.io from `levels-readable.json` (Claude's rating of each
file against `STACK-RUBRIC.md`, with a reason and a confidence). Say that the
floors are Claude's estimate wherever they are shown. A future video should
show the transformation from the dependency tree to the stack (Joel's idea).

"Every import" (Dec 8, Joel: "give the banyan / DAG a try"; `#banyan` opens
with it on) adds the 931 imports that are not a file's longest-chain thread as
pale gold `viz.pairs` (1,733 in all; 420 files are imported by more than one
file). The banyan is the metaphor: aerial roots that drop from the branches
and grow into new trunks. Popups say how many files import a file.

## The lemma tree (`tree/`)

Added Dec 12 after Joel asked "is file the right atom? Look inside the files
and build a new knowledge tree based on lemmas". `tree/` is a 2D canvas page
(`tree.js`, no WebGL): an icicle of the dominator tree of the proof's
declarations. Each declaration hangs under the last result that every chain of
uses from the theorem passes through, so everything under a bar exists only to
prove it; a bar is as wide as its lines of Lean (own plus subtree). Colours:
the file's water-line colour (default), its stack floor (Claude's estimate,
per file), or the declaration's kind. Popups name the kind in plain words,
say where it hangs and why, give the file, its pieces and a GitHub link, and
carry the glossary; the walk "How to read this tree" is six steps (trunk, a
self-contained argument, a shared tool, one file in many pieces, the answer).
"Light up its file" shows a file's declarations scattered across the tree.
Data: `data/tree-readable.json` (preorder, children largest first, with the
headline numbers in `stats`; the page computes every number it shows from
them) and `data/tree-docs-readable.json` (first sentence of each docstring,
loaded when a popup first opens), built by `video/riemann/data-tools/lemmas.py`
and `lemmatree.py` in dendroslabs.github.io (see its README). The uses come
from reading the source text, not from Lean; instance and simp uses are
inferred, so say the counts are close, not exact. Bump `?v=` on `tree.js` and
the `V` constant inside it when either the script or the data changes.
