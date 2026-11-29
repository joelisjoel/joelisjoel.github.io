"""Three music candidates (~47 s previews), all synthesized here.
M1 refined pulse: the current electronic pulse, but nothing repeats unchanged.
M2 felt piano & strings: neo-classical, slow, no drums (my pick of a style).
M3 upbeat synth inspirational: major key, four on the floor, supersaws, hook."""
import numpy as np, soundfile as sf, subprocess, json, imageio_ffmpeg
from synth import *

FF = imageio_ffmpeg.get_ffmpeg_exe()
R = np.random.default_rng(5)

def write(name, mix, wet, rv=2.4, damp=5000):
    L, Rr = reverb(mix.L, mix.R, wet, rv, damp); mix.L, mix.R = L, Rr
    y = mix.master(); sf.write(f'{name}.wav', y, SR)
    subprocess.run([FF, '-hide_banner', '-loglevel', 'error', '-y', '-i', f'{name}.wav', '-af', 'loudnorm=I=-16:TP=-1.5', '-ar', '48000', '-c:a', 'aac', '-b:a', '160k', f'music-{name}.m4a'], check=True)

# ---------------------------------------------------------------- M1 --------
def m1():
    bpm = 120; b = 60 / bpm; bar = 4 * b; bars = 24
    mx = Mix(bars * bar + 3)
    prog = ([('Am9', 45, [57, 60, 64, 71]), ('Fmaj7', 41, [53, 57, 60, 64]), ('C/E', 40, [52, 55, 60, 64]), ('G6', 43, [55, 59, 62, 64])] * 3
            + [('Dm9', 38, [50, 53, 57, 60, 64]), ('Am/C', 36, [48, 57, 60, 64]), ('Fmaj7', 41, [53, 57, 60, 64]), ('Esus4', 40, [52, 57, 59, 64]),
               ('Dm9', 38, [50, 53, 57, 60, 64]), ('Am/C', 36, [48, 57, 60, 64]), ('Bbmaj7', 46, [50, 53, 57, 62]), ('E7', 40, [52, 56, 59, 62])]
            + [('Fmaj7', 41, [53, 57, 60, 64]), ('G', 43, [55, 59, 62, 67]), ('Am9', 45, [57, 60, 64, 71]), ('Am9', 45, [57, 60, 64, 71])])
    kicks = []
    for k, (nm, root, ch) in enumerate(prog):
        t0 = k * bar; sec = 0 if k < 4 else 1 if k < 12 else 2 if k < 20 else 3
        # pad: evolving cutoff, voicing spread varies
        cut = 700 + 2600 * min(1, k / 18) + 300 * np.sin(k * 0.7)
        mx.add(pad(ch, int(bar * SR) + int(0.6 * SR), cut, att=0.25 if sec else 1.2, rel=0.6, seed=k), t0, 0.32, bus='pad')
        # bass: 16ths, a different rhythmic mask every bar (never the same bar twice)
        mask = R.random(16) < (0.35 if sec == 0 else 0.62 + 0.08 * sec)
        mask[0] = True
        if k == 19: mask[8:] = False                                   # drop-out before the lift
        notes = [root, root + 12, root + 7, root + 12, root + 3 if 'm' in nm else root + 4]
        for s in range(16):
            if not mask[s]: continue
            m = notes[(s * 3 + k) % len(notes)] if R.random() < 0.7 else root
            mx.add(bass(m, int(b / 4 * 0.9 * SR), 380 + 900 * min(1, k / 14) + 400 * (s % 4 == 2), sub=0.5), t0 + s * b / 4, 0.42 * (1.0 if s % 4 == 0 else 0.75), bus='pad')
        if sec >= 1:
            for q in range(4):
                if k == 19 and q >= 2: break
                tk = t0 + q * b; kicks.append(tk)
                mx.add(kick(punch=0.8 + 0.2 * (q == 0)), tk, 0.8)
            for e in range(8):                                         # hats, humanized; open hats move around
                if k == 19 and e >= 4: break
                op = (e % 2 == 1) and R.random() < (0.12 + 0.05 * sec)
                mx.add(hat(op, bright=0.9 + 0.2 * R.random()), t0 + e * b / 2 + R.normal(0, 0.004), (0.35 if e % 2 else 0.18) * (0.8 + 0.4 * R.random()), pan=R.uniform(-0.3, 0.3))
        if sec >= 2:
            for q in (1, 3):
                if k == 19 and q == 3: break
                mx.add(clap(), t0 + q * b + R.normal(0, 0.003), 0.5)
        # counter-melody: a 4-note motif that develops (transposed, inverted, rhythm shifted)
        if sec >= 2:
            motif = np.array([0, 3, 7, 10]) if k % 2 == 0 else np.array([12, 10, 7, 3])
            shift = [0, 2, -2, 5][k % 4]
            for j, iv in enumerate(motif):
                tt = t0 + (j * 3 + (k % 3)) * b / 4 + (b * 2 if k % 2 else 0)
                m = 69 + iv + shift - (12 if sec == 3 else 0) + (0 if nm.startswith('A') else (root - 45) % 12 - 12 * ((root - 45) % 12 > 6))
                pl = pluck(m, int(0.5 * SR), 2400 + 300 * j, 0.22)
                mx.add(pl, tt, 0.18, pan=-0.2)
                dl, dr = pingpong(pl, b * 0.75, 0.4, 0.3); mx.addst(dl, dr, tt, 0.18)
        if k in (11, 19): mx.add(riser(bar * (0.5 if k == 19 else 1)), t0 + (bar * 0.5 if k == 19 else 0), 0.5)
        if k in (4, 12, 20): mx.add(crash(), t0, 0.5)
    mx.sidechain('pad', kicks, depth=0.45, release=0.16); mx.flush('pad')
    write('m1', mx, 0.22)

