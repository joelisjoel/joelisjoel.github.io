# Riemann Proof Viz

The project is a series of views of one proof, each a version of the item:
the page `/projects/riemann/` (item `riemann` in `_data/home.yml`, drawn by
`_layouts/project.html` from its `versions:` list, newest first; see
"Versions" and "Project page" in the root `CLAUDE.md`) and one full-screen page per version:

| Version (`id`) | Page | Files | Dates |
|---|---|---|---|
| Knowledge tree 2 · statements (`knowtree2`) | `/projects/riemann/knowtree2/` | `index.html`, `tree.js` (2D canvas) | Dec 12– |
| Knowledge tree 1 · files (`knowtree1`) | `/projects/riemann/knowtree1/` | `index.html`, `stack.js` (imports `../jellyfish/viz.js`) | Dec 4–12 |
| Mirza's Jellyfish (`jellyfish`; Joel's name for it, Dec 13) | `/projects/riemann/jellyfish/` | `index.html`, `app.js`, `viz.js` (WebGL2) | Nov 27–Dec 3 |

- **Data**: the jellyfish and knowtree1 share `/riemann/data/` (the Nov 25
  readable edition and the earlier stages), loaded by absolute path
  (`/riemann/data/…`); knowtree2 has its own, for the commit it reads, in
  `projects/riemann/knowtree2/data/`. The build scripts in
  dendroslabs.github.io write both.
- **Old addresses are redirect stubs** in `/riemann/` and `/reimann/`
  (`assets/redirect.js`, which keeps `?query` and `#hash`): `/riemann/` →
  jellyfish (so `/riemann/#waterline` works), `/riemann/stack/` → knowtree1
  (`#banyan`, `#tree`), `/riemann/tree/` → knowtree2, `/riemann/waterline/` →
  jellyfish `#waterline`. Published videos and posts use them (one says
  "joelisjoel dot org slash riemann slash stack"): keep them.
- **Each view links up and sideways**: breadcrumb `joelisjoel / Riemann Proof
  Viz / <version>` (no Projects level, so it fits one line on a phone), an
  eyebrow to `/projects/riemann/`, and
  links to the neighbouring versions (the jellyfish's Examples menu, the
  stack's ‹ › buttons, knowtree2's ‹ button). The views are standalone, with
  their own CSP, but they load Tag Manager like the rest of the site (since
  Dec 13): the two GTM script tags before `</head>` and the Google hosts in
  their CSP (see Analytics in the root `CLAUDE.md`). A new version's page
  needs both, or its visits aren't counted.
- **`#grain`, "Exploring the Riemann Proof: files or lemmas?"** (at Joel's
  request, Dec 31) is a video only. It draws the proof at Knowledge tree 2's
  commit (Dec 12) twice, at one scale: 811 files, and the 23,905 statements
  inside them, and asks where known theory meets the new argument in each.
  The page of Knowledge tree 2 counts 24,514, because it also follows the names
  that Lean fills in. Script, scenes, `data/grain.json` and `sources.md` are in
  dendroslabs `video/riemann-grain/`.
- **`#least`, `#small` and `#chain`, "Exploring the Riemann Proof: not too
  small", "not too big" and "a chain of lifts"** (at Joel's request, Dec 31,
  like `#lift`) are videos only. They tell one story, in the order lift, chain,
  small, least, and each article links to the next. Scripts, scenes and
  `sources.md` are in dendroslabs `video/riemann-least/`, `riemann-small/` and
  `riemann-chain/`.
