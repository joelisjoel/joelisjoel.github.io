"""Thought Balloons: pages whose views look automated.

The dataset counts views it believes come from people, but some automated
traffic gets through. "HTTP cookie" is the clearest case: on Jan 28, 2026, 511,285
of its 708,777 views came from Belize, on French Wikipedia (almost every view
recorded from Belize that day, 511,502), and it was a balloon on 302 of the 363
days the globe shows. The globe calls these "an unusual pattern of
views, probably automated", hides them by default behind a switch, and never
uses them for stars, travellers, the tour or the day's top five.

Each test looks at one page in one language on one day (topics_by_lang), and
at the country that gave it the most views (v views, a share s of the page's
views). M, O and N need v >= 20,000; C and F go by the page's total views.

  M  mismatch: the country doesn't speak the language (world-countries'
     languages), it is normally a tiny part of that language's readers, and
     yet it gave most of the page's views: s >= 0.5 and s / b >= 100, where b is
     the country's usual share of the language's balloon views (the median over
     the days the country is in the data). Belize on French, the US on Japanese,
     Brazil on English, Greece on English.
  O  overwhelm: the page took more views from the country than five of the
     country's whole usual days (ten, if the country speaks the language): s >=
     0.5, v >= 50,000 and v >= 5 (or 10) x the median of the country's daily
     total. A small country's real joy stays under it (Kazakhstan on Russian for
     its Olympic champion Mikhail Shaidorov: 7 usual days). Singapore on "1989 Tiananmen Square
     protests" (3.97M views, 19 times Singapore's usual day).
  N  near-total: s >= 0.95 and v >= 50,000 from a country that is under 1% of
     that language's readers. Real news read abroad keeps some readers
     elsewhere.
  C  closed: an English page with 40,000 views or more read in one country
     only. A real English page that big always has readers abroad; these are
     "Anti-lock braking system" and "Corrosion" from the US on the 2nd of April,
     July and October, or "JSON-LD", "Microdata" and "RDFa" together.
  F  foreign: a page in another language with 50,000 views or more whose
     top countries (half of its views or more) are under 15% countries that
     speak it, in a language whose own countries normally give 60% or more of
     its views (not Persian: Iran is left out of the dataset), on a day they
     gave 40% or more of its views (Turkey and Bangladesh drop out on some days). "Friedrich von Taysen", a German
     writer, on Apr 15: 2.7M views on German Wikipedia, from Indonesia, the
     Philippines, Colombia and Brazil.
  S  sweep: on one day, 5 or more pages in one language each got most of
     their views from the same country with s / b >= 50: a crawler going
     through pages (Brazil on English, Feb 6 to 8).
  P  persistent: a page flagged by M, O, N, C, F or S on 3 days or more, or on 2
     days that are a fifth of the days it was a balloon, is flagged on every day it was a
     balloon; so is a page that got 60% or more of its views from one country
     with s / b >= 40 on 10 days or more (".xyz" from Germany).

Guards: a country reading its own language never trips M (Peru on Spanish,
Nigeria on English); a big country's real interest stays under the ratios
(Australia on English is 3% of its readers, so 90% from Australia is a ratio of
30); NOT_UNUSUAL lists pages checked by hand and kept.

The day files' country breakdowns are top-8 lists, and the dataset leaves
countries out on some days (the Netherlands, Turkey and Russia come and go), so
b and the usual day only count the days a country is really there (its total at
least a fifth of its median).

Words: a word on a day is flagged when half or more of its views in a language
come from flagged pages' titles (the titles split as pull.py splits them), or
when the word itself passes M, O, N or F. C is for pages only: a word adds up
many pages, and India's election constituencies, each read only in India, make
"constituency" an English word read in one country.

Usage (prints every flag, for review):
  python3 -I unusual.py --cache CACHE --countries CACHE/world-countries.json
"""
import argparse
import collections
import json
import os
import statistics
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pull import words_of  # noqa: E402

MIN_V = 20_000