# ---------------------------------------------------------------- M2 --------
def m2():
    bpm = 72; b = 60 / bpm; bar = 4 * b; bars = 14
    mx = Mix(bars * bar + 5)
    # B minor: (root, chord tones for the left hand, right-hand pool)
    prog = [(35, [47, 54, 59, 62], [66, 69, 71]), (31, [43, 50, 55, 59], [67, 71, 74]), (38, [50, 57, 62, 66], [69, 74, 73]), (33, [45, 52, 57, 61], [69, 73, 76]),
            (35, [47, 54, 59, 62], [74, 71, 69]), (31, [43, 50, 55, 59], [71, 67, 66]), (42, [42, 50, 54, 57], [69, 66, 62]), (37, [37, 45, 52, 57], [64, 69, 73]),
            (40, [40, 47, 52, 55], [67, 71, 76]), (31, [43, 50, 55, 59], [74, 71, 78]), (38, [50, 57, 62, 66], [78, 76, 74]), (33, [45, 52, 57, 61], [73, 76, 81]),
            (35, [47, 54, 59, 61, 62], [73, 74, 71]), (35, [47, 54, 59, 61, 62], [66])]
    lh_patterns = [[0, 1, 2, 3, 2, 1, 2, 3], [0, 2, 1, 3, 2, 3, 1, 2], [0, 1, 3, 2, 1, 2, 3, 1], [0, 2, 3, 1, 3, 2, 1, 3]]
    for k, (root, lh, pool) in enumerate(prog):
        t0 = k * bar
        pat = lh_patterns[(k * 3 + k // 4) % 4]
        for e, idx in enumerate(pat):                                   # left hand: broken chord in 8ths, rubato
            if k == 13 and e > 0: break
            vel = 0.42 + 0.12 * (e == 0) + 0.06 * R.random()
            mx.add(piano(lh[idx % len(lh)], int((3.5 if e == 0 else 2.2) * SR), vel), t0 + e * b / 2 + R.normal(0, 0.008), 0.9, pan=-0.15)
        mx.add(piano(root, int(4 * SR), 0.5), t0, 0.7, pan=-0.3)            # bass note
        if k >= 4:                                                         # right hand: a sparse line that never repeats
            slots = [0, 1.5, 2.5] if k % 2 == 0 else [0.5, 2, 3]
            for j, s in enumerate(slots[: len(pool)]):
                if k == 13 and j > 0: break
                mx.add(piano(pool[j] + (12 if k >= 8 and j == 2 else 0), int(3.2 * SR), 0.55 + 0.1 * (j == 0)), t0 + s * b + R.normal(0, 0.01), 0.75, pan=0.2)
        if k >= 2:                                                         # cello line, then violins
            mx.add(strings([root + 12], int(bar * SR) + int(1.5 * SR), 900, att=1.8, rel=1.5), t0, 0.14 * min(1, (k - 1) / 3), pan=-0.35)
        if k >= 8:
            mx.add(strings([lh[1] + 24, lh[3] + 12], int(bar * SR) + int(1.8 * SR), 2600, att=2.2, rel=2.0), t0, 0.08 * min(1, (k - 7) / 2), pan=0.35)
    write('m2', mx, 0.38, rv=3.4, damp=4200)

# ---------------------------------------------------------------- M3 --------
def m3():
    bpm = 124; b = 60 / bpm; bar = 4 * b; bars = 24
    mx = Mix(bars * bar + 3)
    chords = [(38, [62, 66, 69, 74]), (45, [61, 64, 69, 73]), (47, [62, 66, 71, 74]), (43, [62, 67, 71, 74])]   # D A Bm G
    hook = [(0, 78, 1), (1, 81, 1), (2, 83, 2), (4, 81, 1), (5, 78, 1), (6, 76, 2), (8, 74, 1.5), (10, 76, 1), (11, 78, 1), (12, 81, 3), (15, 78, 1)]
    hook2 = [(0, 81, 1), (1, 83, 1), (2, 86, 2), (4, 85, 1), (5, 83, 1), (6, 81, 2), (8, 78, 1.5), (10, 81, 1), (11, 83, 1), (12, 86, 4)]
    kicks = []
    for k in range(bars):
        t0 = k * bar; root, ch = chords[k % 4]
        sec = 0 if k < 4 else 1 if k < 8 else 2 if k < 16 else 3 if k < 20 else 4
        drop = sec in (2, 4)
        # arp pluck 16ths, filter opening through the intro and build
        cut = 900 + 3500 * min(1, k / 8)
        for s in range(16):
            m = ch[[0, 1, 2, 3, 2, 1, 3, 2][s % 8]] + (12 if s % 8 in (3, 6) else 0)
            mx.add(pluck(m, int(0.3 * SR), cut, 0.16), t0 + s * b / 4, 0.12 if sec != 3 else 0.09, pan=0.25 if s % 2 else -0.25, bus='syn')
        # chords: soft pad first, supersaw stabs on the drops
        if drop:
            for q in range(4):
                stab = lp(supersaw(ch[0] - 12, int(b * 0.9 * SR), 7, 0.2, q) + sum(supersaw(m, int(b * 0.9 * SR), 7, 0.2, q + i) for i, m in enumerate(ch)) / 2, 5200)
                mx.add(stab * adsr(int(b * 0.9 * SR), 0.005, 0.25, 0.6, 0.1), t0 + q * b, 0.22, bus='syn')
        else:
            mx.add(pad(ch, int(bar * SR) + int(0.4 * SR), 1600 + 1200 * (sec == 3), att=0.6, rel=0.4, seed=k), t0, 0.35, bus='syn')
        # drums
        if sec in (1, 2, 4) or (sec == 3 and k >= 18):
            for q in range(4):
                if sec == 3 and k == 18: break
                kicks.append(t0 + q * b); mx.add(kick(1.0, 0.36), t0 + q * b, 0.85)
            if sec != 3:
                for q in (1, 3): mx.add(clap(), t0 + q * b, 0.55)
                for e in range(4): mx.add(hat(True, 1.1), t0 + e * b + b / 2, 0.3)
                for e in range(16): mx.add(shaker(), t0 + e * b / 4, 0.5 if e % 2 else 0.25)
        if drop or sec == 1:
            for e in range(8):                                             # offbeat bass
                mx.add(bass(root - (12 if root > 40 else 0), int(b / 2 * 0.85 * SR), 900, 0.7), t0 + e * b / 2 + (b / 4 if sec == 1 else 0), 0.55 if e % 2 else 0.35, bus='syn')
        if k == 7 or k == 19:                                              # snare roll + riser into the drops
            for r_ in range(16):
                mx.add(snare(210, 0.15, 0.8), t0 + bar * (r_ / 16), 0.12 + 0.3 * r_ / 16)
            mx.add(riser(bar, 11000), t0, 0.6)
        if k in (8, 20): mx.add(crash(3), t0, 0.6)
        # lead hook on the drops; a lifted variant on the final drop
        if drop and k % 4 == 0:
            for (s, m, d) in (hook if sec == 2 else hook2):
                if s * b / 2 >= 4 * bar: continue
                x = supersaw(m, int(d * b / 2 * SR + 0.1 * SR), 3, 0.08, s) * adsr(int(d * b / 2 * SR + 0.1 * SR), 0.01, 0.3, 0.7, 0.1)
                x = lp(x, 6000)
                mx.add(x, t0 + s * b / 2, 0.2, pan=0.05)
                dl, dr = pingpong(x, b * 0.75, 0.35, 0.22); mx.addst(dl, dr, t0 + s * b / 2, 0.2)
                if sec == 4: mx.add(x, t0 + s * b / 2, 0.08)
    mx.sidechain('syn', kicks, depth=0.65, release=0.18); mx.flush('syn')
    write('m3', mx, 0.2, rv=2.0)

for f in (m1, m2, m3): f(); print('done', f.__name__)
