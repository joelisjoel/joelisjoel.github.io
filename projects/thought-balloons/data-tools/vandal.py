"""Turn offensive.VANDAL_TITLES into vandal_words.json: by day, the words of
each vandal title (split the same way pull.py splits every title), stored as
the first 16 hex digits of their SHA-256 so the private names and the message
aren't repeated in a public file. scrub.py drops those words on that day.

It checks each title against its recorded hash and stops if one differs, so
a re-pull can never drop the wrong words.

    python3 -I vandal.py --cache ~/tb-cache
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


def word_hash(word):
    return hashlib.sha256(word.encode("utf-8")).hexdigest()[:16]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", required=True)
    ap.add_argument("--out", default=os.path.join(HERE, "vandal_words.json"))
    a = ap.parse_args()
    out = {}
    for day, qid, lang, sha, _why in VANDAL_TITLES:
        with open(os.path.join(os.path.expanduser(a.cache), "day", day + ".json"), encoding="utf-8") as f:
            title = json.load(f)["titles"][qid][lang]
        if hashlib.sha256(title.encode("utf-8")).hexdigest() != sha:
            sys.exit(f"{day} {qid} {lang}: the title isn't the one recorded; check it by hand")
        out.setdefault(day, set()).update(word_hash(w) for w in words_of(title))
    with open(a.out, "w", encoding="utf-8") as f:
        json.dump({d: sorted(h) for d, h in sorted(out.items())}, f, indent=1)
        f.write("\n")
    print(f"{a.out}: {sum(len(h) for h in out.values())} words on {len(out)} days")


if __name__ == "__main__":
    main()
