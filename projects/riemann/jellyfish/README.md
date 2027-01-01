# Mirza's Jellyfish

The files of the Lean proof of the Riemann hypothesis, at seven stages: https://joelisjoel.org/projects/riemann/jellyfish/

## What each mark shows

Every mark is data unless it says "layout only". The data is in `/riemann/data/`.

| Mark | Shows | Where it's drawn |
|---|---|---|
| A dot | one Lean file | `viz.js` |
| A dot's size, at the first five stages | how many files import it: more importers, bigger dot. **Not in proportion:** the radius is 0.05 + 0.045 × importers^0.45, so files that nothing imports can still be seen | `viz.js` |
| A dot's size, at the readable and compact editions | the file's lines of Lean. The area is in proportion | `viz.js`, `beadLines` |
| Height | steps below the theorem: the longest chain of imports from the theorem down to the file. It isn't how hard the file is | `viz.js` |
| Place sideways | room for each branch | layout only |
| A thread | one import: from a file to the importer on its longest chain. A file's other imports aren't drawn | `viz.js` |
| A thread's width | how many files hang below it, on a log scale | `viz.js` |
| A white thread | an import where the new argument rests on known theory | `waterline-readable.json` |
| The white point at the top | the theorem | |
| A color | What the file's own note says is known. **Gold:** the result and its reduction. **Orange:** the new argument. **Green:** a new file whose note says the result is known. **Blue:** known theory. **Grey:** no note to go by | `waterline-readable.json` |
| Grey, at any stage but the readable edition | those stages have no notes on the literature | |
| Violet, with "Colours off" | depth again, the same as height | `viz.js` |

The colors report what each file's note says. They aren't a check of it.
