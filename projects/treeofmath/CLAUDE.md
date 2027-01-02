# The Tree of Math

## Where things are

The project was renamed from Left to Solve at Joel's request, Dec 28, and moved here on Dec 29; Left to Solve is now one of its
sources. The page is `/projects/treeofmath/` (item `treeofmath` in `_data/home.yml`, with a `versions:`
list), the interactive tree is `/projects/treeofmath/viz/` (the layout Joel set for every project, Dec 28 and 29: page at
`/projects/<project>`, alias `/<project>`, viz at `<project>/viz`), and the first tree is `/projects/treeofmath/tree/` (`index.html`, `app.js`,
`data.js`). `/treeofmath/` is the short link, and `/mathtree/` a second one.

**Old addresses are redirect stubs; never delete one** (`assets/redirect.js` keeps `?query` and `#hash`). They point straight at
the final address, not at each other: `/projects/lefttosolve/`, `/projects/left-to-solve/` and `/projects/learntosolve/` → the page;
`/projects/lefttosolve/math/` and `/projects/treeofmath/vis/` (the address for its first half hour) → `viz/`; `viz/levels/` and `vis/levels/` (a one-level-at-a-time phone view, open for half a day on Dec 29) → `viz/`, which translates their `#` addresses; `/projects/lefttosolve/tree/`, `/projects/learntosolve/tree/` and `/lts/` → `tree/`
(`/lts/#rh` opens the RH view; the explainer video says "joelisjoel dot org slash L T S"). The version ids `math` and
`tree` are kept, so old `#math` and `#tree` links still open a section; the newest version is `states` (Dec 29).

**The page uses `layout: project`** (since the first videos on the tree itself, Dec 29): `intro:` is the video under Start here, the newest of the others is Latest,
and the rest are Past videos. Version `math` has no `url`, so its text shows under "About the videos"; keep it short and pointing at `#math`. The corrections themselves are in the item's
`more:`, under `{: #math}`, which keeps old links to `#math` working. A clip under Start here needs its `poster:` named.

**The videos on the tree itself:** `treeofmath-2026-12-29-open.mp4` ("Where is the open math?", staging repo `video/tree-where-open/`) and
`treeofmath-2026-12-29-solved.mp4` ("What does solved mean?", `video/tree-what-solved/`), CRF 25 copies of the masters with metadata stripped. They film `viz/` with the
Dec 27 data and replace the two wide videos below. Their numbers and sources are in each folder's `SOURCES.md`.
`treeofmath-2027-01-01-one-problem.mp4` ("One problem, two answers", `video/tree-one-problem/`) follows the problem `mse-3193902` on the Dec 29 data: a CRF 27 copy, 1080p, encoded
from the same frames, with the master's sound. If a later rebuild changes that problem's state, the video still says "not vetted yet"; say so on the page.

**The posted videos stay in `projects/lefttosolve/videos/`**, because a video file can't redirect. New ones go in
`projects/treeofmath/videos/`, with a `<name>-poster.jpg` beside each. Videos so far: `lefttosolve-2026-12-25.mp4`, day two of three daily explainers (Dec 24, 25, 26), a
1280x720 copy of the staging repo's `video/lts-2026-12-25/`. Day one isn't published (Joel, Dec 24). `lefttosolve-2026-12-26.mp4` is day three (`video/lts-2026-12-26/`), without its
first cut's claim that the OEIS marks A400474 as proved: a check of that page on Dec 27 didn't
find it. `lefttosolve-2026-12-26-short.mp4` is day three's vertical cut for phones
(`video/lts-2026-12-26-short/`), which doesn't use that example.

`triangle-check.py` is the test behind that video's "We tested it up to a thousand", a copy of the staging
repo's `video/lts-2026-12-26/tools/check_a400474.py`; the page links to it on GitHub.

**Review numbers come from two files.** Left to Solve's verdicts are the maintainers' (`content/open_review.json`) plus
community votes (`content/community_review.json`), merged by its own `lib/outcome.ts`. Until Dec 27 we read only the first, so
the first cuts of both Dec 26 videos said "about one in four" where it is one in three (re-cut the same day, same file names). After every rebuild run the staging repo's
`research/topical-tree/check_reviews.mjs`, which runs the site's own code against our data.

