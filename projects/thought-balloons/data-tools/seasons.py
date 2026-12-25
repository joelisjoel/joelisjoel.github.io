#!/usr/bin/env python3
"""Thought Balloons V2: the numbers behind the seasons strip, the trails and the
noosphere, written to OUT/season.json for the globe.

Reads OUT/meta.json, OUT/topics.json and OUT/topics-table.json (build_next.py)
and CACHE/day/<date>.json (pull.py), CACHE/labels-next.json (describe.py) and
the world-countries points.

What it computes (each one a cartoon's sum, explained on the page under About):
  mix     each day, the views of the day's balloons (topics, all languages,
          adult topics left out as the globe does by default) by kind
  peaks   the days each kind took its biggest share of the balloons' views,
          at least 21 days apart, with the most-read topic of that kind then
  world   each day, the average place of all reading: the view-weighted mean
          of the country points, for the 93 countries present on every day
          (so a country dropping out of the release can't move it)
  trails  month by month, where the readers of tennis players were
  bursts  topics that jumped to 8 times their usual views or more, and how
          fast their readers left

Usage: python3 -I seasons.py --cache DIR --countries world-countries.json --out ../globe/data
"""
import argparse, collections, datetime, json, math, os, statistics, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))


def unit(lat, lon):
    la, lo = math.radians(lat), math.radians(lon)
    return (math.cos(la) * math.cos(lo), math.sin(la), -math.cos(la) * math.sin(lo))


def latlon(v):
    x, y, z = v
    n = math.sqrt(x * x + y * y + z * z)
    return math.degrees(math.asin(max(-1, min(1, y / n)))), math.degrees(math.atan2(-z / n, x / n)), n


