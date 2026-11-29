# style/

House style for everything published as joelisjoel: the site, the
visualizations, the videos and their sound. Each kind of output has its own
folder, and each folder holds dated versions.

| Folder | Covers | Current |
|---|---|---|
| `web/` | Site pages: palette, type, layout, navigation | `20261128a` |
| `viz/` | Interactive 2D/3D visualizations: controls, gestures, HUD, phone vs desktop | `20261128a` |
| `video/` | Video formats, look, pacing, title and end cards, production method | `20261128a` |
| `audio/` | Music and sound beds | `20261128a` |
| `voice/` | Narrator voice and delivery | `20261128a` |

`index.json` holds the current version of each, for scripts.

## Versions

- A version is a folder named `yyyymmdd` plus a letter: `20261128a`,
  `20261128b`, `20261205a`. The letter counts versions made the same day.
- **Never edit a published version in place.** To change a style, copy the
  current folder to a new version, edit the copy, then update the table above
  and `index.json`. Pages and videos that pinned an older version keep
  working and keep looking the way they did.
- New work uses the current version. Pin it by path, e.g.
  `/style/viz/20261128a/viz-kit.css`, so a later style change never restyles
  a finished piece by surprise.
- Each version's `README.md` starts with what changed from the one before.

## What goes in a version

Mix whatever fits the kind of output:

- `README.md`: the conventions, written for a person.
- `prompt.md`: the same conventions written as instructions to paste into a
  generation prompt (for Claude, a video tool, a TTS or music model).
- Code: `*.css` tokens and components, `*.ts` reference implementations.

These files are public (the repo is public and GitHub Pages serves them).
Keep personal details, private paths and account names out of them.