# Wikipedia language code -> ISO 639-3 codes as world-countries writes them.
ISO = {
    "en": ["eng"], "simple": ["eng"], "ja": ["jpn"], "de": ["deu", "gsw", "ltz"], "fr": ["fra"], "es": ["spa"],
    "it": ["ita"], "zh": ["zho"], "zh-yue": ["zho", "yue"], "ru": ["rus"], "pt": ["por"], "pl": ["pol"],
    "nl": ["nld"], "ar": ["ara"], "arz": ["ara"], "fa": ["fas", "pes", "prs"], "id": ["ind"], "ko": ["kor"],
    "tr": ["tur"], "vi": ["vie"], "uk": ["ukr"], "he": ["heb"], "sv": ["swe"], "th": ["tha"], "cs": ["ces"],
    "hu": ["hun"], "fi": ["fin"], "no": ["nor", "nob", "nno"], "da": ["dan"], "ro": ["ron"], "el": ["ell"],
    "bn": ["ben"], "hi": ["hin"], "ca": ["cat"], "sr": ["srp"], "bg": ["bul"], "hr": ["hrv"], "sk": ["slk"],
    "ms": ["msa", "zsm"], "ta": ["tam"], "ur": ["urd"], "lt": ["lit"], "sl": ["slv"], "et": ["est"],
    "lv": ["lav"], "az": ["aze"], "kk": ["kaz"], "ka": ["kat"], "hy": ["hye"], "eu": ["eus"], "gl": ["glg"],
    "ml": ["mal"], "te": ["tel"], "mr": ["mar"], "tl": ["fil", "tgl"], "sh": ["srp", "hrv", "bos"],
    "bs": ["bos"], "mk": ["mkd"], "is": ["isl"], "af": ["afr"], "sw": ["swa"], "uz": ["uzb"], "be": ["bel"],
    "mn": ["mon"],
}

# English is read widely in these countries though world-countries doesn't list
# it: Nepal's prime minister and Sri Lanka's cricket team, read from home in
# English, are real.
EN_TOO = {"NP", "LK", "BD", "BT", "MV"}
# The same for other languages, for test F: French in the Maghreb and Lebanon,
# Russian across the former Soviet Union, Spanish in the US, Chinese in Malaysia.
INDIA = ("mr", "bn", "te", "ml", "gu", "kn", "pa", "or", "as", "sa", "ta", "hi", "ur", "ne")
ALSO = {"fr": {"MA", "DZ", "TN", "LB", "MR"},
        "ru": {"UA", "UZ", "AZ", "GE", "AM", "MD", "LV", "EE", "LT", "TJ", "TM", "KG", "IL"},
        "es": {"US"}, "zh": {"MY"}, "de": {"AT", "IT", "BE", "LU", "LI"},
        **{l: {"IN"} for l in INDIA}, "ne": {"NP", "IN"}}

# Checked by hand and kept: real reading that trips a test (Dec 25 review).
NOT_UNUSUAL = {
    "Q124880786": "Alphadjo Cisse, Italian footballer, read from Italy in English",
    "Q133189496": "Antonio Arena, Italian footballer, read from Italy in English",
    "Q18222729": "Diamante Crispino, Italian footballer, read from Italy in English",
    "Q107493222": "Adolfo Daniel Vallejo, at the French Open, read from France in English",
    "Q7680817": "Tamara Paganini, read from Argentina in English",
}


# Not flagged, but unclear enough to keep out of the picks, the named stars and
# the travellers (V3's NOFEATURE): Nahui Ollin, a concept in Aztec cosmology
# read in waves of 400,000 a day from India, Argentina and Mexico, then from the
# US alone; Roblox's 4.1M on Aug 10.
UNCLEAR = {"Q104841321", "Q692989"}


# Checked by hand and flagged (Jan 1, 2027): seven unrelated pages on Chinese
# Wikipedia that rise and stop together, on Dec 6-9 and Dec 30-31, 2026. On each
# day from Dec 7 to 9 their countries match each other almost exactly (cosine of
# the reads by country, every country counted: 0.986 to 1.000). The nearest any
# other big burst of the year comes to one of them is 0.94, so the mix alone
# doesn't settle it. Taiwan does: it usually gives 87% of Chinese Wikipedia's
# reads and gave these under 1%, with the United States, India and South Korea
# in front. Probably automated. Tests M, O, N and F miss it: no one country gives
# half of the reads, and none of the seven is big enough on its own in F's listed
# countries.
TOGETHER = {
    "Q60991958|zh": "N221/222, a train",
    "Q24840795|zh": "the criticism of CCTV by Ren Zhiqiang",
    "Q1410238|zh": "PlentyOfFish, a dating site",
    "Q738360|zh": "Ewoks: The Battle for Endor, a television film",
    "Q20062596|zh": "a Golden Horse award",
    "Q2393824|zh": "Cac\u00e1, a footballer",
    "Q4014560|zh": "Roger Williams, a politician in Texas",
}


def load_days(cache, dates=None):
    import glob
    out = []
    for f in sorted(glob.glob(os.path.join(os.path.expanduser(cache), "day", "*.json"))):
        with open(f, encoding="utf-8") as fh:
            d = json.load(fh)
        if d["kept"] and (dates is None or d["date"] in dates):
            out.append(d)
    return out