def km(a, b):
    u, w = unit(*a), unit(*b)
    return 6371 * math.acos(max(-1, min(1, sum(p * q for p, q in zip(u, w)))))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", required=True)
    ap.add_argument("--countries", required=True)
    ap.add_argument("--out", required=True)
    a = ap.parse_args()

    meta = json.load(open(os.path.join(a.out, "meta.json")))
    tv = json.load(open(os.path.join(a.out, "topics.json")))
    table = json.load(open(os.path.join(a.out, "topics-table.json")))["topics"]
    kinds = [k for k, _ in meta["kinds"]]
    dates = meta["dates"]
    N = len(dates)
    s = tv["stride"]
    pts = {}; region = {}
    for c in json.load(open(a.countries)):
        if c.get("latlng") and len(c["latlng"]) == 2:
            pts[c["cca2"]] = tuple(c["latlng"])
        region[c["cca2"]] = c.get("region") or ""

    # ---- mix: the balloons' views by kind, each day --------------------------------
    mix = [[0] * len(kinds) for _ in range(N)]
    series = collections.defaultdict(lambda: [0] * N)
    # V4: records with an unusual pattern of views (unusual.py, via build_next.py)
    # are left out everywhere here, as the globe hides them by default.
    U = [set(x) for x in tv.get("unusual", [[] for _ in range(N)])]
    for d, flat in enumerate(tv["days"]):
        for i in range(0, len(flat), s):
            key = flat[i]
            if table[key][6] == 1 or i // s in U[d]:
                continue
            mix[d][table[key][5]] += flat[i + 2]
            series[key][d] = flat[i + 2]

    # ---- peaks: each kind's biggest days, 21+ days apart -------------------------
    peaks = []
    for k, kind in enumerate(kinds):
        if kind == "other":
            continue
        share = [mix[d][k] / max(1, sum(mix[d])) for d in range(N)]
        med = statistics.median(share)
        taken = []
        for d in sorted(range(N), key=lambda d: -share[d]):
            if share[d] < max(2 * med, 0.2) or len(taken) >= 3:
                break
            if any(abs(d - t) < 21 for t in taken):
                continue
            taken.append(d)
            # the most-read topic of this kind within 3 days of the peak
            best = collections.Counter()
            for e in range(max(0, d - 3), min(N, d + 4)):
                flat = tv["days"][e]
                for i in range(0, len(flat), s):
                    key = flat[i]
                    if table[key][5] == k and table[key][6] != 1 and i // s not in U[e]:
                        best[key] += flat[i + 2]
            top, top_views = best.most_common(1)[0]
            peaks.append({"kind": k, "day": d, "share": round(share[d], 3), "median": round(med, 3),
                          "top": top, "top_name": table[top][1], "top_views_week": top_views})
    peaks.sort(key=lambda p: p["day"])

    # ---- world: the average place of all reading, each day ------------------------
    days = [json.load(open(os.path.join(a.cache, "day", f"{iso}.json"))) for iso in dates]
    present = None
    for dd in days:
        cs = {cc for cc in dd["countries"] if cc in pts}
        present = cs if present is None else present & cs
    world = []
    for dd in days:
        x = y = z = w = 0.0
        for cc, (name, v) in dd["countries"].items():
            if cc in present:
                u = unit(*pts[cc])
                x += u[0] * v; y += u[1] * v; z += u[2] * v; w += v
        la, lo, n = latlon((x / w, y / w, z / w))
        world.append([round(la, 2), round(lo, 2)])
    by_wd = collections.defaultdict(list)
    for iso, p in zip(dates, world):
        by_wd[datetime.date.fromisoformat(iso).weekday()].append(p)

    def mean_place(ps):
        v = [0.0, 0.0, 0.0]
        for p in ps:
            u = unit(*p)
            v = [v[j] + u[j] for j in range(3)]
        la, lo, _ = latlon(v)
        return [round(la, 2), round(lo, 2)]
    wd_mean = [mean_place(by_wd[i]) for i in range(7)]          # Monday first
    # each region's share of all reading, on weekdays and on weekends (all countries)
    reg = {False: collections.Counter(), True: collections.Counter()}
    for iso, dd in zip(dates, days):
        we = datetime.date.fromisoformat(iso).weekday() >= 5
        for cc, (name, v) in dd["countries"].items():
            reg[we][region.get(cc) or "?"] += v
    shares = {("weekend" if we else "weekday"): {r: round(v / sum(c.values()), 4) for r, v in c.most_common()}
              for we, c in reg.items()}
    weekday = mean_place([p for i in range(5) for p in by_wd[i]])
    weekend = mean_place([p for i in (5, 6) for p in by_wd[i]])
    year = mean_place(world)
    # V3: weeks (Monday to Sunday, all 7 days in the data) whose weekend centre
    # lies east of (toward Europe from) the same week's weekday centre
    wk = collections.defaultdict(lambda: {"we": [], "wd": []})
    for iso, p in zip(dates, world):
        dd = datetime.date.fromisoformat(iso)
        y, w, _ = dd.isocalendar()
        wk[(y, w)]["we" if dd.weekday() >= 5 else "wd"].append(p)
    full_weeks = [v for v in wk.values() if len(v["we"]) == 2 and len(v["wd"]) == 5]
    weeks_east = sum(1 for v in full_weeks if mean_place(v["we"])[1] > mean_place(v["wd"])[1])

    # ---- trails: tennis readers, month by month ---------------------------------
    labels = json.load(open(os.path.join(a.cache, "labels-next.json")))
    tennis = {q for q, l in labels.items() if "tennis player" in (l.get("desc") or "").lower()}
    mon = collections.OrderedDict()
    for iso, dd in zip(dates, days):
        m = mon.setdefault(iso[:7], {"v": [0.0, 0.0, 0.0], "views": 0, "cc": collections.Counter()})
        for q, tot, cs, nc in dd["topics"]:
            if q not in tennis:
                continue
            m["views"] += tot
            for cc, v in cs:
                m["cc"][cc] += v
                if cc in pts:
                    u = unit(*pts[cc])
                    m["v"] = [m["v"][j] + u[j] * v for j in range(3)]
    months = []
    for ym, m in mon.items():
        if m["views"] < 2e5:
            continue
        la, lo, n = latlon(m["v"])
        T = sum(m["cc"].values())
        top = [[cc, round(v / T, 3)] for cc, v in m["cc"].most_common(4) if cc != ".."][:3]
        months.append([ym, round(la, 2), round(lo, 2), m["views"], top])
    players = collections.Counter()
    for dd in days:
        for q, tot, cs, nc in dd["topics"]:
            if q in tennis:
                players[q] += tot

    # ---- bursts: sudden jumps and how fast they fade ----------------------------
    bursts = []
    for key, v in series.items():
        p = max(range(N), key=lambda d: v[d])
        pk = v[p]
        if pk < 400000 or p < 14 or p > N - 15:
            continue
        base = statistics.median(v[p - 14:p])
        if pk < 8 * max(base, 1):
            continue
        half = next((d - p for d in range(p + 1, N) if v[d] < pk / 2), None)
        tenth = next((d - p for d in range(p + 1, N) if v[d] < pk / 10), None)
        bursts.append({"key": key, "name": table[key][1], "kind": table[key][5], "day": p, "peak": pk,
                       "before": base, "half": half, "tenth": tenth,
                       "curve": [round(v[d] / pk, 3) for d in range(p - 3, p + 15)]})
    bursts.sort(key=lambda b: -b["peak"])
    halves = [b["half"] for b in bursts if b["half"]]
    tenths = [b["tenth"] for b in bursts if b["tenth"]]
    curve = [round(statistics.mean(b["curve"][i] for b in bursts), 3) for i in range(18)]
    slow = sorted((b for b in bursts if b["half"] and b["peak"] >= 1e6), key=lambda b: -b["half"])[:5]

    # ---- sky (V3): every burst of the year, for the noosphere sky -----------------
    # A star is a day a topic jumped to 8+ times the median of its 14 days before,
    # with 100,000+ views, and was the highest day within 3 days either side; a
    # topic can burst again 14+ days later. Where: its readers' average that day.
    pos = {}
    for d, flat in enumerate(tv["days"]):
        for i in range(0, len(flat), s):
            pos[(flat[i], d)] = (flat[i + 3], flat[i + 4])
    sky = []
    for key, v in series.items():
        last = -99
        for d in range(14, N):
            x = v[d]
            if x < 100000 or d - last < 14:
                continue
            if x < max(v[max(0, d - 3):d + 4]):
                continue
            base = statistics.median(v[d - 14:d])
            if x < 8 * max(base, 1):
                continue
            half = next((e - d for e in range(d + 1, N) if v[e] < x / 2), -1)
            la10, lo10 = pos[(key, d)]
            sky.append([key, d, x, la10, lo10, table[key][5], half])
            last = d
    sky.sort(key=lambda r: (r[1], -r[2]))
    sky_half_next = sum(1 for r in sky if r[6] == 1) / max(1, len(sky))
    sky_kinds = []
    for k in range(len(kinds)):
        rs = [r for r in sky if r[5] == k]
        sky_kinds.append([len(rs), round(sum(1 for r in rs if r[6] == 1) / max(1, len(rs)), 3)])

    # ---- travellers (V3): the topics whose readers moved most over the year -----
    # Month by month, the average of a topic's daily balloon positions (weighted
    # by its views), for months it was a balloon on 4+ days with its readers
    # gathered (average spread 0.5 or less: an average of readers spread over the
    # whole world points nowhere in particular); a traveller has 5+ such months.
    # Ranked by how far those monthly places are, on average, from their own
    # year's average. Web services and unsorted topics are left out (their
    # readers' places jump with traffic we can't explain).
    from collections import defaultdict
    monthly = defaultdict(lambda: defaultdict(lambda: [0.0, 0.0, 0.0, 0, 0, 0.0]))
    for d, flat in enumerate(tv["days"]):
        ym = dates[d][:7]
        for i in range(0, len(flat), s):
            key = flat[i]
            if table[key][6] == 1 or i // s in U[d]:
                continue
            u = unit(flat[i + 3] / 10, flat[i + 4] / 10); w = flat[i + 2]
            m = monthly[key][ym]
            m[0] += u[0] * w; m[1] += u[1] * w; m[2] += u[2] * w; m[3] += w; m[4] += 1; m[5] += flat[i + 5] / 1000 * w
    trav = []
    for key, ms in monthly.items():
        if table[key][5] in (kinds.index("web"), kinds.index("other")):
            continue
        good = [(ym, m) for ym, m in sorted(ms.items()) if m[4] >= 4 and m[5] / m[3] <= 0.5]
        if len(good) < 5:
            continue
        places = [latlon(m[:3])[:2] for _, m in good]
        c = mean_place(places)
        spread_km = statistics.mean(km(p, c) for p in places)
        span_km = max(km(p, q) for p in places for q in places)
        trav.append({"key": key, "name": table[key][1], "kind": table[key][5], "spread_km": round(spread_km),
                     "span_km": round(span_km), "views": sum(m[3] for _, m in good),
                     "months": [[ym, round(p[0], 2), round(p[1], 2), m[3], m[4]] for (ym, m), p in zip(good, places)]})
    trav.sort(key=lambda t: -t["spread_km"])
    # Never featured (still on the globe): peaks V2 found unclear, whose readers'
    # pattern we can't explain (HTTP cookie, the Dec 23 Tiananmen spike and others).
    UNCLEAR = {"Q99717", "Q104841321", "Q178995", "Q692989", "Q1464036"}
    trav = [t for t in trav if table[t["key"]][0] not in UNCLEAR]
    # each month's three biggest reading countries, for the travellers kept
    want = {table[t["key"]][0]: t for t in trav[:16]}
    tcc = collections.defaultdict(lambda: collections.defaultdict(collections.Counter))
    for iso, dd in zip(dates, days):
        for q, tot, cs, nc in dd["topics"]:
            if q in want:
                for cc, v in cs:
                    if cc != "..":
                        tcc[q][iso[:7]][cc] += v
    for q, t in want.items():
        for m in t["months"]:
            c = tcc[q][m[0]]; T = sum(c.values()) or 1
            m.append([[cc, round(v / T, 3)] for cc, v in c.most_common(3)])

    out = {
        "source": meta["source"],
        "kinds": meta["kinds"],
        "mix_note": "views of the day's balloons (topics, all languages, adult topics left out) by kind",
        "mix": mix,
        "peaks": peaks,
        "world_note": f"view-weighted average of the {len(present)} countries present on every day",
        "world": world,
        "world_year": year, "world_weekday": weekday, "world_weekend": weekend,
        "world_weekend_km": round(km(weekday, weekend)), "world_by_weekday": wd_mean,
        "world_region_shares": shares,
        "trails": {"tennis": {"name": "Tennis players", "players": len(tennis),
                              "months": months,
                              "most_read": [q for q, _ in players.most_common(6)]}},
        "bursts": {"rule": "peak of 400,000+ views, 8+ times the median of the 14 days before; days to lose half and nine tenths",
                   "n": len(bursts), "half_next_day": round(sum(1 for h in halves if h == 1) / len(halves), 3),
                   "half_median": statistics.median(halves), "tenth_median": statistics.median(tenths),
                   "curve_from": -3, "curve": curve,
                   "top": [{k: b[k] for k in ("key", "name", "kind", "day", "peak", "half", "tenth")} for b in bursts[:24]],
                   "slow": [{k: b[k] for k in ("key", "name", "kind", "day", "peak", "half", "tenth")} for b in slow]},
        "sky_rule": "a day a topic had 100,000+ views, 8+ times the median of its 14 days before, and the most within 3 days either side",
        "sky_fields": "key, day, views, lat*10, lon*10, kind, days to lose half (-1 = not within the data)",
        "sky": sky, "sky_half_next_day": round(sky_half_next, 3),
        "sky_kinds_note": "per kind: stars, share that lost half their views the next day",
        "sky_kinds": sky_kinds,
        "world_weeks": {"full": len(full_weeks), "weekend_east": weeks_east},
        "travellers": trav[:16],
    }
    with open(os.path.join(a.out, "season.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    print(f"season.json: {len(peaks)} peaks, {len(bursts)} bursts, {len(months)} tennis months, "
          f"world centre {year}, weekend shift {out['world_weekend_km']} km, {len(sky)} stars, "
          f"{len(trav)} travellers", file=sys.stderr)


if __name__ == "__main__":
    sys.exit(main())
