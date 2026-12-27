#!/usr/bin/env python3
"""Thought Balloons: print every number the tour and the page's notes cite, from
the built data (build_next.py and seasons.py output), so a reviewer can check
them in one go.

Usage: python3 -I findings.py --data ../globe/data
"""
import argparse, json, os, statistics


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", required=True)
    a = ap.parse_args()
    J = lambda n: json.load(open(os.path.join(a.data, n)))
    meta, table, se = J("meta.json"), J("topics-table.json")["topics"], J("season.json")
    dates, kinds = meta["dates"], [k[1] for k in meta["kinds"]]
    pct = lambda x: f"{100 * x:.1f}%"

    print(f"days: {len(dates)} ({dates[0]} to {dates[-1]}), countries: {len(meta['countries'])}")

    # The mix: each kind's share of the year's balloon views, and its usual day.
    mix = se["mix"]
    year = [sum(d[k] for d in mix) for k in range(len(kinds))]
    tot = sum(year)
    print("\nKinds, share of the year's balloon views (adult hidden) and median daily share:")
    for k, name in enumerate(kinds):
        med = statistics.median(d[k] / (sum(d) or 1) for d in mix)
        print(f"  {name:28s} year {pct(year[k] / tot):>6s}   median day {pct(med):>6s}")

    sp = kinds.index("Sport")
    wk = []
    for i in range(0, len(mix) - 6):
        if "2026-06-11" <= dates[i] <= "2026-07-13":   # weeks wholly inside the tournament
            w = mix[i:i + 7]
            wk.append((dates[i], sum(d[sp] for d in w) / sum(sum(d) for d in w)))
    print("\nSport's share of the balloon views, 7 days from each date in the World Cup (Jun 11 to Jul 19):")
    print("  " + ", ".join(f"{d[5:]} {pct(x)}" for d, x in wk[::7]) + f"; range {pct(min(x for _, x in wk))} to {pct(max(x for _, x in wk))}")

    print("\nPeaks (day, kind, share of that day's balloon views, most-read topic of that kind in the week):")
    for p in sorted(se["peaks"], key=lambda p: p["day"]):
        print(f"  {dates[p['day']]}  {kinds[p['kind']]:24s} {pct(p['share']):>6s}  (median {pct(p['median'])})  {p['top_name']}  {p.get('top_views_week', 0):,}")

    B = se["bursts"]
    print(f"\nBursts: {B['rule']}")
    print(f"  n {B['n']}; halved by the next day {pct(B['half_next_day'])}; median days to half {B['half_median']}; "
          f"median days to a tenth {B['tenth_median']}")
    print("  mean curve from day {}: {}".format(B["curve_from"], ", ".join(f"{x:.3f}" for x in B["curve"])))
    for t in B["top"][:8]:
        print(f"  {dates[t['day']]}  {t['name']}: peak {t['peak']:,}, half after {t['half']} d, a tenth after {t['tenth']} d")
    for t in B.get("slow", [])[:5]:
        print(f"  slow: {dates[t['day']]}  {t['name']}: peak {t['peak']:,}, half after {t['half']} d, a tenth after {t['tenth']} d")

    T = se["trails"]["tennis"]
    print(f"\nTennis players' readers ({T.get('players')} players), month by month:")
    for ym, lat, lon, views, top in T["months"]:
        tops = ", ".join(f"{c} {pct(s)}" for c, s in top)
        print(f"  {ym}  centre {lat:6.2f}, {lon:7.2f}  views {views:>11,}  {tops}")

    W = se
    print(f"\nCentre of all reading ({se['world_note']}):")
    print(f"  year {W['world_year']}, weekday {W['world_weekday']}, weekend {W['world_weekend']}, apart {W['world_weekend_km']} km")
    rs = W["world_region_shares"]
    for r in sorted(rs["weekday"], key=lambda r: -rs["weekday"][r]):
        print(f"  {r:10s} weekday {pct(rs['weekday'][r])}  weekend {pct(rs['weekend'][r])}")
    ww = se.get("world_weeks")
    if ww:
        print(f"  full weeks (Mon to Sun all in the data): {ww['full']}; weekend centre east of the weekdays': {ww['weekend_east']}")

    # V3: the sky, the year's bursts as stars
    if "sky" in se:
        sky = se["sky"]
        print(f"\nThe sky ({se['sky_rule']}):")
        print(f"  stars {len(sky):,}; lost half by the next day {pct(se['sky_half_next_day'])}")
        for k, (n, h) in enumerate(se["sky_kinds"]):
            print(f"  {kinds[k]:28s} stars {n:>5,}  halved the next day {pct(h)}")
        by_m = {}
        for r in sky:
            by_m[dates[r[1]][:7]] = by_m.get(dates[r[1]][:7], 0) + 1
        print("  by month: " + ", ".join(f"{m} {n}" for m, n in sorted(by_m.items())))
        print("  brightest: " + "; ".join(f"{dates[r[1]]} {table[r[0]][1]} {r[2]:,}" for r in sorted(sky, key=lambda r: -r[2])[:8]))

    # V3: readers on the move (the five in the Views menu)
    if "travellers" in se:
        print("\nReaders on the move (monthly places; spread = mean km from their own centre):")
        for t in se["travellers"][:5]:
            ms = "; ".join(f"{m[0][5:]} {m[5][0][0]} {pct(m[5][0][1])}" for m in t["months"] if len(m) > 5 and m[5])
            print(f"  {t['name']}: spread {t['spread_km']:,} km, widest {t['span_km']:,} km, {len(t['months'])} months: {ms}")


if __name__ == "__main__":
    main()