def flag(days, countries_path):
    """Returns (pages, words, why).
    pages: {date: set of 'qid|lang'}; words: {date: set of 'word|lang'};
    why: {'qid|lang': {"rules": set, "days": [...], "views": max, "cc": Counter}} for the review list."""
    speaks = {}
    for c in json.load(open(countries_path, encoding="utf-8")):
        speaks[c["cca2"]] = set((c.get("languages") or {}).keys())

    ctot = collections.defaultdict(dict)
    lc = collections.defaultdict(lambda: collections.defaultdict(dict))
    ltot = collections.defaultdict(dict)
    for d in days:
        D = d["date"]
        for cc, (_name, v) in d["countries"].items():
            ctot[cc][D] = v
        acc = collections.defaultdict(collections.Counter)
        for k, tot, cs, nc in d["topics_by_lang"]:
            l = k.rsplit("|", 1)[1]
            for c, v in cs:
                if c != "..":
                    acc[l][c] += v
            acc[l]["__"] += tot
        for l, cn in acc.items():
            ltot[l][D] = cn.pop("__")
            for c, v in cn.items():
                lc[l][c][D] = v
    usual = {}
    for c, x in ctot.items():
        m = statistics.median(x.values())
        usual[c] = statistics.median([v for v in x.values() if v >= 0.2 * m])
    present = {c: {D for D, v in x.items() if v >= 0.2 * usual[c]} for c, x in ctot.items()}
    bcache = {}

    def base(l, c):
        if (l, c) not in bcache:
            P = present.get(c, set())
            xs = [lc[l][c].get(D, 0) / ltot[l][D] for D in ltot[l] if D in P and ltot[l][D]]
            bcache[(l, c)] = statistics.median(xs) if xs else 0.0
        return bcache[(l, c)]

    def native(l, c):
        if l in ("en", "simple") and c in EN_TOO:
            return True
        if c in ALSO.get(l, ()):
            return True
        return bool(set(ISO.get(l, [])) & speaks.get(c, set()))

    # F only for languages whose home countries are normally in the data (Iran,
    # home of Persian, is left out of the dataset, so Persian is read from abroad).
    hv = collections.Counter(); av = collections.Counter()
    for l, byc in lc.items():
        for c, dd in byc.items():
            t = sum(dd.values())
            av[l] += t
            if native(l, c):
                hv[l] += t
    homeshare = {l: hv[l] / av[l] for l in av if av[l]}
    # ... and only on days its own countries are there (Turkey and Bangladesh
    # drop out of the dataset on some days, and their pages are then read from abroad)
    dayhome = {}
    for l, byc in lc.items():
        for c, dd in byc.items():
            if native(l, c):
                for D, v in dd.items():
                    dayhome[(l, D)] = dayhome.get((l, D), 0) + v

    def tests(l, tot, cs, nc, D, page=True):
        top = [(c, v) for c, v in cs if c != ".."]
        if not top or not tot:
            return set(), None, 0, 0.0
        c, v = top[0]
        r = set()
        if page and l in ("en", "simple") and nc == 1 and tot >= 40_000:
            r.add("C")
        if (l not in ("en", "simple") and tot >= 50_000 and homeshare.get(l, 0) >= 0.6
                and dayhome.get((l, D), 0) >= 0.4 * max(1, ltot[l].get(D, 0) - tot)):
            listed = sum(v for c, v in top)
            home = sum(v2 for c2, v2 in top if native(l, c2))
            if listed >= 0.5 * tot and home < 0.15 * listed:
                r.add("F")
        if v < MIN_V:
            return r, c, v, 0.0
        s = v / tot
        b = base(l, c)
        lift = s / max(b, 2e-4)
        if s >= 0.5 and lift >= 100 and not native(l, c):
            r.add("M")
        if s >= 0.5 and v >= 50_000 and v >= (10 if native(l, c) else 5) * usual.get(c, 1e12):
            r.add("O")
        if s >= 0.95 and v >= 50_000 and b < 0.01:
            r.add("N")
        return r, c, v, lift

    # Pass 1: M, O, N and the material for S and P.
    hit = collections.defaultdict(dict)       # key -> {date: rules}
    seen = collections.defaultdict(set)       # key -> dates it was a balloon
    info = collections.defaultdict(lambda: {"views": 0, "cc": collections.Counter()})
    strong = collections.defaultdict(collections.Counter)   # key -> country -> days with s >= .6, lift >= 40
    sweep = collections.defaultdict(list)     # (date, lang, country) -> keys with s >= .5, lift >= 50
    for d in days:
        D = d["date"]
        for k, tot, cs, nc in d["topics_by_lang"]:
            q, l = k.rsplit("|", 1)
            seen[k].add(D)
            r, c, v, lift = tests(l, tot, cs, nc, D)
            if c is None or (v < MIN_V and not r):
                continue
            s = v / tot
            if r:
                hit[k][D] = set(r)
            if s >= 0.6 and lift >= 40:
                strong[k][c] += 1
            if s >= 0.5 and lift >= 50 and not native(l, c):
                sweep[(D, l, c)].append(k)
            if r or lift >= 40:
                info[k]["views"] = max(info[k]["views"], tot)
                info[k]["cc"][c] += 1
    for (D, l, c), ks in sweep.items():
        if len(ks) >= 5:
            for k in ks:
                hit[k].setdefault(D, set()).add("S")
    # Pass 2: P.
    pages = collections.defaultdict(set)
    why = {}
    for k in set(hit) | {k for k, cn in strong.items() if max(cn.values()) >= 10}:
        q = k.rsplit("|", 1)[0]
        if q in NOT_UNUSUAL:
            continue
        hd = hit.get(k, {})
        n = len(seen[k])
        persistent = (len(hd) >= 3 or (len(hd) >= 2 and len(hd) >= 0.2 * n)
                      or (strong.get(k) and max(strong[k].values()) >= 10))
        flagged_days = set(seen[k]) if persistent else set(hd)
        rules = set().union(*hd.values()) if hd else set()
        if persistent:
            rules.add("P")
        for D in flagged_days:
            pages[D].add(k)
        why[k] = {"rules": rules, "days": sorted(flagged_days), "views": info[k]["views"], "cc": info[k]["cc"]}

    # TOGETHER: flagged on every day they're balloons.
    for k in TOGETHER:
        if seen.get(k):
            for D in seen[k]:
                pages[D].add(k)
            why[k] = {"rules": {"T"}, "days": sorted(seen[k]), "views": info[k]["views"], "cc": info[k]["cc"]}

    # Words: from flagged pages' titles, then the word's own tests.
    words = collections.defaultdict(set)
    wwhy = collections.defaultdict(lambda: {"days": [], "views": 0, "cc": collections.Counter()})
    for d in days:
        D = d["date"]
        fl = collections.Counter()
        for k, tot, cs, nc in d["topics_by_lang"]:
            if k in pages.get(D, ()):
                q, l = k.rsplit("|", 1)
                t = d["titles"].get(q, {}).get(l)
                if t:
                    for w in set(words_of(t)):
                        fl[f"{w}|{l}"] += tot
        for k, tot, cs, nc in d["words_by_lang"]:
            w, l = k.rsplit("|", 1)
            r, c, v, lift = tests(l, tot, cs, nc, D, page=False)
            if fl.get(k, 0) >= 0.5 * tot or r:
                words[D].add(k)
                wwhy[k]["days"].append(D)
                wwhy[k]["views"] = max(wwhy[k]["views"], tot)
                if c:
                    wwhy[k]["cc"][c] += 1
    return pages, words, why, wwhy


