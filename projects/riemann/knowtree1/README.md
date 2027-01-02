# Knowledge tree 1

The 803 files of the readable edition of the proof, as a 3D tree and as a stack: https://joelisjoel.org/projects/riemann/knowtree1/

## What each mark shows

Every mark is data unless it says "layout only". The data is in `/riemann/data/`.

| Mark | Shows | Where it's drawn |
|---|---|---|
| A ball | one Lean file | `stack.js` |
| A ball's area | the file's lines of Lean, in exact proportion: radius = k × √lines, nothing added. On screen a ball is never smaller than 1.2 pixels in radius nor bigger than 46, so the shortest files are drawn larger than their share, and a ball right next to you stops growing. In the opening view on a phone that changes 40 of the 803 balls, and on a wide screen 6 | `stack.js`, `BALL` |
| Height, in the tree | steps below the theorem: the longest chain of imports down to the file. It isn't how hard the file is | `stack.js` |
| Floor, in the stack | how much mathematics it takes to read the file, from school to frontier research. **Claude's estimate,** one file at a time; each file's popup gives the reason | `stack-readable.json` |
| Height inside a floor | a file sits above the files of that floor it imports | `stack.js` |
| Place sideways | room for each branch | layout only |
| A thread | one import: from a file to the file above it on its longest chain | `stack.js` |
| A pale gold thread, with "Every import" | the other 931 of the 1,733 imports | `stack.js` |
| A color | What the file's own note says is known. **Gold:** the result and its reduction. **Orange:** the new argument. **Green:** a new file whose note says the result is known. **Blue:** known theory. **Grey:** no note to go by | `waterline-readable.json` |
| A pale dot near the ground | one Mathlib topic, at the grade where people usually first meet it. It's found by a text match in the code, not by Lean | `stack-readable.json` |
| A pale dot's size | the number of files that use the topic: its area is in exact proportion, radius = k × √files, nothing added. A dot is never smaller than 1.5 pixels in radius, so the 4 least-used of the 35 topics are drawn larger than their share | `stack.js`, `TOPIC` |
| A file's name | its name in the proof. Only a few show at a time: the file you tapped and those near you | `stack.js` |
| Farther balls are dimmer | nothing: so depth reads | layout only |
