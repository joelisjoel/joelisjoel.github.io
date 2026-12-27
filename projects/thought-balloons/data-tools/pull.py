#!/usr/bin/env python3
"""Thought Balloons: pull and reduce Wikimedia's daily pageviews-by-country files.

Source: Wikimedia's differentially private daily release, "pageviews by country,
project and page" (public, CC0):
  https://analytics.wikimedia.org/published/datasets/country_project_page/
Each row: country name, country code, project, page id, page title, Wikidata id,
views (noise added; rows below a release threshold are left out).

For each day this keeps only what the globe draws, in four ways of counting:
  topics          one balloon per Wikidata item, all languages merged
  topics_by_lang  one balloon per item per language edition
  words           one balloon per word of the titles read, all languages merged
  words_by_lang   one balloon per word per language edition
and, for every balloon, its views by country (which places it on the globe).

Usage: python3 -I pull.py --cache DIR --start 2025-12-18 --end 2026-12-17 [--workers 3]
Writes DIR/day/<date>.json. Downloads go to DIR/raw and are deleted after use.
"""
import argparse, collections, concurrent.futures as cf, datetime as dt, json, os, re, sys, time, unicodedata
import urllib.request

BASE = "https://analytics.wikimedia.org/published/datasets/country_project_page/"
UA = "PublicDataCartoon/0.1 (data-visualization research) python-urllib"

TOP_GLOBAL = 160      # balloons kept per day per view, by total views
TOP_PER_PLACE = 2     # plus the top few in each country (or language), so every place has its own
TOP_COUNTRIES = 8     # countries kept per balloon for its popover and position (the rest pooled)

MAIN_PAGE = "Q5296"

# Words that carry no thought of their own, in the languages with the most rows.
STOP = set("""
the of and in a an to for on at by from with as is are was be or not its it into
list lists season episode episodes series film films season part
de la le les des du un une et en au aux pour par sur dans avec l d
der die das den dem des und von zu im am ein eine mit auf für
el los las y del al un una por con para lo
il lo gli i di da e del della dei delle degli un una per con su nel nella
o os as do da dos das em no na um uma com por para
van het een en op te voor met
w z i na do oraz się
""".split())

PAREN = re.compile(r"\s*\([^)]*\)")
SPLIT = re.compile(r"[\s_\-–—:;,./!?\"“”'’«»()\[\]{}&+|#*]+")
CJK = re.compile(r"[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]")


def words_of(title):
    """Words of a page title. Disambiguation in parentheses is dropped. Titles in
    scripts written without spaces (Chinese, Japanese) stay whole: a cartoon,
    not a tokenizer."""
    t = PAREN.sub("", title.replace("_", " ")).strip()
    if not t:
        return []
    if CJK.search(t) and " " not in t:
        return [t]
    out = []
    for w in SPLIT.split(t):
        w = unicodedata.normalize("NFC", w).lower()
        if len(w) < 3 or w in STOP or w.isdigit():
            continue
        out.append(w)
    return out


def lang_of(project):
    return project.split(".")[0]


def fetch(date, raw_dir):
    path = os.path.join(raw_dir, f"{date}.tsv")
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return path
    req = urllib.request.Request(BASE + f"{date}.tsv", headers={"User-Agent": UA})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=120) as r, open(path + ".part", "wb") as f:
                while True:
                    b = r.read(1 << 20)
                    if not b:
                        break
                    f.write(b)
            os.replace(path + ".part", path)
            return path
        except Exception as e:  # noqa: BLE001 (network: retry with backoff)
            if getattr(e, "code", None) == 404:
                return None
            time.sleep(2 * (attempt + 1))
    raise RuntimeError(f"could not fetch {date}")


def top_keys(totals, by_place, n_global, n_place):
    keep = set(k for k, _ in sorted(totals.items(), key=lambda kv: -kv[1])[:n_global])
    for place, d in by_place.items():
        for k, _ in sorted(d.items(), key=lambda kv: -kv[1])[:n_place]:
            keep.add(k)
    return keep


def pack(keys, totals, by_country):
    """[[key, total, [[cc, views], ...], n_countries], ...] sorted by total, top
    countries only (the rest pooled as '..')."""
    out = []
    for k in keys:
        cs = sorted(by_country[k].items(), key=lambda kv: -kv[1])
        head = cs[:TOP_COUNTRIES]
        rest = sum(v for _, v in cs[TOP_COUNTRIES:])
        if rest:
            head.append(("..", rest))
        out.append([k, totals[k], [[c, v] for c, v in head], len(cs)])
    out.sort(key=lambda r: -r[1])
    return out


