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

## The globe since Dec 25, 2026

`../globe/` is the new globe (each day's top 5, unusual traffic hidden, kinds,
the noosphere sky); the first version is frozen in `../globe1/`, built by
`build.py` with the commands above (its paths say `../globe/data` from before
the move). The new data is built like this:

```
CACHE=~/tb-cache   # the same cache, from pull.py
python3 -I describe.py   --cache $CACHE --minutes 150 --top 9000   # Wikidata names and descriptions into $CACHE/labels-next.json; slow, resumable
python3 -I build_next.py --cache $CACHE --countries $CACHE/world-countries.json --out ../globe/data
python3 -I classes.py    --data ../globe/data --top 4000 --minutes 75 --label-minutes 25   # optional: Wikidata classes into classes.json, then build again
python3 -I seasons.py    --cache $CACHE --countries $CACHE/world-countries.json --out ../globe/data
python3 -I scrub.py      --data ../globe/data --cache $CACHE   # a check: must change nothing
python3 -I findings.py   --data ../globe/data   # prints the numbers the page and the article quote
```

- `build_next.py` is `build.py` plus a kind for each topic (`kinds.py`, from
  Wikidata descriptions and, in `classes.json`, Wikidata classes), the
  unusual-traffic flags (`unusual.py`) and each day's five picks (`picks.py`).
  It applies `offensive.py` (slurs, and every word of the vandal titles, read
  from the cache and checked against their hashes, never written down) and
  `adult.py` as it builds, so `scrub.py` afterwards changes nothing. Running it
  is a check that the two agree.
- `unusual.py` marks a page as an unusual pattern of views, probably automated,
  when one country gives most of its views in a language that country hardly
  reads, or takes several times that country's usual day, and a few related
  rules. The first case was "HTTP cookie": on Jan 28, 2026, 511,285 of its
  708,777 views came from Belize, on French Wikipedia. Its `TOGETHER` list holds
  seven pages marked by hand on January 1, 2027: unrelated pages on Chinese
  Wikipedia that rise and stop together, each day with nearly the same mix of
  countries, under 1% of it from Taiwan (usually 87% of that edition's reads). Flagged pages are hidden behind a switch and never picked.
- `picks.py` scores each balloon by its views times how many times it doubled
  over its own usual level (the median of the four weeks before), leaving out
  pages that are big every day, adult and unusual ones.
- `victims.py` keeps topics about a crime's victims out of the five picks. Their
  balloons stay on the globe at their true size. A rule on the page's name finds
  most of them; the rest are listed by Wikidata id. After new days are added,
  read the new picks and extend the list.
- `seasons.py` writes `season.json`: the daily mix of kinds, the peaks, the
  bursts that become stars, the weekly swing of the centre of reading and the
  readers on the move.
- `borders.json` is unchanged from the first version (Natural Earth, via
  world-atlas). `scrub.py --cache` is the form after the vandal-word hash file
  was dropped (PR #20); before that, it takes `--data` only.
