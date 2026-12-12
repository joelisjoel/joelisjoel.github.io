# style/

House style for everything published as joelisjoel: the site, the
visualizations, the videos and their sound. Each kind of output has its own
folder, and each folder holds dated versions.

| Folder | Covers | Current |
|---|---|---|
| `web/` | Site pages: palette, type, layout, navigation | `20261128a` |
| `viz/` | Interactive 2D/3D visualizations: controls, gestures, HUD, phone vs desktop | `20261129a` (explains itself to newcomers) |
| `video/` | Video formats, look, pacing, title and end cards, production method | `20261128a` |
| `audio/` | Music and sound beds | `20261129a` (Lantern) |
| `voice/` | Narrator voice and delivery | `20261202a` (Medi 2026-12-02a) |

`index.json` holds the current version of each, for scripts.

**Current style: `20261128a`** for web and video; **`20261129a`** for audio (the
score Lantern) and viz (explains itself to newcomers); **`20261202a`** for voice
(the narrator Medi 2026-12-02a).

## Versions

- A version is a folder named `yyyymmdd` plus a letter: `20261128a`,
  `20261128b`, `20261205a`. The letter counts versions made the same day.
  A kind can move ahead on its own: voice is on `20261202a`, audio and viz
  on `20261129a`, while web and video are still on `20261128a`.
- **Never edit a published version in place.** To change a style, copy the
  current folder to a new version, edit the copy, write what changed at the
  top of its `README.md`, then update the table above and `index.json`.
- **Pin by path.** Code and prompts reference a version explicitly, e.g.
  `/style/viz/20261128a/viz-kit.css`, never "latest", so a later style never
  restyles finished work by surprise.
- A version stays published as long as anything pins it. Old versions are
  history, not clutter.

## Consistency: eventually, not all at once

- **New work starts on the current version** and records it in its project
  notes (`CLAUDE.md` or README): `Style: 20261128a`.
- **Existing work is eventually consistent.** A project moves to the current
  version when it is next changed substantially, not as a cleanup sweep.
- **If something works, keep it.** A project's own working pattern (its
  palette, its controls, its voice chain) stays until there is a reason to
  change it. Record it as a known difference in the project's notes, so it
  reads as a choice, not drift.
- **Better ideas flow upstream.** When a project invents something worth
  reusing, put it in a new style version rather than letting projects copy
  each other. Riemann Proof Viz is where `viz/20261128a` came from.
- **Finished pieces aren't retrofitted.** Published videos and clips keep the
  style they shipped with; a re-cut is a new piece.
- **A few rules apply everywhere now**, whatever version a project is on:
  nothing loads from third parties without a reason written down, no
  personal details (last name, email, phone, address), every on-screen fact
  has a source, and synthetic voices are disclosed.

## Where each project stands

| Project | Style | Notes |
|---|---|---|
| Site pages (`_layouts/`, `assets/`) | `web/20261128a` | Is the source of `web/20261128a` |
| Riemann Proof Viz (`projects/riemann/`; was `riemann/`) | `viz/20261129a` | Is the source of `viz/20261128a` and `20261129a` (newcomer popovers, glossary, guided walk); keeps its own copy of the controls for now. Three versions since Dec 12: `jellyfish/`, `knowtree1/`, `knowtree2/` |
| P vs NP (`pnp/`) | `viz/20261128a`; clips `video/`, `audio/` `20261128a`, `voice/20261202a` (Medi 2026-12-02a) | Moved Nov 29 with zoom and lemma stories; clips narrated by Medi from Nov 29 (`voice/20261128b` to Dec 2, `20261202a` from Dec 3); known differences in `pnp/CLAUDE.md` |
| Data Arts (`data_arts/`) | own (`data_arts/style.css`) | Generated section; align with `web/` when its build is next changed |
| Older toys (`cube/`, `metacube/`, `snake*/`, `worldview/`, `globe2/`) | none | Leave as is |
| Videos (each project's `videos/`; the shared `videos/` folder was retired Dec 12) | as shipped | Not retrofitted; new videos use `video/`, `audio/`, `voice/` |
| Riemann tour (repo `dendroslabs.github.io`, `video/riemann-tour`) | `voice/20261128b`, `audio/20261129a` | First piece narrated by Medi and scored with Lantern; its `tools/voice.mjs` is the worked example |
| Skywyrm (repo `joelisjoel/skywyrm`) | own game look and voice | Game UI and the Mandarin announcer voice stay its own; promo videos and anything on joelisjoel.org use the current style |

## What goes in a version

Mix whatever fits the kind of output:

- `README.md`: the conventions, written for a person.
- `prompt.md`: the same conventions written as instructions to paste into a
  generation prompt (for Claude, a video tool, a TTS or music model).
- Code: `*.css` tokens and components, `*.ts` reference implementations.

These files are public (the repo is public and GitHub Pages serves them).
Keep personal details, private paths and account names out of them.