def reduce_day(path):
    t_tot = collections.Counter(); t_cc = collections.defaultdict(collections.Counter)
    tl_tot = collections.Counter(); tl_cc = collections.defaultdict(collections.Counter)
    w_tot = collections.Counter(); w_cc = collections.defaultdict(collections.Counter)
    wl_tot = collections.Counter(); wl_cc = collections.defaultdict(collections.Counter)
    by_country_t = collections.defaultdict(collections.Counter)
    by_country_w = collections.defaultdict(collections.Counter)
    by_lang_t = collections.defaultdict(collections.Counter)
    by_lang_w = collections.defaultdict(collections.Counter)
    titles = collections.defaultdict(dict)      # qid -> {lang: title}
    lang_tot = collections.Counter(); cc_tot = collections.Counter(); cc_name = {}
    rows = kept = 0
    with open(path, encoding="utf-8", errors="replace") as f:
        for line in f:
            p = line.rstrip("\n").split("\t")
            if len(p) < 7:
                continue
            rows += 1
            name, cc, project, _pid, title, qid, views = p[:7]
            if not project.endswith(".wikipedia") or qid == MAIN_PAGE or not qid.startswith("Q"):
                continue
            try:
                v = int(float(views))
            except ValueError:
                continue
            kept += 1
            lang = lang_of(project)
            cc_name[cc] = name
            cc_tot[cc] += v; lang_tot[lang] += v
            t_tot[qid] += v; t_cc[qid][cc] += v; by_country_t[cc][qid] += v
            tl = f"{qid}|{lang}"
            tl_tot[tl] += v; tl_cc[tl][cc] += v; by_lang_t[lang][tl] += v
            titles[qid][lang] = title
            for w in set(words_of(title)):
                w_tot[w] += v; w_cc[w][cc] += v; by_country_w[cc][w] += v
                wl = f"{w}|{lang}"
                wl_tot[wl] += v; wl_cc[wl][cc] += v; by_lang_w[lang][wl] += v
    tk = top_keys(t_tot, by_country_t, TOP_GLOBAL, TOP_PER_PLACE)
    tlk = top_keys(tl_tot, by_lang_t, TOP_GLOBAL, TOP_PER_PLACE)
    wk = top_keys(w_tot, by_country_w, TOP_GLOBAL, TOP_PER_PLACE)
    wlk = top_keys(wl_tot, by_lang_w, TOP_GLOBAL, TOP_PER_PLACE)
    need = tk | {k.split("|")[0] for k in tlk}
    return {
        "rows": rows, "kept": kept,
        "countries": {cc: [cc_name[cc], v] for cc, v in cc_tot.items()},
        "langs": dict(lang_tot),
        "topics": pack(tk, t_tot, t_cc),
        "topics_by_lang": pack(tlk, tl_tot, tl_cc),
        "words": pack(wk, w_tot, w_cc),
        "words_by_lang": pack(wlk, wl_tot, wl_cc),
        "titles": {q: titles[q] for q in need},
    }


def one(date, cache):
    out = os.path.join(cache, "day", f"{date}.json")
    if os.path.exists(out):
        return date, "cached"
    path = fetch(date, os.path.join(cache, "raw"))
    if path is None:
        return date, "missing"
    d = reduce_day(path)
    d["date"] = date
    with open(out + ".part", "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(out + ".part", out)
    os.remove(path)
    return date, f"{d['kept']:,} rows kept of {d['rows']:,}"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", required=True)
    ap.add_argument("--start", required=True)
    ap.add_argument("--end", required=True)
    ap.add_argument("--workers", type=int, default=3)
    a = ap.parse_args()
    os.makedirs(os.path.join(a.cache, "raw"), exist_ok=True)
    os.makedirs(os.path.join(a.cache, "day"), exist_ok=True)
    s, e = dt.date.fromisoformat(a.start), dt.date.fromisoformat(a.end)
    dates = [(e - dt.timedelta(days=i)).isoformat() for i in range((e - s).days + 1)]  # newest first
    with cf.ProcessPoolExecutor(a.workers) as ex:
        for fut in cf.as_completed([ex.submit(one, d, a.cache) for d in dates]):
            try:
                date, msg = fut.result()
                print(date, msg, flush=True)
            except Exception as err:  # noqa: BLE001
                print("ERROR", err, flush=True)


if __name__ == "__main__":
    sys.exit(main())
