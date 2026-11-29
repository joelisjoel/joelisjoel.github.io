"""Tiny numpy/scipy synth for the music candidates: oscillators, envelopes,
filters, drums, piano, reverb, sidechain. Everything is generated; no samples."""
import numpy as np
from scipy import signal

SR = 48000
rng = np.random.default_rng(11)

def midi(m): return 440.0 * 2 ** ((np.asarray(m, float) - 69) / 12)

def polyblep_saw(f, n, phase0=0.0):
    f = np.broadcast_to(np.asarray(f, float), (n,))
    dt = f / SR
    ph = (phase0 + np.cumsum(dt)) % 1.0
    y = 2 * ph - 1
    m = ph < dt; t = ph[m] / dt[m]; y[m] -= t + t - t * t - 1
    m = ph > 1 - dt; t = (ph[m] - 1) / dt[m]; y[m] -= t * t + t + t + 1
    return y

def sine(f, n, phase0=0.0):
    f = np.broadcast_to(np.asarray(f, float), (n,))
    return np.sin(2 * np.pi * (phase0 + np.cumsum(f) / SR))

def adsr(n, a, d, s, r, hold=None):
    t = np.arange(n) / SR
    hold = (n / SR - r) if hold is None else hold
    e = np.where(t < a, t / max(a, 1e-4), s + (1 - s) * np.exp(-(t - a) / max(d, 1e-4)))
    rel = t > hold
    e[rel] *= np.exp(-(t[rel] - hold) / max(r / 4, 1e-4))
    return e

def lp(x, fc, order=2):
    sos = signal.butter(order, min(fc, SR * 0.45), 'low', fs=SR, output='sos'); return signal.sosfilt(sos, x)
def hp(x, fc, order=2):
    sos = signal.butter(order, fc, 'high', fs=SR, output='sos'); return signal.sosfilt(sos, x)
def bp(x, lo, hi, order=2):
    sos = signal.butter(order, [lo, min(hi, SR * 0.45)], 'band', fs=SR, output='sos'); return signal.sosfilt(sos, x)

