# P vs NP (projects/pnp/)

The project page is `index.html` (item `pnp` in `_data/home.yml`, with `versions:`), and each version has a
full-screen view of its own:

- `daily` in the item's `versions:` (no page of its own): the daily video, which leads the page (Joel, Dec 28). One a day,
  `videos/pnp-<yyyy-mm-dd>.mp4`, made in `pnp/tourvid/d<mmdd>/` in `joelisjoel/joelisjoel` and put here by
  `pipeline/site_daily.py <this repo> d<mmdd>`: it copies the video, writes this entry, adds the What's new line and sets
  `updated:`. The list of versions follows it (`versions_index: after`).
- `viz/`: version 4, the prize in the middle (since Jan 1, 2027; `index.html`, `viz.js`, `viz.json`, `ids.json`, `viewlink.js`, the
  title face and its license). Written by `pipeline/site_viz.py <folder with viz.json> <this folder>` from `pages/viz.html` and
  `pages/viz.js` in `joelisjoel/joelisjoel` (folder `pnp/`), which fills the page's numbers from the data that
  `pipeline/build_viz.py` makes; edit the source there. How marks are placed is at the top of `viz.js`; the test of the rule
  is F9.16 in `pnp/tour/RESEARCH.md`. Tour stops are `#view=<key>`, a claim is `#view=whole&sel=<id>` (`#og-<id>` works too):
  never rename a key. The cover is `images/versions/pnp-viz.jpg`.
- `tour/`: version 3, the guided tour (`index.html`, `tour.js`, `tour.json`, `fonts/`), written by
  `pipeline/site_tour.py <this repo>` from `pages/tour.html`, `pages/tour.js` and `tour/data/tour.json` in
  `joelisjoel/joelisjoel` (folder `pnp/`); edit the source there and rebuild. It's a draft that is rebuilt most days, so its
  numbers move with OpenGoat's record; keep numbers that would go stale out of its `stats:` in `_data/home.yml`. The
  picture is `images/versions/pnp-tour.jpg`. Every outside claim's source is in `pnp/tour/RESEARCH.md` there.
  Each chapter's video is `videos/pnp-tour-<n>.mp4` (n = 0 to 6, with its `-poster.jpg`), made in `pnp/tourvid/` there;
  add or replace a video here first, then rebuild. The videos are the product (Joel, Dec 26): the page is one video per
  chapter with 100 to 300 words beside it, one Share menu (Download is inside it) and its line-by-line sources, and no
  interactions. The menu's script is `tour/share.js`, a pinned copy of the studio's component (web style 20261229d, `share/`).
  `site_tour.py` stops outside that range. A video that isn't a chapter (the two-minute start, `#start`, "The tug of war" since Dec 29, `videos/pnp-2026-12-29-tug.mp4`, and the review of Dec 27, `#review`) is named by
  date, `videos/pnp-<yyyy-mm-dd>.mp4`, and its section in `pages/tour.html` names its own file. In `_data/home.yml` only
  the newest follow-on and chapter 0 are listed.
- `tug/`: version 2, the tug of war (`index.html`, `live.json` for the live rope, `tug_v2.json` for the field of Dec 12, and
  `tug_hist.json` for its replay, loaded on first play). Its tour, eight stops from 1971 to 2026, is `walk.json` (the stops and
  each claim's parent, from `pipeline/build_tug_walk.py`) and `viewlink.js` (view addresses and the Share menu, a pinned copy); a
  stop's address is `#view=<key>`, a claim's `#view=whole&sel=<id>`, so never rename a key. Some stops link to a second in a chapter's
  video: after a re-cut of chapter 2, 3 or 5, build `walk.json` again. The rope's daily update is `pipeline/daily_rope.sh <this repo>` there: it
  changes only `live.json` and the item's `updated:` line. What each mark shows is in `pnp/pages/tug_v2.sources.md`. The page is
  written by `pipeline/site_tug.py <page> <tug_v2.json> <out> <tug_hist.json> <walk.json>` from `pages/tug_v2.html` in
  `joelisjoel/joelisjoel` (folder `pnp/`); edit the source there. `tug_hist.json` comes from
  `pipeline/build_tug_history.py` and must be built from the same record as `tug_v2.json` (the script checks the ids).
  Tag Manager was added to the page here on Dec 13 (two script tags before `</head>`, Google hosts in its CSP; see
  Analytics in the root `CLAUDE.md`). `site_tug.py` keeps them on a rebuild (it keeps whatever the page it replaces has;
  `GTM=on` or `GTM=off` changes that; joelisjoel aa99658, Saga #47). Its script is `tug.js?v=<hash>`, also written by
  `site_tug.py`, so the CSP's `script-src` has no `'unsafe-inline'` (joelisjoel aea1990, Saga #120).
- `tug1/`: version 1, "the evidence so far" (`index.html` and `data.json`), frozen at the record of Dec 6 (the
  export changed shape on Dec 7). It was written by `pipeline/site_game.py` from `pages/game.html`, but that
  source has moved on since, so don't regenerate it: its breadcrumb, title and description were edited in
  place on Dec 12. On Dec 17 its one inline script was moved by hand to `tug1.js` (linked with `?v=` and the first 10
  hex digits of its SHA-256), and `'unsafe-inline'` dropped from `script-src` (Saga #120). If you edit `tug1.js`,
  update that `?v=`. On Dec 18 the outside contributors' handles came out of `data.json` (players read "Outside prover 1",
  "Outside prover 2"; a story's `o` is 1, not a handle) and `tug1.js` stopped printing them, under the studio privacy rule
  (the same change is in `build_game_data.py` and `pages/game.html`, joelisjoel 814fc96).

Old addresses are redirect stubs (`assets/redirect.js` keeps the #hash): `/pnp/` → this page (since Dec 29; `tug1/` before), `/pnp/tug/` → `tug/`,
`/projects/pequalsnp/` → this page. Published clips and posts use them: never delete a stub. The daily clips are
in `projects/pnp/videos/` (moved from `/videos/` on Dec 12); new clips go there too.

Style: the pinned versions and the known differences, kept on purpose, are listed once, in `pnp/README.md` under
"Style" (repo `joelisjoel/joelisjoel`); don't copy them here. The house style's one home is now `style/` in
`joelisjoel/Saga` (Saga PR #45).

- Voice, music and visual pins for the series: the `pnp` row of `studio/series.json` in `joelisjoel/Saga`, the one
  copy; don't restate them here. Clips already published keep their music.
