"""Take slurs out of the globe's data files. Run it after build.py.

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

The adult switch can't bring any of this back: it isn't hidden, it's gone.

    python3 -I scrub.py --data ../globe/data
"""
import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from offensive import name_is_offensive, word_is_offensive  # noqa: E402


def load(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def save(path, data):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, path)


def drop_rows(view, bad):
    s, dropped = view["stride"], 0
    for d, flat in enumerate(view["days"]):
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
    data = ap.parse_args().data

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
        view["adult"] = [i for i in view.get("adult", []) if i not in bad]
        save(path, view)
        print(f"{name}: {len(bad)} words blanked, {n} balloons dropped")


if __name__ == "__main__":
    main()
