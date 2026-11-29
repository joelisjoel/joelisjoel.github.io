"""Round 2 scores: about 10% less intense, no rave hats, organic instruments
(plucked strings, Rhodes, marimba, bowed strings, brushes, hand percussion),
humanized timing and velocity. Nothing repeats unchanged."""
import numpy as np, soundfile as sf, subprocess, imageio_ffmpeg
from synth import SR, Mix, pingpong
from organic import *

FF = imageio_ffmpeg.get_ffmpeg_exe()

def write(name, mx, wet, seconds=1.6, damp=6500, drive=0.9):
    mx.L, mx.R = room(mx.L, mx.R, wet, seconds, damp)
    y = mx.master(drive); sf.write(f'{name}.wav', y, SR)
    subprocess.run([FF, '-hide_banner', '-loglevel', 'error', '-y', '-i', f'{name}.wav', '-af', 'loudnorm=I=-16:TP=-1.5', '-ar', '48000', '-c:a', 'libmp3lame', '-b:a', '160k', f'music2-{name}.mp3'], check=True)

# ------------------------------------------------------------- M1b ----------
def m1():
    bpm = 116; b = 60 / bpm; bar = 4 * b; bars = 24
    mx = Mix(bars * bar + 3)
    prog = ([(45, [57, 60, 64, 71]), (41, [53, 57, 60, 64]), (40, [52, 55, 60, 64]), (43, [55, 59, 62, 64])] * 3
            + [(38, [50, 53, 57, 60, 64]), (36, [48, 57, 60, 64]), (41, [53, 57, 60, 64]), (40, [52, 57, 59, 64]),
               (38, [50, 53, 57, 60, 64]), (36, [48, 57, 60, 64]), (46, [50, 53, 57, 62]), (40, [52, 56, 59, 62])]
            + [(41, [53, 57, 60, 64]), (43, [55, 59, 62, 67]), (45, [57, 60, 64, 71]), (45, [57, 60, 64, 71])])
    for k, (root, ch) in enumerate(prog):
        t0 = k * bar; sec = 0 if k < 4 else 1 if k < 12 else 2 if k < 20 else 3
        # muted guitar arpeggio: the rhythm and note order change every bar
        steps = 16; mask = R.random(steps) < (0.45 if sec == 0 else 0.7); mask[0] = True
        if k == 19: mask[8:] = False
        order = R.permutation(len(ch))
        for s in range(steps):
            if not mask[s]: continue
            m = ch[order[s % len(ch)]] + (12 if R.random() < 0.15 else 0)
            mx.add(ks(m, 0.35, bright=0.32, damp=0.985), t0 + s * b / 4 + H(0.006), V(0.16 if s % 4 else 0.22), pan=0.3)
        # upright bass: roots with a passing note on beat 4 now and then
        if sec >= 1:
            for q, (m, d) in enumerate([(root, 0.9), (root, 0.45), (root + 7, 0.9), (root + (2 if R.random() < 0.5 else -1), 0.45)]):
                if k == 19 and q >= 2: break
                if q == 1 and R.random() < 0.5: continue
                mx.add(ks(m - 12, d * b * 2, bright=0.18, damp=0.994, pick=0.3, body=False), t0 + q * b + H(0.008), V(0.55), pan=-0.05)
        # Rhodes comping: different rhythm each bar
        hits = sorted(R.choice([0, 1.5, 2, 2.5, 3, 3.5], size=2 + (sec >= 1), replace=False).tolist() + [0])
        for h in hits:
            if k == 19 and h >= 2: continue
            for m in ch: mx.add(rhodes(m, 1.6 if h == 0 else 0.9, V(0.5 if h == 0 else 0.38)), t0 + h * b + H(0.01), 0.13, pan=-0.2)
        # drums: soft kick, rim then brush on the backbeat, a quiet shaker (no open hats)
        if sec >= 1:
            for q in (0, 2):
                if k == 19 and q == 2: break
                mx.add(soft_kick(V(0.75)), t0 + q * b + H(0.004), 0.75)
            if R.random() < 0.35 and k != 19: mx.add(soft_kick(0.5), t0 + 2.5 * b + H(0.004), 0.6)
            for q in (1, 3):
                if k == 19 and q == 3: break
                mx.add(rim(V(0.6)) if sec == 1 else brush(V(0.7)), t0 + q * b + H(0.006), 0.6)
            for e in range(8):
                if k == 19 and e >= 4: break
                mx.add(shaker2(V(0.45 if e % 2 else 0.3)), t0 + e * b / 2 + H(0.008), 0.55, pan=0.35)
            if R.random() < 0.3: mx.add(conga(52 + R.integers(0, 5), V(0.5)), t0 + R.choice([1.5, 3.5]) * b + H(), 0.6, pan=-0.4)
        # marimba counter-melody that develops (sections 2 and 3)
        if sec >= 2:
            motif = [0, 3, 7, 10] if k % 2 == 0 else [12, 10, 7, 5]
            shift = [0, 2, -2, 5][k % 4] + (ch[0] - 57)
            for j, iv in enumerate(motif):
                mx.add(marimba(69 + iv + shift - (12 if sec == 3 else 0), 1.0, V(0.5)), t0 + (j * 3 + k % 3) * b / 4 + (2 * b if k % 2 else 0) + H(0.008), 0.32, pan=0.15)
        if k >= 20:
            mx.add(bowed(ch[:3], bar + 0.8, 2200, att=0.9), t0, 0.22 * min(1, (k - 19) / 2))
    write('m1', mx, 0.2)

