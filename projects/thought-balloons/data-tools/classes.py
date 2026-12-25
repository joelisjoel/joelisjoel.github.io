#!/usr/bin/env python3
"""Thought Balloons V3: Wikidata's own classes for the topics the rules can't sort.

For the most-read topics that kinds.py leaves grey, fetch what Wikidata says
they are: instance of (P31), occupation (P106), genre (P136), sport (P641) and
position held (P39). Then fetch the English labels of those classes. kinds.py
runs its same rules over the class labels ("association football club",
"ice dancer", "television series") when the description doesn't sort a topic.

Source: Wikidata API, wbgetentities (CC0). Wikidata rate-limits this machine,
so it goes slowly, honors Retry-After and picks up where it left off. The
result is kept in data-tools/classes.json (committed: it is CC0 and small,
so a rebuild doesn't need to fetch again).

Usage: python3 -I classes.py --data ../globe/data [--top 4000] [--minutes 60] [--label-minutes 10]
"""
import argparse, collections, json, os, sys, time
import urllib.request, urllib.error, urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "classes.json")
UA = "PublicDataCartoon/0.1 (data-visualization research) python-urllib"
API = "https://www.wikidata.org/w/api.php"
PROPS = ["P31", "P106", "P136", "P641", "P39"]


def get(params):
    url = API + "?" + urllib.parse.urlencode(params)
    for attempt in range(12):
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            wait = int(e.headers.get("retry-after") or 30) if e.code == 429 else 15
            print(f"  http {e.code}, waiting {wait}s", flush=True)
            time.sleep(min(400, wait + 3))
        except Exception as e:  # noqa: BLE001
            print(f"  {type(e).__name__}, waiting 15s", flush=True)
            time.sleep(15)
    return None


def load():
    if os.path.exists(OUT):
        return json.load(open(OUT, encoding="utf-8"))
    return {"topics": {}, "labels": {}}


def save(c):
    tmp = OUT + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(c, f, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    os.replace(tmp, OUT)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True, help="the built globe/data")
    ap.add_argument("--top", type=int, default=4000)
    ap.add_argument("--minutes", type=float, default=60)
    ap.add_argument("--label-minutes", type=float, default=10)
    a = ap.parse_args()
    J = lambda n: json.load(open(os.path.join(a.data, n), encoding="utf-8"))
    meta, table, topics = J("meta.json"), J("topics-table.json")["topics"], J("topics.json")
    other = [k[0] for k in meta["kinds"]].index("other")
    tot = collections.Counter()
    s = topics["stride"]
    for flat in topics["days"]:
        for i in range(0, len(flat), s):
            tot[flat[i]] += flat[i + 2]
    grey = [table[i][0] for i, _ in tot.most_common() if table[i][5] == other][:a.top]
    c = load()
    todo = [q for q in grey if q not in c["topics"]]
    print(f"{len(c['topics'])} cached; {len(todo)} of the top {len(grey)} grey topics to fetch", flush=True)
    t_end = time.time() + a.minutes * 60
    for i in range(0, len(todo), 25):
        if time.time() > t_end:
            break
        ids = todo[i:i + 25]
        d = get({"action": "wbgetentities", "ids": "|".join(ids), "props": "claims", "format": "json"})
        if not d or "entities" not in d:
            continue
        for q, e in d["entities"].items():
            cl = e.get("claims", {})
            c["topics"][q] = {p: [x["mainsnak"].get("datavalue", {}).get("value", {}).get("id")
                                  for x in cl.get(p, [])[:6]
                                  if isinstance(x["mainsnak"].get("datavalue", {}).get("value"), dict)]
                              for p in PROPS if cl.get(p)}
        save(c)
        print(f"{len(c['topics'])} topics", flush=True)
        time.sleep(3)
    # the classes most topics share first: one label like "association football player" sorts many
    uses = collections.Counter(v for t in c["topics"].values() for vs in t.values() for v in vs if v)
    need = sorted(set(uses) - set(c["labels"]), key=lambda q: (-uses[q], q))
    print(f"{len(need)} class labels to fetch", flush=True)
    for i in range(0, len(need), 50):
        if time.time() > t_end + a.label_minutes * 60:
            break
        d = get({"action": "wbgetentities", "ids": "|".join(need[i:i + 50]), "props": "labels",
                 "languages": "en", "format": "json"})
        if not d or "entities" not in d:
            continue
        for q, e in d["entities"].items():
            c["labels"][q] = e.get("labels", {}).get("en", {}).get("value", "")
        save(c)
        print(f"{len(c['labels'])} labels", flush=True)
        time.sleep(2)
    save(c)
    print(f"done: {len(c['topics'])} topics, {len(c['labels'])} class labels", flush=True)


if __name__ == "__main__":
    sys.exit(main())
