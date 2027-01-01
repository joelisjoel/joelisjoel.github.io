# Thought Balloons (projects/thought-balloons/)

Not published (listed in `exclude:` in `_config.yml`). Series profile and
ground rules: `series/thought-balloons/SERIES.md` in `joelisjoel/Saga`.

- `index.html`: the project page (front matter only, `layout: project`; the
  item is `thought-balloons` in `_data/home.yml`). `intro:` is the video under
  Start here, the newest daily is Latest, the rest are Past videos.
- `viz/`: a stub to the newest globe (`globe/`), the address to share. When a
  new globe goes up, point the stub at it. `/thought-balloons/` at the root is
  a stub to the project page. Never delete either.
- When a daily goes up, its line in What's new links to its own card,
  `/projects/thought-balloons/#v-thought-balloons-YYYY-MM-DD` (the file's name
  after `#v-`). That address lasts, so older lines never change.
- `moved.js`: sends a link to a replaced video's card to the new one's card.
  Add a line there when a video is replaced under a new name.
- Comparing busy and quiet days (weekends, holidays): Wikimedia's files leave
  out rows under 90 reads, and more rows clear that line on busy days. Count
  only rows that are there on nearly every day, or the change looks too big.
- `globe/`: the full-screen globe, since Dec 25, 2026 the new one (top 5 a day,
  unusual traffic hidden, the noosphere sky), data by `data-tools/build_next.py`
  and `seasons.py`. Style viz 20261213a (pinned copies `viz-kit.css` and
  `viewlink.js`, origin in their first line); three.js r170 vendored in
  `vendor/` (MIT). `globe1/`: the first version, frozen, its data built by
  `data-tools/build.py`. Loads Tag Manager like the other full-screen views.
- `data-tools/`: the scripts that pull and reduce the data (public in the
  repo, but not served: it's in `exclude:` in `_config.yml`; see
  `data-tools/README.md`). The cache they write is not committed.
- `videos/`: the explainer (the 1280x720 site copy) and its poster. Made in
  `joelisjoel/Saga`, bundle `series/thought-balloons/episodes/thought-balloons-explainer/`
  (sources, captions, the 1920x1080 master as a Release asset). A re-cut is a
  new bundle and a new file name here; don't replace this one in place.
- Height (Jan 1, 2027): `heightFor` in `globe/app.js`,
  `0.012 + 1.05*r + 0.95*(1 - exp(-(spread/0.42)^1.6))`. One country rests near
  the ground; worldwide floats about twice as high as before. Videos draw the
  same rule, so change both together. `globe1/` keeps its first rule.
- Re-cuts: `moved.js` sends a link to an old video's card to the new one's.
- The two card pictures (`images/home/thought-balloons.jpg` and
  `images/versions/thought-balloons-globe.jpg`) are the globe on July 19, 2026,
  `at=36,-28,1.0`, 1280x720, panels hidden.
- Versions (Dec 25, 2026): the item in `_data/home.yml` lists the new globe
  and the first version, newest first. To rebuild `globe/data`, follow "The
  globe since Dec 25, 2026" in `data-tools/README.md`: `build_next.py` applies
  the slur, vandal-title, adult and unusual-traffic filters as it builds, and
  `scrub.py` afterwards must change nothing. Don't rebuild `globe1/`.

Ground rules: public data only; nothing private. Keep everything at country,
language and day level. Adult content is hidden by default with a switch
(Joel, Dec 23, 2026); the one list is `data-tools/adult.py`.

To refresh: pull the new days, rebuild into `globe/data/`, run
`data-tools/scrub.py --cache <cache>` (slurs and vandal titles never go on the
globe, Dec 23; new vandalism goes in `offensive.py`'s VANDAL_TITLES; never commit
the vandal titles' words, even hashed), and update the
numbers in the item's article in `_data/home.yml` if they changed.