# ------------------------------------------------------------- M2b ----------
def m2():
    bpm = 76; b = 60 / bpm; bar = 4 * b; bars = 13
    mx = Mix(bars * bar + 5)
    prog = [(35, [47, 54, 59, 62], [66, 69, 71]), (31, [43, 50, 55, 59], [67, 71, 74]), (38, [50, 57, 62, 66], [69, 74, 73]), (33, [45, 52, 57, 61], [69, 73, 76]),
            (35, [47, 54, 59, 62], [74, 71, 69]), (31, [43, 50, 55, 59], [71, 67, 66]), (42, [42, 50, 54, 57], [69, 66, 62]), (37, [37, 45, 52, 57], [64, 69, 73]),
            (40, [40, 47, 52, 55], [67, 71, 76]), (31, [43, 50, 55, 59], [74, 71, 78]), (38, [50, 57, 62, 66], [78, 76, 74]), (33, [45, 52, 57, 61], [73, 76, 81]),
            (35, [47, 54, 59, 61, 62], [66])]
    pats = [[0, 1, 2, 3, 2, 1, 2, 3], [0, 2, 1, 3, 2, 3, 1, 2], [0, 1, 3, 2, 1, 2, 3, 1], [0, 2, 3, 1, 3, 2, 1, 3]]
    for k, (root, lh, pool) in enumerate(prog):
        t0 = k * bar; last = k == bars - 1
        for e, idx in enumerate(pats[(k * 3 + k // 4) % 4]):
            if last and e > 0: break
            mx.add(piano2(lh[idx % len(lh)], 3.4 if e == 0 else 2.2, V(0.5 + 0.08 * (e == 0), 0.08)), t0 + e * b / 2 + H(0.01), 0.9, pan=-0.15)
        mx.add(piano2(root, 4.5, 0.55), t0 + H(0.006), 0.6, pan=-0.3)
        if k >= 4:
            slots = [0, 1.5, 2.5] if k % 2 == 0 else [0.5, 2, 3]
            for j, s in enumerate(slots[: len(pool)]):
                if last and j > 0: break
                mx.add(piano2(pool[j] + (12 if k >= 8 and j == 2 else 0), 3.0, V(0.6, 0.08)), t0 + s * b + H(0.014), 0.75, pan=0.2)
        if 3 <= k < 11:    # cello pizzicato for gentle forward motion
            for q in (0, 2):
                mx.add(ks(root + 12, 0.8, bright=0.25, damp=0.992, pick=0.2, body=True), t0 + q * b + H(0.01), V(0.3), pan=-0.4)
        if k >= 2:
            mx.add(bowed([root + 12], bar + 1.4, 1400, att=1.4, rel=1.4, vib=0.005), t0, 0.32 * min(1, (k - 1) / 3), pan=-0.35)
        if k >= 7:
            mx.add(bowed([lh[1] + 24, lh[3] + 12], bar + 1.6, 3000, att=1.8, rel=1.8, vib=0.006), t0, 0.2 * min(1, (k - 6) / 2), pan=0.35)
    write('m2', mx, 0.34, seconds=2.6, damp=5200)

# ------------------------------------------------------------- M3b ----------
def m3():
    bpm = 116; b = 60 / bpm; bar = 4 * b; bars = 24
    mx = Mix(bars * bar + 3)
    chords = [(38, [50, 54, 57, 62, 66]), (45, [45, 52, 57, 61, 64]), (47, [47, 54, 59, 62, 66]), (43, [43, 50, 55, 59, 62])]   # D A Bm G
    hook = [(0, 78, 1), (1, 81, 1), (2, 83, 2), (4, 81, 1), (5, 78, 1), (6, 76, 2), (8, 74, 1.5), (10, 76, 1), (11, 78, 1), (12, 81, 3), (15, 78, 1)]
    strum_pat = [(0, 'd', 1.0), (1, 'd', 0.6), (1.5, 'u', 0.45), (2.5, 'u', 0.5), (3, 'd', 0.7), (3.5, 'u', 0.45)]
    for k in range(bars):
        t0 = k * bar; root, ch = chords[k % 4]
        sec = 0 if k < 4 else 1 if k < 8 else 2 if k < 16 else 3 if k < 20 else 4
        full = sec in (2, 4)
        # acoustic guitar strums (strings staggered like a real strum)
        if sec != 3:
            for (beat, d, v) in strum_pat:
                if sec == 0 and beat not in (0, 2.5): continue
                notes = ch if d == 'd' else ch[::-1]
                for i, m in enumerate(notes):
                    mx.add(ks(m, 0.9 * b * 2, bright=0.45, damp=0.993), t0 + beat * b + i * 0.011 + H(0.005), V(v * 0.11), pan=-0.3 + 0.1 * i)
        # marimba ostinato in 8ths
        if sec >= 1:
            arp = [ch[1] + 12, ch[2] + 12, ch[3] + 12, ch[2] + 12]
            for e in range(8):
                mx.add(marimba(arp[(e + k) % 4] + (12 if e == 6 and full else 0), 0.8, V(0.45 if e % 2 else 0.55)), t0 + e * b / 2 + H(0.006), 0.24, pan=0.35)
        # piano on the downbeats, alone in the breakdown
        for q in ((0, 2) if sec != 3 else (0, 1.5, 2, 3)):
            for m in ch[1:4]: mx.add(piano2(m + 12, 1.8, V(0.5)), t0 + q * b + H(0.01), 0.42, pan=0.1)
        # drums: light kick, brush backbeat, tambourine 8ths (no hats)
        if sec in (1, 2, 4) or (sec == 3 and k == 19):
            for q in range(4):
                if sec == 1 and q % 2: continue
                mx.add(soft_kick(V(0.7)), t0 + q * b + H(0.004), 0.7)
            for q in (1, 3): mx.add(brush(V(0.8)), t0 + q * b + H(0.006), 0.7)
            if full:
                for e in range(8): mx.add(tamb(V(0.5 if e % 2 else 0.35)), t0 + e * b / 2 + H(0.006), 0.6, pan=0.4)
        if k in (7, 19):                                                   # conga fill into the lift
            for i in range(8): mx.add(conga(50 + (i % 3) * 3, V(0.4 + 0.05 * i)), t0 + 2 * b + i * b / 4 + H(0.005), 0.7, pan=-0.3)
        if full or sec == 3:
            mx.add(bowed(ch[1:4], bar + 0.6, 2800, att=0.5), t0, 0.16 if full else 0.22)
        # the hook on a flute, lifted with strings on the final section
        if full and k % 4 == 0:
            for (s, m, d) in hook:
                tt = t0 + s * b / 2 + H(0.008)
                fl = flute(m + (12 if sec == 4 else 0) - 12, d * b / 2 + 0.15, V(0.7, 0.06))
                mx.add(fl, tt, 0.5, pan=0.05)
                dl, dr = pingpong(fl, b * 0.75, 0.3, 0.18); mx.addst(dl, dr, tt, 0.5)
    write('m3', mx, 0.2)

for f in (m1, m2, m3): f(); print('done', f.__name__)
