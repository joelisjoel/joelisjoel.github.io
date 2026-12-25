"""The words to drop for offensive.VANDAL_TITLES, read from the pull's cache.

For each vandal title it reads that day's title from the cache, checks it
against the SHA-256 recorded in offensive.py, and splits it the same way
pull.py splits every title. scrub.py drops those words on that day. Nothing
is written: the words, private names among them, never go in a public file.

It stops if a day file is missing or a title differs from the one recorded,
so a re-pull can never drop the wrong words, and scrub.py never runs without
them.

    python3 -I vandal.py --cache /path/to/tb-cache   # prints the counts only
"""
import argparse
import hashlib
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from offensive import VANDAL_TITLES  # noqa: E402
from pull import words_of  # noqa: E402


def vandal_words(cache):
    """{day: set of words} for every title in VANDAL_TITLES."""
    out = {}
    for day, qid, lang, sha, _why in VANDAL_TITLES:
        path = os.path.join(os.path.expanduser(cache), "day", day + ".json")
        if not os.path.exists(path):
            sys.exit(f"{path} is missing: scrub.py needs the cache to find the vandal titles' words")
        with open(path, encoding="utf-8") as f:
            title = json.load(f)["titles"][qid][lang]
        if hashlib.sha256(title.encode("utf-8")).hexdigest() != sha:
            sys.exit(f"{day} {qid} {lang}: the title isn't the one recorded; check it by hand")
        out.setdefault(day, set()).update(words_of(title))
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", required=True)
    words = vandal_words(ap.parse_args().cache)
    print(f"{sum(len(w) for w in words.values())} words on {len(words)} days; all titles match")


if __name__ == "__main__":
    main()