def merged(days, pages, words):
    """The flags for the all-languages views: a topic (or word) on a day is
    flagged when its flagged languages make up half or more of its views."""
    tp = collections.defaultdict(set)
    wd = collections.defaultdict(set)
    for d in days:
        D = d["date"]
        fv = collections.Counter()
        for k, tot, cs, nc in d["topics_by_lang"]:
            if k in pages.get(D, ()):
                fv[k.rsplit("|", 1)[0]] += tot
        for q, tot, cs, nc in d["topics"]:
            if fv.get(q, 0) >= 0.5 * tot:
                tp[D].add(q)
        fw = collections.Counter()
        for k, tot, cs, nc in d["words_by_lang"]:
            if k in words.get(D, ()):
                fw[k.rsplit("|", 1)[0]] += tot
        for w, tot, cs, nc in d["words"]:
            if fw.get(w, 0) >= 0.5 * tot:
                wd[D].add(w)
    return tp, wd


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", required=True)
    ap.add_argument("--countries", required=True)
    ap.add_argument("--table", help="topics-table.json, for names in the list")
    a = ap.parse_args()
    days = load_days(a.cache)
    pages, words, why, wwhy = flag(days, a.countries)
    names = {}
    if a.table:
        names = {t[0]: t[1] for t in json.load(open(a.table, encoding="utf-8"))["topics"]}
    print(f"{len(why)} pages flagged, {sum(len(v) for v in pages.values())} page-days")
    for k, w in sorted(why.items(), key=lambda kv: -kv[1]["views"]):
        q, l = k.rsplit("|", 1)
        cc = ", ".join(c for c, _ in w["cc"].most_common(3))
        print(f"{q}\t{l}\t{names.get(q, '?')[:48]}\t{''.join(sorted(w['rules']))}\t{len(w['days'])} days\t"
              f"{w['days'][0]}..{w['days'][-1]}\tmax {w['views']:,}\t{cc}")
    print(f"\n{len(wwhy)} words flagged, {sum(len(v) for v in words.values())} word-days")
    for k, w in sorted(wwhy.items(), key=lambda kv: -kv[1]["views"]):
        print(f"{k}\t{len(w['days'])} days\tmax {w['views']:,}\t{', '.join(c for c, _ in w['cc'].most_common(2))}")


if __name__ == "__main__":
    main()
