#!/usr/bin/env python3
"""Thought Balloons: hourly page views of each big language edition, for the
daily-loop view (one balloon per language swelling and shrinking as its readers
wake and sleep).

Source: Wikimedia REST API, aggregate pageviews, agent=user, hourly (UTC):
  https://wikimedia.org/api/rest_v1/metrics/pageviews/aggregate/{project}/all-access/user/hourly/{start}/{end}
That API rate-limits this machine hard, so calls are slow and honor Retry-After.

Usage: python3 -I hourly.py --out FILE --start 2026121100 --end 2026121723
"""
import argparse, json, sys, time
import urllib.request, urllib.error

UA = "PublicDataCartoon/0.1 (data-visualization research) python-urllib"
LANGS = "en ja de fr es it zh ru pt pl nl ar fa id ko tr vi uk he sv th cs hu".split()


def get(url):
    for attempt in range(12):
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code == 429:
                wait = int(e.headers.get("retry-after") or 10)
                time.sleep(min(90, wait + 2))
                continue
            if e.code == 404:
                return None
            time.sleep(5)
        except Exception:  # noqa: BLE001
            time.sleep(5)
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--start", required=True)
    ap.add_argument("--end", required=True)
    a = ap.parse_args()
    out = {"start": a.start, "end": a.end, "langs": {}}
    for lang in LANGS:
        url = (f"https://wikimedia.org/api/rest_v1/metrics/pageviews/aggregate/{lang}.wikipedia/"
               f"all-access/user/hourly/{a.start}/{a.end}")
        d = get(url)
        if d and d.get("items"):
            out["langs"][lang] = [[it["timestamp"][:10], it["views"]] for it in d["items"]]
            print(lang, len(out["langs"][lang]), flush=True)
        else:
            print(lang, "none", flush=True)
        time.sleep(3)
    with open(a.out, "w") as f:
        json.dump(out, f, separators=(",", ":"))


if __name__ == "__main__":
    sys.exit(main())
