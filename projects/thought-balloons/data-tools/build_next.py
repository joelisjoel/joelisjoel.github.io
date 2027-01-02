#!/usr/bin/env python3
"""Thought Balloons: pack the reduced days into the files the globe (../globe/) loads.

A copy of data-tools/build.py (V1) with two changes: names and descriptions come
from CACHE/labels-next.json (describe.py) when it is there, and the topic
table's "kind" column is the V2 kind from kinds.py, as a number (0 = Film & TV
... 6 = Other; the names are in meta.json "kinds"). Everything else is V1's.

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

Usage: python3 -I build_next.py --cache DIR --countries world-countries.json --out ../globe/data
"""
import difflib, unicodedata
import argparse, collections, datetime, glob, json, math, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from adult import topic_is_adult, word_is_adult  # noqa: E402
from offensive import word_is_offensive, name_is_offensive  # noqa: E402
from pull import words_of  # noqa: E402
from offensive import VANDAL_TITLES  # noqa: E402
from kinds import kind_of, GROUPS, GROUP_NAMES  # noqa: E402
from unusual import flag as unusual_flag, merged as unusual_merged, UNCLEAR  # noqa: E402
from picks import pick, WORD_SKIP  # noqa: E402
from victims import is_victim_topic, WORD_SHARE  # noqa: E402


def vandal_words(cache):
    """{day: set of words} for every title in offensive.VANDAL_TITLES, read from
    the cache and checked against its SHA-256; nothing is written. A day outside
    the cache is skipped. (vandal.py does the same for scrub.py once PR #20 is in.)"""
    import hashlib
    out = {}
    for day, qid, lang, sha, _why in VANDAL_TITLES:
        path = os.path.join(os.path.expanduser(cache), "day", day + ".json")
        if not os.path.exists(path):
            continue
        with open(path, encoding="utf-8") as f:
            title = json.load(f)["titles"][qid][lang]
        if hashlib.sha256(title.encode("utf-8")).hexdigest() != sha:
            sys.exit(f"{day} {qid} {lang}: the title isn't the one recorded; check it by hand")
        out.setdefault(day, set()).update(words_of(title))
    return out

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


def GROUPS_OF(kind):
    return {"places": "culture"}.get(kind, kind)


