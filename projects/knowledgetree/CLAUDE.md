# The Tree of Knowledge (projects/knowledgetree/)

Not published (listed in `exclude:` in `_config.yml`, with `README.md` and `data-tools/`).

- `index.html`: the project page (`layout: project`; the item is `knowledgetree` in `_data/home.yml`). `/knowledgetree/` at the root is its short link.
- `viz/`: the tree. `index.html` holds a wide layout and a phone layout; `app.js` picks one by the screen. `tree3d.js` draws the 3D tree and works out no positions of its own.
- `viz/viz-kit.css`, `viewlink.js`, `phone.js`, `phone.css`: pinned copies of the house kit (Style: viz 20261229b). Don't edit them here.
- `viz/vendor/`: three.js r170 (MIT).
- `viz/data/`: `tree.json` (loaded first) and `detail.json` (descriptions and links, loaded after).
- `README.md`: what each mark shows. Quality checks the picture against it, so change both together.
- `videos/`: finished cuts. They're made in the studio's private repository, series `knowledgetree`.

**Rebuild the data** (the corpus is 99 MB and isn't in the repo):

    curl -o /tmp/w.jsonl https://raw.githubusercontent.com/ToineSayan/wikivitals-lvl5-04-2022/main/dataset/wikivitals-lvl5-04-2022.json
    node projects/knowledgetree/data-tools/build.mjs --source /tmp/w.jsonl --out projects/knowledgetree/viz/data

Then check the numbers in the item's article, the walk and the stories in `viz/app.js` ("8,832", the named twigs) and `README.md`.
When a file in `viz/` changes, bump its `?v=` everywhere it's named.

**Addresses last forever.** Ideas are `idea-<Wikipedia page id>`, topics are their names; views are `whole`, `walk-1` to `walk-5`, `deep-time`, `physicists`, `entropy`. A wide link (`#view=…&sel=…`) and a phone link (`#…`) each open on the other.

**Colors** (`viz/colors.js`) follow `tree.domains`. Eleven can't all be told apart, so labels name the fields too. Neighbors on the trunk are at least ΔE 19 apart, and 10.9 with red-green color blindness; the closest pair anywhere is ΔE 13. Check again if the order changes.

**Words:** "linked to", never "cited" or "important". The 10,000 aren't "the most-linked articles". A twig is a link, not an influence.

v0 was at dendroslabs.com/knowledge/ (Dec 26, 2026). It used random jitter and bundles of seven; this version replaced both with real links.