def sweep_lp(x, fc_curve, block=1024):
    """Lowpass with a cutoff that moves (fc_curve: array of len(x) or callable of time)."""
    y = np.empty_like(x); zi = None
    for i in range(0, len(x), block):
        fc = float(np.clip(fc_curve[min(i + block // 2, len(x) - 1)], 40, SR * 0.45))
        sos = signal.butter(2, fc, 'low', fs=SR, output='sos')
        if zi is None: zi = signal.sosfilt_zi(sos) * 0
        y[i:i + block], zi = signal.sosfilt(sos, x[i:i + block], zi=zi)
    return y

# ---- drums -----------------------------------------------------------------
def kick(punch=1.0, length=0.42):
    n = int(length * SR); t = np.arange(n) / SR
    f = 42 + 120 * np.exp(-t * 32)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 7.5)
    click = hp(rng.standard_normal(n), 2000) * np.exp(-t * 400) * 0.25 * punch
    return np.tanh(1.4 * (body + click)) * 0.9

def snare(tone=190, length=0.28, bright=1.0):
    n = int(length * SR); t = np.arange(n) / SR
    noise = bp(rng.standard_normal(n), 1200, 9000) * np.exp(-t * 18) * 0.6 * bright
    body = np.sin(2 * np.pi * tone * t) * np.exp(-t * 28) * 0.5
    return noise + body

def clap(length=0.3):
    n = int(length * SR); t = np.arange(n) / SR
    env = np.zeros(n)
    for k, d in enumerate([0, 0.011, 0.022, 0.034]):
        m = t >= d; env[m] += np.exp(-(t[m] - d) * (60 if k < 3 else 14)) * (0.7 if k < 3 else 1)
    return bp(rng.standard_normal(n), 900, 7000) * env * 0.5

def hat(open_=False, bright=1.0):
    n = int((0.22 if open_ else 0.06) * SR); t = np.arange(n) / SR
    x = hp(rng.standard_normal(n), 7000 * bright, 4)
    return x * np.exp(-t * (14 if open_ else 70)) * 0.25

def shaker(length=0.09):
    n = int(length * SR); t = np.arange(n) / SR
    return bp(rng.standard_normal(n), 4000, 12000) * np.sin(np.pi * np.minimum(1, t / length)) * 0.18

def riser(length, top=9000):
    n = int(length * SR); t = np.arange(n) / SR
    x = rng.standard_normal(n)
    y = sweep_lp(x, 300 + (top - 300) * (t / length) ** 2)
    return y * (t / length) ** 2 * 0.35

def crash(length=2.5):
    n = int(length * SR); t = np.arange(n) / SR
    return hp(rng.standard_normal(n), 5000) * np.exp(-t * 2.2) * 0.22

# ---- tonal ------------------------------------------------------------------
def supersaw(m, n, voices=7, detune=0.18, phase_seed=0):
    f0 = midi(m); out = np.zeros(n)
    r = np.random.default_rng(phase_seed)
    for k in range(voices):
        cents = (k - (voices - 1) / 2) / ((voices - 1) / 2) * detune * 100
        out += polyblep_saw(f0 * 2 ** (cents / 1200), n, r.random())
    return out / voices

def pad(ms, n, cutoff=1800, att=0.8, rel=1.2, detune=0.12, seed=0):
    x = sum(supersaw(m, n, 5, detune, seed + i) for i, m in enumerate(ms)) / max(1, len(ms))
    return lp(x, cutoff) * adsr(n, att, 1.0, 0.85, rel)

def pluck(m, n, bright=3000, decay=0.25):
    x = polyblep_saw(midi(m), n) * 0.6 + polyblep_saw(midi(m) * 1.003, n) * 0.4
    t = np.arange(n) / SR
    y = sweep_lp(x, 200 + bright * np.exp(-t / (decay * 0.6)), block=256)
    return y * np.exp(-t / decay)

def bass(m, n, cutoff=600, sub=0.6):
    x = polyblep_saw(midi(m), n) * 0.5 + sine(midi(m), n) * sub
    return lp(x, cutoff) * adsr(n, 0.005, 0.15, 0.7, 0.05)

def piano(m, n, vel=0.7, felt=0.6):
    """Additive piano: inharmonic partials, per-partial decay, soft (felt) hammer."""
    f0 = float(midi(m)); t = np.arange(n) / SR; B = 0.0004
    y = np.zeros(n)
    for k in range(1, 14):
        fk = k * f0 * np.sqrt(1 + B * k * k)
        if fk > SR * 0.45: break
        amp = (1 / k ** (1.4 + felt)) * (1 + 0.3 * np.sin(k * 1.7))
        dec = 2.8 * (220 / f0) ** 0.35 / (1 + 0.35 * k)
        y += amp * np.sin(2 * np.pi * fk * t + k) * np.exp(-t / dec)
    att = np.minimum(1, t / 0.004)
    ham = lp(rng.standard_normal(n), 1500) * np.exp(-t * 90) * 0.04
    return (y * att + ham) * vel * 0.5

def strings(ms, n, cutoff=2200, att=1.6, rel=2.0):
    x = sum(polyblep_saw(midi(m) * (1 + 0.004 * np.sin(2 * np.pi * (5.2 + i * 0.3) * np.arange(n) / SR)), n, i * 0.21) for i, m in enumerate(ms))
    x = lp(x / max(1, len(ms)), cutoff, 2)
    return x * adsr(n, att, 1.5, 0.9, rel)

# ---- space / mix -------------------------------------------------------------
def reverb_ir(seconds=2.4, damp=5000, seed=3):
    r = np.random.default_rng(seed); n = int(seconds * SR); t = np.arange(n) / SR
    irL = lp(r.standard_normal(n), damp) * np.exp(-t * 3.2 / seconds * 2.2)
    irR = lp(r.standard_normal(n), damp) * np.exp(-t * 3.2 / seconds * 2.2)
    irL[: int(0.012 * SR)] = 0; irR[: int(0.017 * SR)] = 0
    return irL / np.abs(irL).sum() * 30, irR / np.abs(irR).sum() * 30

def reverb(L, R, wet=0.25, seconds=2.4, damp=5000):
    irL, irR = reverb_ir(seconds, damp)
    m = (L + R) / 2
    wl = signal.fftconvolve(m, irL)[: len(L)]; wr = signal.fftconvolve(m, irR)[: len(R)]
    return L + wet * wl, R + wet * wr

def pingpong(x, delay, fb=0.35, mix=0.25, n_taps=6):
    L = np.zeros_like(x); R = np.zeros_like(x); d = int(delay * SR)
    for k in range(1, n_taps + 1):
        g = mix * fb ** (k - 1)
        if d * k >= len(x): break
        tgt = L if k % 2 else R
        tgt[d * k:] += x[: len(x) - d * k] * g
    return L, R

class Mix:
    def __init__(self, seconds):
        self.n = int(seconds * SR); self.L = np.zeros(self.n); self.R = np.zeros(self.n)
        self.bus = {}
    def add(self, x, t0, gain=1.0, pan=0.0, bus=None):
        i = int(t0 * SR)
        if i >= self.n: return
        if i < 0: x = x[-i:]; i = 0
        x = x[: self.n - i] * gain
        gl, gr = np.cos((pan + 1) * np.pi / 4) * np.sqrt(2), np.sin((pan + 1) * np.pi / 4) * np.sqrt(2)
        if bus:
            b = self.bus.setdefault(bus, [np.zeros(self.n), np.zeros(self.n)])
            b[0][i:i + len(x)] += x * gl; b[1][i:i + len(x)] += x * gr
        else:
            self.L[i:i + len(x)] += x * gl; self.R[i:i + len(x)] += x * gr
    def addst(self, L, R, t0=0, gain=1.0):
        i = int(t0 * SR); n = min(len(L), self.n - i)
        self.L[i:i + n] += L[:n] * gain; self.R[i:i + n] += R[:n] * gain
    def sidechain(self, bus, kick_times, depth=0.6, release=0.22):
        env = np.ones(self.n); t = np.arange(int(release * 3 * SR)) / SR
        shape = 1 - depth * np.exp(-t / release * 2.5)
        for kt in kick_times:
            i = int(kt * SR); n = min(len(shape), self.n - i)
            if n > 0: env[i:i + n] = np.minimum(env[i:i + n], shape[:n])
        b = self.bus[bus]; b[0] *= env; b[1] *= env
    def flush(self, bus, gain=1.0):
        b = self.bus.pop(bus); self.L += b[0] * gain; self.R += b[1] * gain
    def master(self, drive=1.1):
        L, R = np.tanh(self.L * drive) / drive, np.tanh(self.R * drive) / drive
        pk = max(np.abs(L).max(), np.abs(R).max(), 1e-9)
        return np.stack([L, R], 1) / pk * 0.89
