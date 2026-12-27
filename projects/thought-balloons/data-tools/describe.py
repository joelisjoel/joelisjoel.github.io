#!/usr/bin/env python3
"""Thought Balloons V2: English names and one-line descriptions from Wikidata
for the most-read topics of the year, so categories.py can sort them into kinds
(people, sport, film and TV...) for the seasonal mix.

A copy of labels.py (V1) that orders topics by their views over the whole year
and keeps its own cache file, CACHE/labels-next.json, seeded from V1's
CACHE/labels.json, so V1's build is not changed by it.

Source: Wikidata API, wbgetentities (labels and descriptions in English), CC0.
Wikidata rate-limits this machine, so it goes slowly, honors Retry-After, and
picks up where it left off.

Usage: python3 -I describe.py --cache DIR [--minutes 90] [--top 9000]
"""
import argparse, collections, glob, json, os, sys, time
import urllib.request, urllib.error, urllib.parse

UA = "PublicDataCartoon/0.1 (data-visualization research) python-urllib"
API = "https://www.wikidata.org/w/api.php"


def get(params):
    url = API + "?" + urllib.parse.urlencode(params)
    for attempt in range(12):
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            wait = int(e.headers.get("retry-after") or 30) if e.code == 429 else 10
            print(f"  http {e.code}, waiting {wait}s", flush=True)
            time.sleep(min(300, wait + 3))
        except Exception as e:  # noqa: BLE001
            print(f"  {type(e).__name__}, waiting 10s", flush=True)
            time.sleep(10)
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", required=True)
    ap.add_argument("--minutes", type=float, default=90)
    ap.add_argument("--top", type=int, default=9000, help="only the N most-read topics of the year")
    a = ap.parse_args()
    out_path = os.path.join(a.cache, "labels-next.json")
    if os.path.exists(out_path):
        labels = json.load(open(out_path))
    else:
        labels = json.load(open(os.path.join(a.cache, "labels.json")))

    total = collections.Counter()
    for f in glob.glob(os.path.join(a.cache, "day", "*.json")):
        d = json.load(open(f))
        for k, tot, cs, nc in d["topics"]:
            total[k] += tot
    order = [q for q, _ in total.most_common(a.top)]
    todo = [q for q in order if q not in labels]
    print(f"{len(labels)} cached, {len(todo)} of the top {a.top} to fetch", flush=True)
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
            labels[q] = {"label": lab, "desc": desc}
        with open(out_path, "w") as f:
            json.dump(labels, f, ensure_ascii=False)
        print(f"{len(labels)} labels", flush=True)
        time.sleep(2)
    with open(out_path, "w") as f:
        json.dump(labels, f, ensure_ascii=False)
    print(f"done: {len(labels)} labels", flush=True)


if __name__ == "__main__":
    sys.exit(main())
