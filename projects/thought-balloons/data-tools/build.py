#!/usr/bin/env python3
"""Thought Balloons: pack the reduced days into the files the globe loads.

Reads  CACHE/day/<date>.json (from pull.py), CACHE/hourly.json (hourly.py),
       CACHE/labels.json (labels.py, optional) and the country points from the
       world-countries package (ODbL; one representative lat/lng per country).
Writes OUT/meta.json, OUT/<view>.json for the four ways of counting, and
       OUT/loop.json for the daily loop.

Placement (a cartoon, not a model): each balloon sits over the view-weighted
average of the places reading it. Countries are points on the unit sphere;
the average of those vectors, weighted by views, gives a direction (where the
balloon floats) and a length between 0 and 1. A length near 1 means everyone
reading it is in one place; a short one means it is read all over the world.
"spread" = 1 - length, and the globe floats spread-out balloons higher.

Usage: python3 -I build.py --cache DIR --countries world-countries.json --out viz/data
"""
import argparse, collections, datetime, glob, json, math, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from adult import topic_is_adult, word_is_adult  # noqa: E402

VIEWS = ["topics", "topics_by_lang", "words", "words_by_lang"]
PER_BALLOON_COUNTRIES = 3   # kept for the popover

LANG_NAMES = {
    "en": "English", "ja": "Japanese", "de": "German", "fr": "French", "es": "Spanish", "it": "Italian",
    "zh": "Chinese", "ru": "Russian", "pt": "Portuguese", "pl": "Polish", "nl": "Dutch", "ar": "Arabic",
    "fa": "Persian", "id": "Indonesian", "ko": "Korean", "tr": "Turkish", "vi": "Vietnamese", "uk": "Ukrainian",
    "he": "Hebrew", "sv": "Swedish", "th": "Thai", "cs": "Czech", "hu": "Hungarian", "fi": "Finnish",
    "no": "Norwegian", "da": "Danish", "ro": "Romanian", "el": "Greek", "bn": "Bengali", "hi": "Hindi",
    "ca": "Catalan", "sr": "Serbian", "bg": "Bulgarian", "hr": "Croatian", "sk": "Slovak", "ms": "Malay",
    "simple": "Simple English", "ta": "Tamil", "ur": "Urdu", "lt": "Lithuanian", "sl": "Slovenian",
    "et": "Estonian", "lv": "Latvian", "az": "Azerbaijani", "kk": "Kazakh", "ka": "Georgian", "hy": "Armenian",
    "eu": "Basque", "gl": "Galician", "ml": "Malayalam", "te": "Telugu", "mr": "Marathi", "tl": "Tagalog",
    "arz": "Egyptian Arabic", "zh-yue": "Cantonese", "sh": "Serbo-Croatian", "bs": "Bosnian", "mk": "Macedonian",
    "is": "Icelandic", "af": "Afrikaans", "sw": "Swahili", "uz": "Uzbek", "be": "Belarusian", "mn": "Mongolian",
}


def unit(lat, lon):
    la, lo = math.radians(lat), math.radians(lon)
    return (math.cos(la) * math.cos(lo), math.sin(la), -math.cos(la) * math.sin(lo))


def place(countries, pts):
    """countries: [[cc, views], ...] -> (lat, lon, spread) or None."""
    x = y = z = w = 0.0
    for cc, v in countries:
        p = pts.get(cc)
        if not p:
            continue
        u = p[2]
        x += u[0] * v; y += u[1] * v; z += u[2] * v; w += v
    if w <= 0:
        return None
    x, y, z = x / w, y / w, z / w
    n = math.sqrt(x * x + y * y + z * z)
    if n < 1e-6:
        return (0.0, 0.0, 1.0)
    lat = math.degrees(math.asin(max(-1, min(1, y / n))))
    lon = math.degrees(math.atan2(-z / n, x / n))
    return (lat, lon, 1 - n)