**A corrected statement is the same problem** (since the Dec 29 data). Left to Solve corrects a Lean statement by adding an edition,
`<id>-c2`. The tree keeps one mark for the problem, under its first id, in the state of its newest statement, and links with either id open
it. The rule and its counts are in the staging repo's `research/topical-tree/README.md`, *Corrected statements*. The two Dec 29 videos use the
Dec 27 counts, from before any correction, and the project page says so.

**Topic numbers in the Dec 25 and Dec 26 wide videos are wrong**, and the project page says so (corrected Dec 27). Until then our build
didn't read the files that give about a thousand newer problems their field, and drew them under "No field yet". Site totals were
right. `corrections.md` lists every changed number; the staging repo's `research/topical-tree/recount_fields.py` counts them both ways.
Don't post either of these old cuts; keep the corrections on the page as long as they are up.

`riemann-steps.md` lists the problems where the Riemann Hypothesis is a closed step, with the files
(Jan 1, 2027). The project page links to it and the first tree quotes it, so change them together.

**Keep the page short** (Joel, Dec 27: 100 to 300 words per video; the explainers are the
main product).

**The interactive tree (`viz/`) is exported, not written here.** Its source is the staging repo's
`research/topical-tree/` (dendroslabs, private): change it there, run `build.py` for new data, then
`to_site.py <this repo>/projects/treeofmath/viz <version stamp>`. Its README has the five states
(Joel, Dec 28 and 29: light blue known math and solved before, dark green solved and vetted, light green solved but not vetted, red flagged,
gold open), the views and the counts. The word is **"solved"**, not "proved" or "closed" (Joel, Dec 29; a disproof
is a solution too). On its own, in a count or a share, it means solved before plus solved and vetted; "solved, not vetted" is always written in full. Every screen gets the
whole tree (at Joel's request, Dec 29), with the path as rows on the card and a smooth zoom to whatever is tapped, its parents and its children; the staging README's *Going around* says how that works, and its `check_nav.cjs` tests it. Its
look since the evening of Dec 27 is data only, at Joel's request: fields split into branches
made from the sources' own topic tags, a ring shows each problem's state, and a line goes out only for recorded work. The staging folder's
`SOURCES.md` lists what each mark shows; its `check_marks.cjs` tests that every mark is real and can be tapped, so run it after a
rebuild. Links made before that with an `at=` position open the right view without it. After a rebuild,
update version `states` in `_data/home.yml` (stats, the five counts, `source:` commit) and the pictures
`images/versions/treeofmath-states.jpg` (also its social card) and `images/home/treeofmath.jpg` (the staging folder's `pictures.cjs` draws both).
Version `math` holds the Dec 25 and 26 videos and their corrections; its own tree isn't kept as a page (git has it at `f4451f9`). Style: `viz/20261228a`, with
the two-corner credits; `to_site.py` sets the corner date from the version stamp.
The tree's share and copy events are `treeofmath-viz#<view>` (`treeofmath-levels#<level>` for the phone view of Dec 29; `lefttosolve-math#<view>` before Dec 29, `treeofmath-vis` for an hour on Dec 29), and the first tree's are
`treeofmath-tree#<view>` (`lefttosolve-tree` before Dec 29, `learntosolve-tree` before Dec 23), so a report across those dates needs every name.

**This repository is public.** Cite direction as "Joel, <date>" or "at Joel's request, <date>", never in Joel's own words
(Ops, Dec 29). Quotes go in the private studio repository.

The rest of this file is about the first tree, `tree/`.
The source's name is "Left to Solve" (lefttosolve.com), never "learn to solve" (Joel, Dec 23). The card thumbnails keep their old
file names, `/images/home/learntosolve.jpg`, `/images/home/lefttosolve.jpg` and `/images/versions/lefttosolve-math.jpg`, because an image can't redirect and
shared cards point at them.

Style: `viz/20261129a` (see `style/README.md` in `joelisjoel/Saga`). Built Dec 12, 2026, from an
approved prototype; keep its look (dark ground `#000103`, cyan structure,
additive glow for the twigs, normal blending for the dense family fans and
canopy dots, violet shared-claim hubs, yellow for everything RH in the RH
view, amber eyebrow and "look here", gold ground glow, crown widened by
`KX = 1.28`). One change from the prototype: the ground glow is a flattened
radial ellipse, where the prototype clipped it to a band with hard edges.

The whole of [Left to Solve](https://lefttosolve.com/) (open maths problems
that AI agents prove in Lean) as one radial tree: root → six source families
→ problems on the canopy → reductions → steps → reductions … Claims that
turn up in two or more problems' trees are violet hubs wired to every copy.
`#rh` opens the RH view.

Words follow the series word rules of its day (closed versus proved, no
"unsolved"; Saga #89). Today's are in Saga `series/lts/SERIES.md`. Read them there; don't copy them
here. The data field is still called `proved`: only the page's words changed.

- `index.html`: the frame, CSP (`script-src 'self'` plus Tag Manager's
  host: no inline scripts; Tag Manager since Dec 13, see Analytics in the root
  `CLAUDE.md`),
  HUD, legend, About, control bar. Links `viz-kit.css` next to it, a pinned
  copy of the shared kit `style/viz/20261129a/viz-kit.css` from
  `joelisjoel/Saga` (private, so pages can't load it from there), and sets
  the palette on top.
- `app.js`: everything else (layout, rendering, picking, popovers, guided
  walk, controls).
- `data.js`: `window.LTS`, generated (below). Never edit by hand.

## Known differences, kept on purpose

- 2D: a one-finger drag pans; no orbit, no idle auto-rotate. Pick radius
  16px (the 2D value). The gesture code is ported into `app.js` from
  `controls.ts` with the same constants, not imported.
- No play button or scrubber: the data is one snapshot. The control bar
  holds Whole site / Highlight RH (state in `#rh`), How to read this tree,
  Views and links, Reset view. Phones hide How to read this tree there,
  because the HUD has its own "How to read this ›". There is no examples menu and no dated stories: the guided
  walk (example 0) is reached from the control bar and from the HUD.
- The walk's last step does two moves: it flies to the RH hub, holds for
  1.8 s, then zooms out to the whole tree with its totals.
- Rendering for phones (176,762 nodes): the full scene is drawn into an
  offscreen layer; during pan, pinch, wheel and flights the page shows that
  bitmap transformed, over a whole-tree layer kept per mode so nothing is
  ever blank, and redraws the scene 150 ms after the motion ends. DPR is
  capped at 2. Labels and the selection (amber) are drawn live on top.
- Labels are drawn on the canvas, placed greedily so they never overlap a
  panel or each other; phones get fewer, one-line labels.
- Phones (≤ 760px): the HUD folds its numbers and the legend behind
  "Numbers and colours"; About sits above the control bar; the popover is a
  sheet above the controls, and a tapped thing slides into view above it.

## Addresses (every view has a link)

Saga #59 / #62: every view opens from its own address, so a video, caption
or post can link straight to it and Quality can check that a shot is real.

`#view=<name>[&mode=rh|all][&at=<x>,<y>,<zoom>]`. Plain `#rh` still works and stays
canonical for the RH view (`/lts/#rh`, the explainer).

| Name | Opens |
|---|---|
| `whole`, `rh` | the whole tree; the RH view |
| `family-<mathoverflow\|papers\|wikipedia\|erdos\|classic\|oeis>` | one family, selected |
| `hub-<slug>` | a shared claim. Named hubs use `HUB_SLUG` in `app.js` (`rh`, `grh`, `schanuel-3`, `legendre`, `pnt`, `abc`, …); any other hub is `hub-c<8 hex>`, an FNV-1a hash of its Lean text |
| `problem-<id>` | a problem; `problem-<id>/<k>/<k>…` a reduction or step below it, by its 1-based position among its siblings at each level (positions hold for one snapshot only) |
| `deepest`, `one-step` | the deepest step on the site; the problems one step from closing (RH view, with a list) |
| `walk-<1…5>` | a step of the guided walk |

`mode` overrides the view's own mode. `at` is the world point at the centre of
the screen and the zoom relative to the whole tree, so a link opens on the
same spot on any screen. The address bar follows what is open
(`history.replaceState`, no camera). "Copy link to this view" (under every
popover, and in Views) adds `at`. The Views button lists the named views
(`viewNames()`). If a rebuild renames a named hub, add its new name to `HUB_SLUG`
so old links keep working. An unknown name leaves the page on the whole tree.

## Step names

A node names its step by its place, not just as a step in some problem (at Joel's request, Dec 23).
So a step's panel title and its label on the canvas read **Step 2.1 for abc
conjecture** (`stepName()`, `stepPath()` in `app.js`), and a reduction's read
**Reduction b of step 2 for …**. Steps are numbered within their reduction,
from 1, and a dot goes one level down: step 2.1 is step 1 of the reduction of
step 2. Where a problem or step has more than one reduction, the reductions
get letters (a, b, c, …, then aa) and a step of reduction b or later carries
its letter: step b2 is step 2 of reduction b; the first reduction's steps carry
none. A step that is a named shared claim keeps the claim's name as its title,
with its step name under it (and as a second line on the canvas). The numbers
are positions among siblings, the same as in view links, so they follow Left
to Solve's own R1/H1 order except where its R numbers skip one (744 parents on
Dec 18), and like view links they hold for one snapshot only. Shared claims
still read "a step in N problems' trees" (the series word rule).

## Numbers

Every count on the page comes from `data.js` (`stats`, `hubs`, `onestep`,
`families`, `meta`). Written in by hand, so check them after a rebuild:

- the download size in the loading box (`index.html`);
- `SHORT` (labels for the one-step problems in the RH view) and
  `WALK_PROBLEM` (Collatz) in `app.js`; unknown ids fall back to titles;
- the walk's Erdős 1052 quote (shown only while the biggest tree is
  Erdős 1052) and its Schanuel sentence (only while the most shared plain
  claim is a Schanuel claim);
- the Projects article in `_data/home.yml` (its numbers are from the
  Dec 13 snapshot, commit `31c15170c`).

The card thumbnail `/images/home/learntosolve.jpg` (also the page's
`og:image`) is this page's own render: 1280x860 at DPR 2 with the panels
hidden and canvas text turned off, cropped to 16:9 around the whole tree and
saved at 640x360 without metadata. Make it again the same way if the look
changes.

## Rebuilding the data

The scripts live in `dendroslabs.github.io`, `research/lts-tree/`:
`build_db.py` (a SQLite model of every problem, reduction, step and claim)
and `export_layout.py` (the radial layout and hubs, written as `data.js`).
Run them against a fresh checkout of `lefttosolve2/open-math-agents` (a git
clone: the commit and date are read with `git log`):

```bash
git clone --depth 1 https://github.com/lefttosolve2/open-math-agents oma
python3 -I build_db.py oma lts.db          # also writes grh_candidates.json next to lts.db
# GRH is matched by hand: read grh_candidates.json, list the claim ids that
# really are GRH in grh_confirmed.json (same folder), then run build_db.py again.
# RH restated in other words (no zeros of zeta with 1/2 < Re s < 1) is matched by
# hand too, in rh_confirmed.json: search the claims for riemannZeta zero-free forms.
python3 -I export_layout.py lts.db data.js
cp data.js <this repo>/projects/treeofmath/tree/data.js
```

Then bump the `?v=` on `data.js` (`DATA_URL` in `app.js`) and on `app.js`
(in `index.html`): Pages caches them for 10 minutes.

## What is not verified

Say only what the data says. Steps are matched by their Lean text, not
checked in Lean: two steps are the same claim when their text is identical
once spacing is tidied. Different wordings of one claim stay separate,
except RH and GRH, whose wordings were matched by hand. The layout's angles show
how much work hangs off a problem and mean nothing mathematically.
Statuses are as the repository recorded them at the snapshot.

## Testing

`window.LTSVIZ` exposes the view, the mode, the full-render times
(`renderMs`), `pick`, `hubScreen`, `nodeScreen`, `problemNode`, `showHit`,
`walk`, `setMode`, `resetView`, `goTo`, `parseHash`, `hashFor`, `resolveView` and
`viewNames` for Playwright. Serve the repo root
statically (`python3 -m http.server`) and open `/projects/treeofmath/tree/`; Jekyll isn't needed
for this page.