- **`#heroes`, "Heroes of the Riemann proof"** (at Joel's request, Dec 31) is a
  video only. Each file of the Nov 25 readable edition lights up in the year of
  the oldest paper its note names. Script, scenes, data and `sources.md` are in
  dendroslabs `video/riemann-heroes/`.
- **`#lift`, "Exploring the Riemann Proof: what is a lift?"** (at Joel's request,
  Dec 31: videos on the pieces that the first ones only named) is a video only.
  Script, scenes and `sources.md` are in dendroslabs `video/riemann-lift/`.
- **`#ascent`, "Visualizing the Riemann Proof: a step-by-step ascent"** (at
  Joel's request, Dec 29) is a video only, and the one to start with: it stays
  on top. It climbs the longest route of imports in Knowledge tree 1's 3D tree
  (the Nov 25 readable edition): 53 files. Script, scenes and `sources.md` are
  in dendroslabs `video/riemann-ascent/`.
- **`#landau`, "Landmarks of the Riemann Proof, 1: One side is enough"** (at
  Joel's request, Dec 29: after the main argument, one landmark lemma an
  episode, with the mathematician behind it) is a video only. Script, scenes
  and `sources.md` are in dendroslabs `video/riemann-landau/`. The next
  landmark goes above it, under `#ascent`.
- **`#steps`, "Visualizing the Riemann Proof: the last ten steps"** (at Joel's
  request, Dec 29) is a video only. Its 3D tree is a new one: one light for
  each of the 23,905 statements that the theorem uses, at the commit that
  Knowledge tree 2 shows. Script, scenes and `sources.md` are in dendroslabs
  `video/riemann-steps/`.
- **`#leaps`, "Exploring the Riemann Proof: three leaps"** (at Joel's request,
  Dec 29) is a video only, in the same 3D tree; it stays above `#whys`. Script, scenes and `sources.md` are in
  dendroslabs `video/riemann-gap/`.
- **`#whys`, "Exploring the Riemann Proof: four whys"** (Dec 29; it carries the
  series name of `/projects/riemann101/`) is a video only, with no page
  of its own: its links open statements in Knowledge tree 2 (`#sel=<name>`).
  Script, scenes and `sources.md` are in dendroslabs `video/riemann-whys/`.
- **Both pages use `layout: project`** (at Joel's request, Dec 29). `intro:` on
  the item is the video to start with, and must match that video's `file:`
  exactly, `?v=` too: change both together. Here it's the ascent; on
  `/projects/riemann101/` it's Episode 1.
- **`viz/` opens the newest view** (at Joel's request, Dec 30): a stub to
  `knowtree2/`, and `/projects/riemann101/viz/` is one too. Existing views keep
  their addresses; a new one goes at `viz/<name>/`, and both stubs then point
  to it.
- **Videos** live in `projects/riemann/videos/` (Joel's layout: each
  project keeps every version's videos in its own `videos/`, each with its
  `<name>-poster.jpg`, 1280x720, beside it): `riemann-proof-viz` and
  `riemann-tour` (jellyfish), `riemann-knowledge-tree` (knowtree1),
  `riemann-knowtree2` (knowtree2), and `riemann-knowtree2-x.mp4`, its X copy (2:19,
no end hold; not listed on the page; the re-cut of Dec 29). They moved there from `/videos/` on Dec 12;
  mp4s can't be redirected, so old direct links to `/videos/riemann-*.mp4`
  no longer work. Riemann music from now on: Lantern Grand (Joel's pick,
  Dec 12); the knowtree2 video uses it, the older videos keep Lantern.
- **A new version**: a folder `projects/riemann/<id>/`, a new entry at the top
  of the item's `versions:` (its explainer, numbers, videos and source), and a
  link to it from the version before.
- **The proof keeps changing** in `leanprover-community/riemann-hypothesis`
  (main at `d2b019f`, Dec 12: 821 Lean files in `src/`, which knowtree2
  reads); the jellyfish and knowtree1 show the Nov 25 readable edition
  (`lsernau/grh-lean` at `72fead1`, 803 files). The project intro and each
  version's `source:` in `home.yml` say which.

## The jellyfish (`jellyfish/`)

Style: `viz/20261129a` (see `style/README.md` in `joelisjoel/Saga`). This page is where that
version (and `20261128a` before it) came from, so it already matches it:
plain-language popovers with a glossary, and the guided walk "How to read
this map" as example 0.

- Known difference: the controls live in `app.js`, not the shared
  `style/viz/20261129a/controls.ts` and `viz-kit.css` (in `joelisjoel/Saga`; a page carries a pinned copy). That works; switch to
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
`/projects/riemann/jellyfish/#waterline` jumps to R (`/riemann/waterline/`
and `/riemann/#waterline` redirect there). Bump the `?v=` on `app.js` (in
`jellyfish/index.html`) and on the `viz.js` import (in `app.js` and in
`knowtree1/stack.js`) whenever either changes: Pages caches them for 10 minutes. Each file is coloured by
its own "Relation to the literature" note: gold the result and its reduction,
green known results in `New`, orange the new argument, blue `Lib`; a `Lib` file
with no note and no listed reference is grey; white threads are imports from the new argument into `Lib`.
Data: `/riemann/data/waterline-readable.json` (categories, crossings, counts, walk
files) and `/riemann/data/lit-readable.json` (notes, citations with links, GitHub
permalinks), built by `video/riemann/data-tools/waterline.py --stage` in
dendroslabs.github.io (see its README). `viz.js` draws it through
`addLayer`, `colorBy`, `catAlpha`, `rings` and `pairs`. Citations and their
links come from the proof repo, so only `https://` links are rendered. Say
only what the files say: the colours report each file's note, not a check of
it. The compact edition and the earlier stages have no such notes, so they
show grey.

## Knowledge tree 1: the knowledge stack (`knowtree1/`)

**Since Jan 1, 2027 (at Joel's request, Dec 31), on all three views:** opening
a popup never moves the picture. On a phone the card lies over the top panel,
scrolls, and stays off what was tapped; on a wide screen it moves to the left
side when the tapped file is under it. Don't tie the camera to the popup again.
In the 3D tree only: lit balls (`viz.balls`, drawn by `../jellyfish/viz.js`; the
Jellyfish doesn't set it) whose area is in proportion to the file's lines of
Lean, nothing added (`BALL`; the key and About say so), a few file names near the
tap (`placeNames()`), and **Fly** (`flight.js`): hold the pad and turn the phone
to look, slide the thumb to move, let go to stop. Motion is asked for only from
the tap on Fly, is never stored or sent, and everything works without it.

Added Dec 4 after Joel pointed out that height on the map is import depth,
not how hard a file is (it was `/riemann/stack/` until Dec 12). `knowtree1/`
is a separate page (`stack.js`, the jellyfish's renderer
`../jellyfish/viz.js`, readable edition only via `loadStage`): each file is lifted onto
a floor by the mathematics it takes to read (K, grades 1-12, College, PhD,
Research, Frontier, the theorem on top); inside a floor a file sits above the
same-floor files it imports. `viz.alt` animates tree ↔ stack (the page opens
on the tree and lifts; `#tree` stays there), `viz.extra` draws the Mathlib
topics (school and college maths found in the code by Lean names, a text
match), `viz.threadA` fades the tree's threads. Colours are the same
what-people-know layer as the map.
Data: `/riemann/data/stack-readable.json`, built by `video/riemann/data-tools/stack.py`
in dendroslabs.github.io from `levels-readable.json` (Claude's rating of each
file against `STACK-RUBRIC.md`, with a reason and a confidence). Say that the
floors are Claude's estimate wherever they are shown. A future video should
show the transformation from the dependency tree to the stack (Joel's idea).

"Every import" (at Joel's request, Dec 8; `#banyan` opens
with it on) adds the 931 imports that are not a file's longest-chain thread as
pale gold `viz.pairs` (1,733 in all; 420 files are imported by more than one
file). The banyan is the metaphor: aerial roots that drop from the branches
and grow into new trunks. Popups say how many files import a file.

## Knowledge tree 2: the lemma tree (`knowtree2/`)

Added at Joel's request, Dec 12 (it was `/riemann/tree/`
briefly). `knowtree2/` is a 2D canvas page
(`tree.js`, no WebGL): an icicle of the dominator tree of the proof's
declarations. Each declaration hangs under the last result that every chain of
uses from the theorem passes through, so everything under a bar exists only to
prove it; a bar is as wide as its lines of Lean (own plus subtree). Colours:
the file's water-line colour (default), its stack floor (Claude's estimate,
per file; the 28 files new in `d2b019f` that the proof reaches were rated
on the same rubric in dendroslabs `video/riemann/data-tools/levels-d2b019f-new.json`,
the rest keep their Nov 25 rating by module name), or the declaration's kind. Popups name the kind in plain words,
say where it hangs and why, give the file, its pieces and a GitHub link, and
carry the glossary; the walk "How to read this tree" is six steps (trunk, a
self-contained argument, a shared tool, one file in many pieces, the answer).
"Light up its file" shows a file's declarations scattered across the tree.
"Light up" in the HUD (and a button in walk steps 3 and 4) lights two sets
the video shows: every self-contained argument (`argRoot >= 0`, 626, drawn at
true width) and the shared tools on the trunk (single statements right under
a trunk result, 6,970, drawn as marks with the trunk kept bright); added Dec 13
for Quality's walkthrough check (check 11, Saga #2), so the video's c4, c5 and
e2 shots can be made on the page. The view is linkable: `#sel=<statement>`,
`#lit=args|tools`, `#file=<path or file name>`, `#walk` (joined with `&`);
the page keeps the hash in step with what is open. Landmark lemmas (at Joel's
request, Dec 29 and 30): `landmarks.js` lists the theorem and 39 lemmas, each
with `who` the main idea is credited to, `also` (everyone else behind it, each
with a few words on what they did), the idea in plain words, and a source for
every credit (a credit without a `src` cites the lemma's own file, whose note must
name the person and the year). The page draws a white ring at each one's true
place, joins rings that would touch into one with a count, sorts the list from
the theorem down or by year, and opens it with `#landmarks`; the counts of
lemmas and people are computed. Add a lemma only when its own name, note or
file note names the person, theorem or paper (the checks are in dendroslabs
`video/riemann-hs/research/LANDMARKS.md`). Name things exactly in labels: a
lemma, a file, an import, a Mathlib topic, never "a ball" or "a dot" alone. Rings hide during the walk. The
trail above the tree follows the open statement. On a phone the card covers
the panel and the trail, and stops above the bar you tapped (`placePop()`).
"Copy link to this view" (in each popup, and "Link" in
the light-up chip) copies it (Saga #59).
Data (since Dec 12 for `d2b019f`, in `knowtree2/data/`): `tree.json` (preorder, children largest first, with the
headline numbers in `stats`; the page computes every number it shows from
them) and `tree-docs.json` (first sentence of each docstring,
loaded when a popup first opens), built by `video/riemann/data-tools/lemmas.py`
and `lemmatree.py` in dendroslabs.github.io (see its README). The uses come
from reading the source text, not from Lean; instance and simp uses are
inferred, so say the counts are close, not exact. Bump `?v=` on `tree.js` and
the `V` constant inside it when either the script or the data changes.
