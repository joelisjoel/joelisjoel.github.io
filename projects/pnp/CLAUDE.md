# P vs NP (projects/pnp/)

The project page is `index.html` (item `pnp` in `_data/home.yml`, with `versions:`), and each version has a
full-screen view of its own:

- `tug/`: version 2, the tug of war (`index.html` and `tug_v2.json`), written by `pipeline/site_tug.py` from
  `pages/tug_v2.html` in `joelisjoel/joelisjoel` (folder `pnp/`); edit the source there. Tag Manager was
  added to the page here on Dec 13 (two script tags before `</head>`, Google hosts in its CSP; see Analytics in
  the root `CLAUDE.md`): until the source has them too, the next regeneration drops them, so check after
  each rebuild.
- `tug1/`: version 1, "the evidence so far" (`index.html` and `data.json`), frozen at the record of Dec 6 (the
  export changed shape on Dec 7). It was written by `pipeline/site_game.py` from `pages/game.html`, but that
  source has moved on since, so don't regenerate it: its breadcrumb, title and description were edited in
  place on Dec 12.

Old addresses are redirect stubs (`assets/redirect.js` keeps the #hash): `/pnp/` → `tug1/`, `/pnp/tug/` → `tug/`,
`/projects/pequalsnp/` → this page. Published clips and posts use them: never delete a stub. The daily clips are
in `projects/pnp/videos/` (moved from `/videos/` on Dec 12); new clips go there too.

Style: viz/20261128a for the views (tug 1 from Nov 29); video and audio 20261128a for the daily clips (from the
Nov 28e cut); voice 20261128b, the narrator Medi, for clips from Nov 29 to Dec 2, and voice 20261202a (Medi
2026-12-02a) from Dec 3. See `/style/README.md`; the full list of known differences is in `pnp/README.md`
under "Style".

Known differences, kept on purpose (tug 1 unless noted):
- Its own near-black green ground and grey-green structure; blue P = NP vs red
  P ≠ NP for the two sides (the viz style's convention), amber for "look here".
- 2D: no orbit or auto-rotate; a one-finger drag pans; zoom 1x to 12x.
- The popover is a lemma's whole story: a side panel on wide screens, a sheet
  on phones.
- Four menus (Examples, Odds, People, About) rather than one examples menu.
- Scrubber stops are days; it is 44px tall for the tap target.
- No web fonts load; system fonts show.
- The question's lean (a reach gauge and "walls" on each plan) is the page's
  own idea; with the day stops and the peeking popover it is a candidate for
  the next viz version.
- Clips: 1920x1080 for X (the site copy is the style's 1280x720); no silent
  cold open, because the first frame is X's thumbnail; one continuous render
  of the live page, with camera shots for the 2–5 s scenes; the end card adds
  where the question stands.
- Music: Joel chose **Seven Eighths** for the P vs NP series on Dec 12 (felt
  piano with pizzicato answers in 7/8 on the 120 bpm grid, double bass on each
  group, soft string pad and click, D minor to D major). The house default
  stays Lantern (`audio/20261129a`). Joel, Dec 12: "use 78 for the pnp scores
  for now", starting with the tug-of-war explainer; clips already published
  keep their music. Source: repo
  `dendroslabs.github.io`, `video/score-lab/cues/r4_05_seven_eighths.py`
  (laid out for a 55 s excerpt; the score-lab session is turning it into a
  kit that fits any clip's timing).
