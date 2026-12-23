#!/usr/bin/env python3
"""Thought Balloons: English names and one-line descriptions from Wikidata, for
the topics the globe shows, so a balloon for 河合郁人 can also say who that is.

Source: Wikidata API, wbgetentities (labels and descriptions in English), CC0.
Wikidata rate-limits this machine, so it goes slowly, honors Retry-After, keeps
what it has in CACHE/labels.json, and picks up where it left off.

Order: topics with no English Wikipedia title first, then by peak daily views.
Usage: python3 -I labels.py --cache DIR [--minutes 30]
"""
import argparse, collections, glob, json, os, sys, time
import urllib.request, urllib.error, urllib.parse

UA = "PublicDataCartoon/0.1 (data-visualization research) python-urllib"
API = "https://www.wikidata.org/w/api.php"

# A rough kind from the English description, for color and for the popover.
KINDS = [
    ("film or TV", ["film", "television", "tv series", "miniseries", "sitcom", "anime", "episode", "season of", "drama series", "web series"]),
    ("sport", ["football", "soccer", "cricket", "basketball", "baseball", "tennis", "olympic", "championship", "tournament", "league", "cup", "match", "grand prix", "wrestl", "boxing", "athlete", "racing"]),
    ("music", ["song", "album", "single by", "band", "singer", "rapper", "musician", "composer", "k-pop"]),
    ("person", ["actor", "actress", "politician", "businessman", "businesswoman", "writer", "player", "journalist", "presenter", "youtuber", "director", "born ", "human", "comedian", "model", "lawyer", "scientist", "king", "queen", "prince", "president", "minister", "athlete"]),
    ("event", ["election", "war", "attack", "shooting", "earthquake", "disaster", "protest", "crash", "death of", "killing", "murder", "storm", "hurricane", "typhoon", "festival", "summit", "trial"]),
    ("place", ["country", "city", "town", "village", "capital", "state of", "province", "island", "river", "mountain", "region", "district"]),
    ("game", ["video game", "game developed", "board game"]),
]


def kind_of(desc):
    d = (desc or "").lower()
    for k, words in KINDS:
        if any(w in d for w in words):
            return k
    return ""


def get(params):
    url = API + "?" + urllib.parse.urlencode(params)
    for attempt in range(10):
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            wait = int(e.headers.get("retry-after") or 15) if e.code == 429 else 5
            time.sleep(min(120, wait + 2))
        except Exception:  # noqa: BLE001
            time.sleep(5)
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", required=True)
    ap.add_argument("--minutes", type=float, default=30)
    ap.add_argument("--by-views", action="store_true",
                    help="fetch the most-read topics first, English titles or not")
    a = ap.parse_args()
    out_path = os.path.join(a.cache, "labels.json")
    labels = json.load(open(out_path)) if os.path.exists(out_path) else {}

    peak = collections.Counter(); has_en = set()
    for f in glob.glob(os.path.join(a.cache, "day", "*.json")):
        d = json.load(open(f))
        for k, tot, cs, nc in d["topics"]:
            peak[k] = max(peak[k], tot)
        for k, tot, cs, nc in d["topics_by_lang"]:
            q = k.split("|")[0]
            peak[q] = max(peak[q], tot)
        for q, tl in d["titles"].items():
            if "en" in tl:
                has_en.add(q)
    todo = [q for q in peak if q not in labels]
    todo.sort(key=(lambda q: -peak[q]) if a.by_views else (lambda q: (q in has_en, -peak[q])))
    print(f"{len(labels)} cached, {len(todo)} to fetch", flush=True)
    t_end = time.time() + a.minutes * 60
    for i in range(0, len(todo), 50):
        if time.time() > t_end:
            break
        ids = todo[i:i + 50]
        d = get({"action": "wbgetentities", "ids": "|".join(ids), "props": "labels|descriptions",
                 "languages": "en", "format": "json"})
        if not d or "entities" not in d:
            continue
        for q, e in d["entities"].items():
            lab = e.get("labels", {}).get("en", {}).get("value", "")
            desc = e.get("descriptions", {}).get("en", {}).get("value", "")
            labels[q] = {"label": lab, "desc": desc, "kind": kind_of(desc)}
        if (i // 50) % 10 == 0:
            with open(out_path, "w") as f:
                json.dump(labels, f, ensure_ascii=False)
            print(f"{len(labels)} labels", flush=True)
        time.sleep(1.5)
    with open(out_path, "w") as f:
        json.dump(labels, f, ensure_ascii=False)
    print(f"done: {len(labels)} labels", flush=True)


if __name__ == "__main__":
    sys.exit(main())
