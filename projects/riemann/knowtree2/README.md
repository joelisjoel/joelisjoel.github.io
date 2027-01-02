# Knowledge tree 2

One level below the files: every statement the proof uses. https://joelisjoel.org/projects/riemann/knowtree2/

## What each mark shows

Every mark is data unless it says "layout only". The data is in `data/tree.json`; the landmark lemmas are in `landmarks.js`.

| Mark | Shows | Where it's drawn |
|---|---|---|
| A bar | one statement: a theorem, a definition, a type or an instance | `tree.js` |
| A bar's width | the lines of Lean it carries: its own, plus everything under it. A lit bar is drawn at least 3 pixels wide and any other at least half a pixel, so the thinnest can look wider than their share | `tree.json` |
| What a bar hangs under | the last result that every chain of uses from the theorem passes through (the dominator tree). Everything under a bar is there only to prove it | `tree.json` |
| Order from left to right | the widest first | layout only |
| A color, "What people know" | the statement's file: what the file's own note says is known. **Gold:** the result. **Orange:** the new argument. **Green:** known results in new files. **Blue:** known theory. **Grey:** no note | `tree.json` |
| A color, "Floor" | how much mathematics the file takes to read. **Claude's estimate,** per file | `tree.json` |
| A color, "Kind" | which of the four kinds the statement is | `tree.json` |
| A white ring | a landmark lemma: one whose name or note names a person, their theorem or their paper, or one of the new argument's main lemmas. The theorem has a ring too | `landmarks.js` |
| A number in a ring | that many landmark lemmas sit too close together to draw apart | `tree.js` |
| A name and a year | who the main idea is credited to, and when, with a source for each credit. The list isn't complete | `landmarks.js` |

The statements are read from the source text, so the counts are close, not exact.