def fold(s):
    s = unicodedata.normalize("NFKD", s.lower().replace("_", " "))
    return "".join(c for c in s if not unicodedata.combining(c))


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

    # V3: Wikidata's classes for topics the description rules leave grey (classes.py).
    cls = {}
    cp = os.path.join(os.path.dirname(os.path.abspath(__file__)), "classes.json")
    if os.path.exists(cp):
        cj = json.load(open(cp, encoding="utf-8"))
        cls = {q: {p: [cj["labels"].get(v, "") for v in vs] for p, vs in t.items()} for q, t in cj["topics"].items()}
    labels = {}
    lp = os.path.join(a.cache, "labels-next.json")
    if not os.path.exists(lp):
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
    # that read it most. V2: the data's English title is sometimes another page's
    # (en "Astrid_Menks" for Q47213, Warren Buffett; "Achilles" for Q190, God), so
    # when the Simple English title is there and looks nothing like it, that wins.
    def name_from_titles(tl, best):
        en, simple = tl.get("en"), tl.get("simple")
        if en and simple and difflib.SequenceMatcher(None, fold(en), fold(simple)).ratio() < 0.5:
            return nice(simple)
        return nice(en) if en else nice(tl.get(best) or next(iter(tl.values())))

    tviews = collections.defaultdict(collections.Counter)   # qid -> lang -> views (for the label pick)
    ttitle = collections.defaultdict(dict)
    for d in days:
        for k, tot, cs, nc in d["topics_by_lang"]:
            q, l = k.split("|")
            tviews[q][l] += tot
        for q, tl in d["titles"].items():
            ttitle[q].update(tl)
    # V2/V3: a topic whose shown name or native title carries a slur is left out
    # (offensive.py, the same rules as the site's scrub.py).
    def shown(q):
        tl = ttitle[q]
        best = tviews[q].most_common(1)[0][0] if tviews[q] else next(iter(tl))
        native = nice(tl[best]) if best in tl and best != "en" else ""
        return labels.get(q, {}).get("label") or name_from_titles(tl, best), native
    dropped = {q for q in ttitle if any(name_is_offensive(x) for x in shown(q))}
    topic_ids = sorted(q for q in ttitle if q not in dropped)
    print(f"left out {len(dropped)} topics whose names carry a slur", file=sys.stderr)
    # V3: every word of a vandal's page-move title is left out of both Words views
    # on its day (offensive.VANDAL_TITLES, read from the cache by vandal.py).
    vandal = vandal_words(a.cache)
    print(f"vandal titles on {len(vandal)} days, {sum(len(w) for w in vandal.values())} words", file=sys.stderr)
    # V4: pages whose views look automated (unusual.py), flagged per record so the
    # globe can hide them behind a switch; and the day's five picks (picks.py).
    u_pages, u_words, u_why, u_wwhy = unusual_flag(days, a.countries)
    u_topics, u_wmerged = unusual_merged(days, u_pages, u_words)
    print(f"unusual: {len(u_why)} pages in a language, {len(u_wwhy)} words in a language", file=sys.stderr)
    ti = {q: i for i, q in enumerate(topic_ids)}
    topics = []
    for q in topic_ids:
        lab = labels.get(q, {})
        tl = ttitle[q]
        best = tviews[q].most_common(1)[0][0] if tviews[q] else next(iter(tl))
        name = lab.get("label") or name_from_titles(tl, best)
        if name[:1].islower():   # Wikidata writes common nouns in lower case ("euthanasia"); a balloon's name starts with a capital
            name = name[0].upper() + name[1:]
        native = nice(tl[best]) if best in tl and best != "en" else ""
        if native == name:
            native = ""
        topics.append([q, name, native, li.get(best, -1), lab.get("desc", ""), GROUPS.index(GROUPS_OF(kind_of(q, lab.get("desc", ""), tl, cls.get(q)))),
                       1 if topic_is_adult(q, tl, lab.get("desc", "")) else 0])

    # Topics about a crime's victims keep their balloons but are never picked for the top 5 (victims.py).
    victims = {t[0] for t in topics if is_victim_topic(t[0], t[1], t[2], nice(ttitle[t[0]].get("en", "")))}
    print(f"{len(victims)} topics about a crime's victims, never in the top 5", file=sys.stderr)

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
        "kinds": [[k, GROUP_NAMES[k]] for k in GROUPS],
    }

    for view in VIEWS:
        words = view.startswith("words")
        keys, kidx = [], {}
        out_days = []
        out_unusual = []
        nv = 0
        for d in days:
            flat = []
            unus = []
            D = d["date"]
            flagged = {"topics": u_topics, "topics_by_lang": u_pages, "words": u_wmerged,
                       "words_by_lang": u_words}[view].get(D, set())
            vw = vandal.get(d["date"], set()) if words else set()
            for k, tot, cs, nc in d[view]:
                if view.endswith("_by_lang"):
                    base, l = k.rsplit("|", 1)
                else:
                    base, l = k, None
                if words:
                    if word_is_offensive(base):
                        continue
                    if base in vw:
                        nv += 1
                        continue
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
                if k in flagged:
                    unus.append(len(flat) // (7 + 2 * PER_BALLOON_COUNTRIES))
                rec = [key, li.get(l, -1) if l else -1, int(tot), round(lat * 10), round(lon * 10), round(spread * 1000), nc]
                for j in range(PER_BALLOON_COUNTRIES):
                    if j < len(top):
                        rec += [cci[top[j][0]], int(top[j][1])]
                    else:
                        rec += [-1, 0]
                flat += rec
            out_days.append(flat)
            out_unusual.append(unus)
        stride = 7 + 2 * PER_BALLOON_COUNTRIES
        body = {"view": view, "stride": stride, "days": out_days, "unusual": out_unusual}
        if words:
            body["words"] = keys
            body["adult"] = [i for i, w in enumerate(keys) if word_is_adult(w)]
            adultw = set(body["adult"])
            # ... and the words of the unclear topics' titles (Nahui Ollin, Roblox)
            unclear_words = {w for q in UNCLEAR for t in ttitle.get(q, {}).values() for w in words_of(t)}
            skipset = {i for i, w in enumerate(keys) if w in WORD_SKIP or w in unclear_words}

            # ... and, day by day, the words read mostly in titles about a crime's victims
            vreads = [collections.Counter() for _ in days]
            for dd, d in enumerate(days):
                for k, tot, cs, nc in d["topics_by_lang"]:
                    q, l = k.rsplit("|", 1)
                    if q in victims:
                        for w in set(words_of((d["titles"].get(q) or ttitle[q]).get(l, ""))):
                            vreads[dd][w if view == "words" else (w, li.get(l, -1))] += tot

            def skip(dd, r, key, _u=out_unusual):
                i = r * stride
                lang, v = out_days[dd][i + 1], out_days[dd][i + 2]
                share = vreads[dd][keys[key] if view == "words" else (keys[key], lang)] / max(1, v)
                return key in adultw or key in skipset or r in _u[dd] or share >= WORD_SHARE
        else:
            def skip(dd, r, key, _u=out_unusual):
                return topics[key][6] == 1 or topics[key][0] in UNCLEAR or topics[key][0] in victims or r in _u[dd]
        unus_set = [set(u) for u in out_unusual]
        out_unusual_sets = unus_set
        body["picks"] = pick(out_days, stride, lambda dd, r, key: skip(dd, r, key, out_unusual_sets),
                             by_lang=view.endswith("_by_lang"), words=words)
        with open(os.path.join(a.out, f"{view}.json"), "w", encoding="utf-8") as f:
            json.dump(body, f, ensure_ascii=False, separators=(",", ":"))
        print(view, os.path.getsize(os.path.join(a.out, f"{view}.json")) // 1024, "KB",
              f"({nv} vandal-title balloons left out)" if words else "", file=sys.stderr)

    with open(os.path.join(a.out, "topics-table.json"), "w", encoding="utf-8") as f:
        json.dump({"fields": "qid, name, native title, top language, description, kind (index into meta.kinds), adult (1 = hidden unless shown)", "topics": topics},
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