def nice(title):
    return title.replace("_", " ")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", required=True)
    ap.add_argument("--countries", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--window", type=int, default=365, help="days to keep, ending on the newest")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)

    wc = json.load(open(a.countries))
    pts = {}
    for c in wc:
        if c.get("latlng") and len(c["latlng"]) == 2:
            lat, lon = c["latlng"]
            pts[c["cca2"]] = (lat, lon, unit(lat, lon), c["name"]["common"])
    files = sorted(glob.glob(os.path.join(a.cache, "day", "*.json")))
    days = [json.load(open(f)) for f in files]
    empty = [d["date"] for d in days if not d["kept"]]
    if empty:
        print("skipped, empty upstream:", empty, file=sys.stderr)   # e.g. 2026-11-08.tsv is 0 bytes
    days = [d for d in days if d["kept"]]
    # A day with under half the rows of its neighbours is a partial upstream file
    # (2026-12-20 had 98k rows against ~230k either side); its balloons would
    # shrink for no real reason, so skip it like an empty day.
    partial = []
    for i, d in enumerate(days):
        near = sorted(x["rows"] for x in days[max(0, i - 7):i] + days[i + 1:i + 8])
        if near and d["rows"] < 0.5 * near[len(near) // 2]:
            partial.append(d["date"])
    if partial:
        print("skipped, partial upstream:", partial, file=sys.stderr)
    days = [d for d in days if d["date"] not in partial]
    # Keep a rolling year: the 365 calendar days ending on the newest day.
    last = datetime.date.fromisoformat(days[-1]["date"])
    first = last - datetime.timedelta(days=a.window - 1)
    days = [d for d in days if datetime.date.fromisoformat(d["date"]) >= first]
    dates = [d["date"] for d in days]
    print(f"{len(days)} days, {dates[0]} to {dates[-1]}", file=sys.stderr)

    labels = {}
    lp = os.path.join(a.cache, "labels.json")
    if os.path.exists(lp):
        labels = json.load(open(lp))

    # Countries and languages seen, in a fixed order.
    cc_seen = collections.Counter(); lang_seen = collections.Counter(); unplaced = collections.Counter()
    for d in days:
        for cc, (name, v) in d["countries"].items():
            cc_seen[cc] += v
            if cc not in pts:
                unplaced[cc] += v
        for l, v in d["langs"].items():
            lang_seen[l] += v
    if unplaced:
        print("no point for:", dict(unplaced), file=sys.stderr)
    ccs = [cc for cc, _ in cc_seen.most_common() if cc in pts]
    cci = {cc: i for i, cc in enumerate(ccs)}
    langs = [l for l, _ in lang_seen.most_common()]
    li = {l: i for i, l in enumerate(langs)}

    # Topics: one table for both topic views. Label: Wikidata's English label if we
    # have it, else the English Wikipedia title, else the title in the language
    # that read it most.
    tviews = collections.defaultdict(collections.Counter)   # qid -> lang -> views (for the label pick)
    ttitle = collections.defaultdict(dict)
    for d in days:
        for k, tot, cs, nc in d["topics_by_lang"]:
            q, l = k.split("|")
            tviews[q][l] += tot
        for q, tl in d["titles"].items():
            ttitle[q].update(tl)
    topic_ids = sorted(ttitle)
    ti = {q: i for i, q in enumerate(topic_ids)}
    topics = []
    for q in topic_ids:
        lab = labels.get(q, {})
        tl = ttitle[q]
        best = tviews[q].most_common(1)[0][0] if tviews[q] else next(iter(tl))
        name = lab.get("label") or (nice(tl["en"]) if "en" in tl else nice(tl.get(best) or next(iter(tl.values()))))
        native = nice(tl[best]) if best in tl and best != "en" else ""
        if native == name:
            native = ""
        topics.append([q, name, native, li.get(best, -1), lab.get("desc", ""), lab.get("kind", ""),
                       1 if topic_is_adult(q, tl, lab.get("desc", "")) else 0])

    meta = {
        "source": "Wikimedia Foundation, differentially private daily pageviews by country, project and page "
                  "(analytics.wikimedia.org/published/datasets/country_project_page/, CC0)",
        "dates": dates,
        "countries": [[cc, pts[cc][3], round(pts[cc][0], 2), round(pts[cc][1], 2)] for cc in ccs],
        "langs": [[l, LANG_NAMES.get(l, l)] for l in langs],
        "day_totals": [sum(v for _, v in d["countries"].values()) for d in days],
        "day_rows": [d["kept"] for d in days],
        "day_countries": [len(d["countries"]) for d in days],
        "record": "key, lang, views, lat*10, lon*10, spread*1000, countries reading it, then 3 x (country, views); -1 = none",
    }

    for view in VIEWS:
        words = view.startswith("words")
        keys, kidx = [], {}
        out_days = []
        for d in days:
            flat = []
            for k, tot, cs, nc in d[view]:
                if view.endswith("_by_lang"):
                    base, l = k.rsplit("|", 1)
                else:
                    base, l = k, None
                if words:
                    if base not in kidx:
                        kidx[base] = len(keys); keys.append(base)
                    key = kidx[base]
                else:
                    if base not in ti:
                        continue
                    key = ti[base]
                pl = place(cs, pts)
                if pl is None:
                    continue
                lat, lon, spread = pl
                top = [(c, v) for c, v in cs if c in cci][:PER_BALLOON_COUNTRIES]
                rec = [key, li.get(l, -1) if l else -1, int(tot), round(lat * 10), round(lon * 10), round(spread * 1000), nc]
                for j in range(PER_BALLOON_COUNTRIES):
                    if j < len(top):
                        rec += [cci[top[j][0]], int(top[j][1])]
                    else:
                        rec += [-1, 0]
                flat += rec
            out_days.append(flat)
        body = {"view": view, "stride": 7 + 2 * PER_BALLOON_COUNTRIES, "days": out_days}
        if words:
            body["words"] = keys
            body["adult"] = [i for i, w in enumerate(keys) if word_is_adult(w)]
        with open(os.path.join(a.out, f"{view}.json"), "w", encoding="utf-8") as f:
            json.dump(body, f, ensure_ascii=False, separators=(",", ":"))
        print(view, os.path.getsize(os.path.join(a.out, f"{view}.json")) // 1024, "KB", file=sys.stderr)

    with open(os.path.join(a.out, "topics-table.json"), "w", encoding="utf-8") as f:
        json.dump({"fields": "qid, name, native title, top language, description, kind, adult (1 = hidden unless shown)", "topics": topics},
                  f, ensure_ascii=False, separators=(",", ":"))

    # Daily loop: each language edition's hourly views, placed at the average of
    # where its readers were over the last 7 days (from topics_by_lang).
    hp = os.path.join(a.cache, "hourly.json")
    if os.path.exists(hp):
        h = json.load(open(hp))
        where = collections.defaultdict(collections.Counter)
        for d in days[-7:]:
            for k, tot, cs, nc in d["topics_by_lang"]:
                l = k.rsplit("|", 1)[1]
                for c, v in cs:
                    if c in pts:
                        where[l][c] += v
        loop = {"start": h["start"], "end": h["end"], "langs": []}
        for l, series in h["langs"].items():
            pl = place(list(where[l].items()), pts)
            if not pl or not series:
                continue
            top = [cc for cc, _ in where[l].most_common(3)]
            loop["langs"].append([l, LANG_NAMES.get(l, l), round(pl[0], 2), round(pl[1], 2), round(pl[2], 3),
                                  top, [s[0] for s in series], [s[1] for s in series]])
        with open(os.path.join(a.out, "loop.json"), "w", encoding="utf-8") as f:
            json.dump(loop, f, ensure_ascii=False, separators=(",", ":"))

    with open(os.path.join(a.out, "meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    sys.exit(main())
