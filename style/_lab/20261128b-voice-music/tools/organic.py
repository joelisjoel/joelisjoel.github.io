"""Organic-sounding instruments (physical/modal models) + humanization, on top of synth.py."""
import numpy as np
from scipy import signal
from synth import SR, midi, lp, hp, bp, adsr, sine, reverb, pingpong, Mix

R = np.random.default_rng(23)
H = lambda s=0.012: R.normal(0, s)          # timing jitter (seconds)
V = lambda v, s=0.12: max(0.05, v * (1 + R.normal(0, s)))   # velocity jitter

def ks(m, dur, bright=0.5, damp=0.996, pick=0.5, body=True):
    """Karplus-Strong plucked string (guitar / harp / upright bass)."""
    f = float(midi(m)); N = int(round(SR / f)); n = int(dur * SR)
    exc = R.standard_normal(N) * np.hanning(N) ** 0.3
    exc = lp(exc, 800 + 7000 * bright)
    # comb pick-position notch
    p = max(1, int(N * pick)); exc = exc - np.roll(exc, p) * 0.5
    x = np.zeros(n); x[:N] = exc
    a = np.zeros(N + 2); a[0] = 1; a[N] = -0.5 * damp; a[N + 1] = -0.5 * damp
    y = signal.lfilter([1.0], a, x)
    if body:   # a couple of soft body resonances (guitar box)
        for fc, q, g in ((110, 4, 0.35), (220, 5, 0.25), (450, 3, 0.15)):
            b_, a_ = signal.iirpeak(fc, q, fs=SR); y = y + g * signal.lfilter(b_, a_, y)
    t = np.arange(n) / SR
    return y / (np.abs(y).max() + 1e-9) * np.minimum(1, (dur - t) / 0.05 + 0.0).clip(0, 1)

def rhodes(m, dur, vel=0.7):
    """FM electric piano: soft tine bark that decays into a round tone, slight tremolo."""
    f = float(midi(m)); n = int(dur * SR); t = np.arange(n) / SR
    I = (1.2 + 2.2 * vel) * np.exp(-t / 0.35) + 0.25
    y = np.sin(2 * np.pi * f * t + I * np.sin(2 * np.pi * f * t))
    y += 0.12 * vel * np.sin(2 * np.pi * f * 14.0 * t) * np.exp(-t / 0.03)        # tine ping
    env = np.exp(-t / (2.4 * (220 / f) ** 0.25)) * np.minimum(1, t / 0.002)
    trem = 1 + 0.06 * np.sin(2 * np.pi * 4.8 * t)
    return y * env * trem * vel * 0.5

def marimba(m, dur=1.2, vel=0.7):
    f = float(midi(m)); n = int(dur * SR); t = np.arange(n) / SR
    y = np.zeros(n)
    for ratio, amp, dec in ((1, 1, 0.55 * (440 / f) ** 0.3), (3.93, 0.35, 0.10), (9.24, 0.12, 0.035)):
        if f * ratio < SR * 0.45: y += amp * np.sin(2 * np.pi * f * ratio * t) * np.exp(-t / dec)
    mallet = lp(R.standard_normal(n), 2500) * np.exp(-t * 300) * 0.05
    return (y + mallet) * np.minimum(1, t / 0.0015) * vel * 0.45

def bowed(ms, dur, cutoff=2600, att=0.45, rel=0.6, vib=0.004):
    """Bowed string section: detuned voices with their own vibrato + bow noise."""
    n = int(dur * SR); t = np.arange(n) / SR; out = np.zeros(n)
    for i, m in enumerate(ms):
        for v in range(3):
            f = float(midi(m)) * (1 + (v - 1) * 0.0025)
            rate = 5.0 + R.random() * 1.2; dly = np.clip(t / 0.6, 0, 1)
            fi = f * (1 + vib * dly * np.sin(2 * np.pi * rate * t + R.random() * 6))
            ph = np.cumsum(fi) / SR
            saw = 2 * (ph % 1) - 1
            out += saw
    out = lp(out / (3 * max(1, len(ms))), cutoff, 2)
    for fc, q, g in ((300, 2, 0.5), (1100, 2, 0.35), (2600, 3, 0.2)):     # body formants
        b_, a_ = signal.iirpeak(fc, q, fs=SR); out = out + g * signal.lfilter(b_, a_, out)
    bow = bp(R.standard_normal(n), 2000, 7000) * 0.05
    return (out + bow) * adsr(n, att, 0.8, 0.85, rel) * 0.5

