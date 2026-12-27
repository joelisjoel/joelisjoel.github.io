"""Take slurs and vandalism out of the globe's data files. Run it after build.py.

A word balloon shows a word with no context, so a slur that a vandal put into
a page title would be shown to everyone. On Aug 28, 2026 a vandal moved two
English Wikipedia articles to a title made of a racial slur and a misspelling
of Hitler, and both words became two of that day's most-read words. The rules
are in offensive.py, written so the slur isn't spelled out.

- Words: every row of a matching word is dropped from every day, and the word
  itself is blanked in the list so the file no longer carries it.
- Topics: a topic whose shown name matches is dropped from every day and its
  name is blanked in the table. A topic whose name is fine stays, with its
  views (the Tim Curry article is shown as "Tim Curry", its Wikidata name).
- Vandal titles: on the day of each title in offensive.VANDAL_TITLES, every
  word of the title is dropped from both Words views (vandal.py reads the
  words from the cache; no list of them is kept). A word that no day uses any more is blanked
  in the list, so the private names in those titles leave the file.
- Adult words: the lists of word balloons hidden behind the switch are rebuilt
  from adult.py, so a word added there is hidden without a rebuild.

The adult switch can't bring any of the removed things back: they aren't
hidden, they're gone. Running it twice changes nothing.

    python3 -I scrub.py --data ../globe/data --cache /path/to/tb-cache
"""
import argparse
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from adult import word_is_adult  # noqa: E402
from offensive import name_is_offensive, word_is_offensive  # noqa: E402
from vandal import vandal_words  # noqa: E402


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def save(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, path)


def drop_rows(view, bad, days=None):
    """Drop the rows whose key is in bad, on every day or only on days (indexes)."""
    s, dropped = view["stride"], 0
    for d, flat in enumerate(view["days"]):
        if days is not None and d not in days:
            continue
        keep = []
        for i in range(0, len(flat), s):
            if flat[i] in bad:
                dropped += 1
            else:
                keep.extend(flat[i:i + s])
        view["days"][d] = keep
    return dropped


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    ap.add_argument("--cache", required=True, help="the pull's cache, for the vandal titles")
    a = ap.parse_args()
    data = a.data
    dates = load(os.path.join(data, "meta.json"))["dates"]
    vandal = {dates.index(d): w for d, w in vandal_words(a.cache).items() if d in dates}

    table_path = os.path.join(data, "topics-table.json")
    table = load(table_path)
    bad_topics = {i for i, t in enumerate(table["topics"])
                  if name_is_offensive(t[1]) or name_is_offensive(t[2])}
    for i in bad_topics:
        t = table["topics"][i]
        t[1] = t[2] = t[4] = ""
    save(table_path, table)
    print(f"topics-table: {len(bad_topics)} names blanked")

    for name in ("topics", "topics_by_lang"):
        path = os.path.join(data, name + ".json")
        view = load(path)
        n = drop_rows(view, bad_topics)
        save(path, view)
        print(f"{name}: {n} balloons dropped")

    for name in ("words", "words_by_lang"):
        path = os.path.join(data, name + ".json")
        view = load(path)
        bad = {i for i, w in enumerate(view["words"]) if word_is_offensive(w)}
        n = drop_rows(view, bad)
        for i in bad:
            view["words"][i] = ""
        nv = 0
        for d, words in vandal.items():
            ids = {i for i, w in enumerate(view["words"]) if w and w in words}
            nv += drop_rows(view, ids, {d})
        # A word no day uses any more (a vandal title's own words) is blanked too,
        # so the file doesn't carry the private names in those titles.
        used = {flat[i] for flat in view["days"] for i in range(0, len(flat), view["stride"])}
        for i, w in enumerate(view["words"]):
            if w and i not in used:
                view["words"][i] = ""
        view["adult"] = [i for i, w in enumerate(view["words"]) if w and word_is_adult(w)]
        save(path, view)
        print(f"{name}: {len(bad)} words blanked, {n} balloons dropped; "
              f"{nv} vandal-title balloons dropped; {len(view['adult'])} words behind the adult switch")


if __name__ == "__main__":
    main()
