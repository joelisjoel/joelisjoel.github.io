# Thought Balloons (projects/thought-balloons/)

Not published (listed in `exclude:` in `_config.yml`). Series profile and
ground rules: `series/thought-balloons/SERIES.md` in `joelisjoel/Saga`.

- `index.html`: the item page (front matter only; the item is
  `thought-balloons` in `_data/home.yml`).
- `globe/`: the full-screen globe. Style viz 20261213a (pinned copies
  `viz-kit.css` and `viewlink.js`, origin in their first line); three.js r170
  vendored in `globe/vendor/` (MIT). Data in `globe/data/`, built by
  `data-tools/build.py`. Loads Tag Manager like the other full-screen views.
- `data-tools/`: the scripts that pull and reduce the data (public in the
  repo, but not served: it's in `exclude:` in `_config.yml`; see
  `data-tools/README.md`). The cache they write is not committed.
- `videos/`: the explainer (the 1280x720 site copy) and its poster. Made in
  `joelisjoel/Saga`, bundle `series/thought-balloons/episodes/thought-balloons-explainer/`
  (sources, captions, the 1920x1080 master as a Release asset). A re-cut is a
  new bundle and a new file name here; don't replace this one in place.

Ground rules (Joel's brief): public, external data only; no employer data of
any kind; built on Joel's own time and accounts. Keep everything at country,
language and day level. Adult content is hidden by default with a switch
(Joel, Dec 23, 2026); the one list is `data-tools/adult.py`.

To refresh: pull the new days, rebuild into `globe/data/`, run
`data-tools/scrub.py` (slurs and vandal titles never go on the globe, Dec 23;
new vandalism goes in `offensive.py`'s VANDAL_TITLES, then `vandal.py`), and update the
numbers in the item's article in `_data/home.yml` if they changed.