def flute(m, dur, vel=0.6):
    f = float(midi(m)); n = int(dur * SR); t = np.arange(n) / SR
    vib = 1 + 0.006 * np.clip((t - 0.25) / 0.4, 0, 1) * np.sin(2 * np.pi * 5.3 * t)
    ph = np.cumsum(f * vib) / SR
    y = np.sin(2 * np.pi * ph) + 0.18 * np.sin(4 * np.pi * ph) + 0.06 * np.sin(6 * np.pi * ph)
    breath = bp(R.standard_normal(n), f * 0.8, f * 4) * 0.12
    return (y + breath) * adsr(n, 0.06, 0.3, 0.8, 0.12) * vel * 0.35

def piano2(m, dur, vel=0.6):
    """Warmer additive piano with two detuned strings per note (beating) and soft hammer."""
    f0 = float(midi(m)); n = int(dur * SR); t = np.arange(n) / SR; B = 0.00035; y = np.zeros(n)
    for k in range(1, 16):
        for d in (-0.0008, 0.0008):
            fk = k * f0 * (1 + d) * np.sqrt(1 + B * k * k)
            if fk > SR * 0.45: break
            amp = 1 / k ** (1.25 + (1 - vel) * 0.8)
            dec = 3.2 * (220 / f0) ** 0.4 / (1 + 0.3 * k)
            y += 0.5 * amp * np.sin(2 * np.pi * fk * t + k * 1.3 + d * 900) * (0.75 * np.exp(-t / dec) + 0.25 * np.exp(-t / (dec * 4)))
    ham = lp(R.standard_normal(n), 1800) * np.exp(-t * 120) * 0.03
    return (y * np.minimum(1, t / 0.003) + ham) * vel * 0.45

# ---- organic percussion ----------------------------------------------------
def soft_kick(v=0.8):
    n = int(0.35 * SR); t = np.arange(n) / SR; f = 50 + 70 * np.exp(-t * 26)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) * v * 0.85

def brush(v=0.6, length=0.32):
    n = int(length * SR); t = np.arange(n) / SR
    sw = lp(R.standard_normal(n), 5500) * (np.exp(-t * 12) * 0.8 + 0.2 * np.exp(-((t - 0.05) / 0.05) ** 2))
    return sw * v * 0.35

def rim(v=0.6):
    n = int(0.08 * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * 1750 * t) * np.exp(-t * 90) * 0.5 + bp(R.standard_normal(n), 2000, 6000) * np.exp(-t * 160) * 0.4) * v * 0.5

def tamb(v=0.5):
    n = int(0.2 * SR); t = np.arange(n) / SR; env = np.zeros(n)
    for d in (0, 0.006, 0.013, 0.021): m = t >= d; env[m] += np.exp(-(t[m] - d) * 55)
    return bp(R.standard_normal(n), 5000, 11000) * env * v * 0.12

def shaker2(v=0.5, length=0.11):
    n = int(length * SR); t = np.arange(n) / SR
    return bp(R.standard_normal(n), 3500, 9000) * np.sin(np.pi * np.clip(t / length, 0, 1)) ** 1.5 * v * 0.12

def conga(m=52, v=0.6):
    f = float(midi(m)); n = int(0.4 * SR); t = np.arange(n) / SR; ff = f * (1 + 0.25 * np.exp(-t * 40))
    return (np.sin(2 * np.pi * np.cumsum(ff) / SR) * np.exp(-t * 9) + lp(R.standard_normal(n), 3000) * np.exp(-t * 120) * 0.15) * v * 0.45

def room(L, R_, wet=0.22, seconds=1.4, damp=6500):
    return reverb(L, R_, wet, seconds, damp)
