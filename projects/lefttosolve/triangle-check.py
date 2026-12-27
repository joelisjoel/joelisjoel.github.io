#!/usr/bin/env python3
"""Our own test of the triangle formula (OEIS A400474) for n = 3..1000. Run it with python3 (needs numpy, takes about 2 s).

a(n) is the most points P that any triangle ABC can hold strictly inside it, where the angles BPC, CPA and APB are
pairwise different whole multiples of 180/n degrees. The formula: a(n) = (n^2 - 4n + c)/3, c = 6, -3, 4, 3, 0, -5
for n mod 6 = 0..5.

Why a finite count covers every triangle. Measure angles in steps of 180/n, so the triangle's angles A + B + C = n and
P's angles i + j + k = 2n. There is exactly one P inside for each i, j, k < n with i > A, j > B, k > C, and none
otherwise. Since i, j and k are whole numbers, only the whole parts p, q, r of A, B, C matter. They add up to n - 2,
n - 1 or n, and smaller whole parts only let more points in, so the best triangle has p + q + r = n - 2
(A = p + 2/3 and so on is such a triangle). So a(n) is the largest count over all p + q + r = n - 2, and every one is tried.

Counting. With x = n - i, y = n - j, z = n - k: x + y + z = n, 1 <= x <= n-1-p, 1 <= y <= n-1-q, 1 <= z <= n-1-r, all
different. `fast` counts those by inclusion-exclusion; `slow` lists them one by one. They must agree on every
p, q, r for n up to 40, before `fast` is used up to 1000.
"""
import sys, time
import numpy as np

C = [6, -3, 4, 3, 0, -5]
def formula(n):
    v = n * n - 4 * n + C[n % 6]
    assert v % 3 == 0
    return v // 3

def fast(n, p, q, r):
    """points for whole parts p, q, r (arrays), by inclusion-exclusion"""
    cap = [n - 1 - p, n - 1 - q, n - 1 - r]
    pairs = lambda m: np.where(m >= 0, (m + 1) * (m + 2) // 2, 0)          # triples >= 0 adding up to m
    m = n - 3
    tot = pairs(np.full_like(p, m))
    for a in cap: tot = tot - pairs(m - a)
    for a, b in ((0, 1), (0, 2), (1, 2)): tot = tot + pairs(m - cap[a] - cap[b])
    tot = tot - pairs(m - cap[0] - cap[1] - cap[2])
    for a, b, c in ((0, 1, 2), (0, 2, 1), (1, 2, 0)):                         # two equal: t, t, n - 2t
        lo = np.maximum(1, -((cap[c] - n) // 2)); hi = np.minimum(np.minimum(cap[a], cap[b]), (n - 1) // 2)
        tot = tot - np.maximum(0, hi - lo + 1)
    if n % 3 == 0:                                                            # all equal: taken off three times, counted once
        t = n // 3
        tot = tot + 2 * ((t <= cap[0]) & (t <= cap[1]) & (t <= cap[2]))
    return tot

def slow(n, p, q, r):
    return sum(1 for i in range(p + 1, n) for j in range(q + 1, n)
               for k in (2 * n - i - j,) if r < k < n and i != j and j != k and i != k)

def splits(n):
    """every p <= q <= r with p + q + r = n - 2 (the count doesn't depend on their order)"""
    s = n - 2
    p, q = np.meshgrid(np.arange(s // 3 + 1), np.arange(s // 2 + 1), indexing='ij')
    r = s - p - q; ok = (p <= q) & (q <= r)
    return p[ok].astype(np.int64), q[ok].astype(np.int64), r[ok].astype(np.int64)

t0 = time.time(); checked = 0
for n in range(3, 41):
    P = splits(n)
    for p, q, r, f in zip(*(x.tolist() for x in P), fast(n, *P).tolist()):
        assert slow(n, p, q, r) == f, (n, p, q, r); checked += 1
print(f'the two ways of counting agree on all {checked:,} splits for n = 3..40')
bad, tried = [], 0
for n in range(3, 1001):
    P = splits(n); best = int(fast(n, *P).max()); tried += len(P[0])
    if best != formula(n): bad.append((n, best, formula(n)))
    if n in (3, 4, 5, 6, 12, 100, 999, 1000): print(f'n = {n}: the most is {best:,}; the formula says {formula(n):,}')
print(f'n = 3..1000: {998 - len(bad)} of 998 match the formula ({tried:,} splits tried)')
print('mismatches:', bad or 'none')
print(f'{time.time() - t0:.1f} s', file=sys.stderr)
sys.exit(bool(bad))
