# The Tree of Knowledge

10,000 ideas from Wikipedia as one tree: https://joelisjoel.org/projects/knowledgetree/

## What each mark shows

Every mark is data unless it says "layout only". The fields are in `viz/data/tree.json`.

| Mark | Shows | Field |
|---|---|---|
| A dot | one Wikipedia article | `kind` concept, `pageid` |
| A dot's size | how many of the 48,512 vital articles link to it, on a log scale | `score` |
| A color | its field, one of 11 | `domain` |
| A twig | a real link: the two articles link, one way or both (`detail.json`, `twig`). It runs from an idea to the better-linked idea in its topic that it shares a link with and is most like. An idea with none grows from its topic | `parent` |
| "Most like" | how much the pages two articles link to overlap (cosine), and more if one links straight to the other | worked out in the build |
| A topic's crown | the ideas in one of the editors' topics; its area grows with how many | `mass` |
| Angle in a crown | each twig gets a share of the circle by how many ideas it holds | `mass` |
| Distance out from a crown's middle | place in line: fewer links away from the topic first, then the more linked-to | `depth`, `score` |
| Wood | the editors' headings: field, part of a field, topic. Thickness grows with the ideas a branch carries (radius ∝ ideas^(1/2.4)) | `mass` |
| Wood darkening toward the trunk | how far it is from the ideas: trunk, field, part, topic | `kind` |
| Amber line and dot | the idea you chose, and what it hangs from, down to its topic | the address |
| An arc | a link from the idea you chose. Bright: to another field (the four most alike). Dim: the six most alike | `bridges`, `related` |
| Light moving along an arc | which way the link points: from the idea you chose | |
| "What I know": brightness and a white center | your own marks | your browser only |
| Order of the boughs | neighbors are kindred subjects, our choice: math, physical sciences, life, everyday life, technology, society, people, history, geography, philosophy, arts | layout only |
| Height, the direction and length of wood, a crown's dome shape, the turn upward at each fork | room for each branch | layout only |
| Fog | nothing: nearer things are brighter so depth reads | layout only |

On a phone the tree shows one level at a time (the house phone view): a
node's size is how many ideas it holds, and its ring is your marks.

No randomness and no fixed-size bundles. Two builds over the same data write the same bytes.

## Which 10,000

Wikipedia's editors list 48,512 vital articles (April 2022, level 5) in 11
fields and 251 topics. Each branch gets a share of the 10,000 places by its
size to the power 0.75, so small fields stay visible beside big ones
(mathematics is 2.3% of the list and 3.4% of the tree; people are 32% and
24.6%). Each topic then keeps its most linked-to articles.

## Data

[wikivitals-lvl5-04-2022](https://github.com/ToineSayan/wikivitals-lvl5-04-2022),
from [Wikipedia's vital articles](https://en.wikipedia.org/wiki/Wikipedia:Vital_articles).
Text by Wikipedia's contributors, [CC BY-SA](https://creativecommons.org/licenses/by-sa/4.0/),
shortened. To rebuild, see `CLAUDE.md`.
