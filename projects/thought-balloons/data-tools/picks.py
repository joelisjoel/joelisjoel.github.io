"""Thought Balloons: the five most interesting balloons of each day.

Joel, Dec 25: "Filter and show the top 5 most interesting items each time".
Interesting means news: a balloon far above its own recent level. The
always-on pages (search engines, ChatGPT, YouTube, "Deaths in 2026") are big
every day and never burst, so they never make the five.

For each balloon on day d (one record of a view: a topic or word, and in the
by-language views a topic or word in one language):

  usual   the median of its views over the 28 days before d, a day it wasn't a
          balloon counting as that day's middle balloon (the median of the
          view's balloons that day, about 31,000 views for topics: a page that
          drops out is somewhere below the pack). In the first 14 days of the
          data there aren't 28 days before, so the 28 days from d+4 are used.
  ratio   views / usual. "New" when it wasn't a balloon on any of those days.
  score   views x log2(ratio), for ratio >= 2: size counts, and so does the
          jump. A day with fewer than five such jumps is filled from balloons
          at 1.5 times their usual or more, ranked after all the 2x ones. A page doubling to 2M scores 2M; one going 20 times to 200,000
          scores 860,000; one going 3 times to 60,000 scores 95,000.

The five highest scores are the day's picks, at most one per topic (or word) in
the by-language views. In the words views, a word with about the same views
(within 20%) read about the same place (within 500 km) as a word already
picked is one story ("hayden" and "panettiere") and is skipped. Left out: unusual traffic (unusual.py), adult topics
and words (adult.py), the topics in UNCLEAR (unusual.py) and, in the words
views, Wikipedia's own page names (WORD_SKIP below).
"""
import math
import statistics

WINDOW = 28
MIN_RATIO = 2.0
FILL_RATIO = 1.5   # a day with fewer than five 2x jumps is filled from 1.5x ones, ranked after them
N = 5

# Wikipedia's own pages, which come up as words of the titles of its special pages.
WORD_SKIP = {"wikipedia", "main", "page", "special", "search", "file", "category", "template", "portal"}


def day_cuts(days, stride):
    """The middle balloon's views each day."""
    out = []
    for flat in days:
        vs = [flat[i + 2] for i in range(0, len(flat), stride)]
        out.append(statistics.median(vs) if vs else 0)
    return out


def near(a, b):
    """Two words of one title: about the same views, read in about the same place."""
    (va, la, oa), (vb, lb, ob) = a, b
    if abs(va - vb) > 0.2 * max(va, vb):
        return False
    u = [math.radians(x / 10) for x in (la, oa, lb, ob)]
    c = math.sin(u[0]) * math.sin(u[2]) + math.cos(u[0]) * math.cos(u[2]) * math.cos(u[1] - u[3])
    return 6371 * math.acos(max(-1, min(1, c))) < 500


def pick(days, stride, skip, by_lang=False, n=N, words=False):
    """days: the view's per-day flat records; skip(day, record_index, key) -> True to leave out.
    Returns per day a list of [record_index, ratio*10 rounded, or 0 for new, score]."""
    D = len(days)
    cuts = day_cuts(days, stride)
    series = {}   # (key, lang) -> {day: views}
    for d, flat in enumerate(days):
        for i in range(0, len(flat), stride):
            series.setdefault((flat[i], flat[i + 1]), {})[d] = flat[i + 2]
    out = []
    for d, flat in enumerate(days):
        if d >= 14:
            window = range(max(0, d - WINDOW), d)
        else:
            window = range(d + 4, min(D, d + 4 + WINDOW))
        cands = []
        for r, i in enumerate(range(0, len(flat), stride)):
            key, lang, v = flat[i], flat[i + 1], flat[i + 2]
            if skip(d, r, key):
                continue
            s = series[(key, lang)]
            hist = [s.get(e, cuts[e]) for e in window]
            seen = any(e in s for e in window)
            usual = statistics.median(hist) if hist else cuts[d]
            ratio = v / max(1, usual)
            if ratio < FILL_RATIO:
                continue
            score = v * math.log2(ratio)
            cands.append((ratio >= MIN_RATIO, score, r, key, 0 if not seen else round(ratio * 10), (v, flat[i + 3], flat[i + 4])))
        cands.sort(reverse=True)
        chosen, keys = [], set()
        took = []
        for _tier, score, r, key, ratio10, where in cands:
            if by_lang and key in keys:
                continue
            # In the words views, "hayden" and "panettiere" are one story: keep the first.
            if words and any(near(where, w) for w in took):
                continue
            keys.add(key)
            took.append(where)
            chosen.append([r, ratio10, round(score)])
            if len(chosen) == n:
                break
        out.append(chosen)
    return out
