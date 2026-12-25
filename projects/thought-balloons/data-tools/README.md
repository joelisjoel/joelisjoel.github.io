# Thought Balloons data tools

These scripts build the data behind [Thought Balloons](https://joelisjoel.org/projects/thought-balloons/globe/).
Everything comes from public sources:

- the Wikimedia Foundation's [daily page views by country, project and page](https://analytics.wikimedia.org/published/datasets/country_project_page/)
  (CC0, released with differential privacy);
- Wikimedia's [pageviews API](https://wikimedia.org/api/rest_v1/), for hourly totals per language edition;
- [Wikidata](https://www.wikidata.org/), for English labels and descriptions;
- [world-countries](https://github.com/mledoze/countries) for country points, and
  [Natural Earth](https://www.naturalearthdata.com/) borders (via world-atlas).

```
CACHE=~/tb-cache   # not committed; about 50 MB of reduced days
python3 -I pull.py   --cache $CACHE --start 2025-12-23 --end 2026-12-22 --workers 3
python3 -I hourly.py --out $CACHE/hourly.json --start 2026121100 --end 2026121723
python3 -I labels.py --cache $CACHE --minutes 30 --by-views   # optional; resumable
python3 -I build.py  --cache $CACHE --countries world-countries.json --out ../globe/data
python3 -I vandal.py --cache $CACHE         # optional: checks the vandal titles, prints counts
python3 -I scrub.py  --data ../globe/data --cache $CACHE   # always, after every build
```

- `pull.py` downloads each day's file, keeps Wikipedia only (main pages left
  out), and reduces it to the top topics and words, overall and per country
  and language.
- `build.py` places each balloon at the view-weighted average of its readers'
  countries, skips days that are empty or partial upstream, keeps a rolling
  365 days, and writes the page's data files.
- `adult.py` is the list of what counts as adult content (hidden on the page
  unless the reader shows it): hand-reviewed topics, a few rules on Wikidata
  descriptions, and a short never-hide list for pages the rules catch by
  mistake (a murder case whose subject was once in porn), each with a reason.
- `scrub.py` takes slurs and vandalism out of the data files, using the rules
  in `offensive.py`. A word balloon shows a word with no context, and in August
  and September 2026 a vandal's page moves put a racial slur, Nazi messages and
  calls to harass named private people among the day's most-read words. Every
  word of those titles is dropped on its day (`vandal.py` reads the words from
  the cache each run; no list of them is kept, since even hashes of single
  words can be matched against a list of names). These aren't hidden behind the adult switch:
  they're removed. `scrub.py` also rebuilds the adult word lists from `adult.py`.
- `labels.py` and `hourly.py` are slow on purpose: both APIs rate-limit hard.
