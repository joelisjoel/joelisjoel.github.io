"""Round 2 narrators: original pace (speed 1.0), darker, with vocal fry at phrase
ends and a subtle gravel, calibrated to +30% roughness over round 1.
Also measures every candidate against a 'low, husky female voice' baseline."""
import os, json, subprocess, numpy as np, soundfile as sf
from scipy import signal
from kokoro_onnx import Kokoro
import imageio_ffmpeg
FF = imageio_ffmpeg.get_ffmpeg_exe()
k = Kokoro(os.path.expanduser('~/models/kokoro-v1.0.onnx'), os.path.expanduser('~/models/voices-v1.0.bin'))
S = k.get_voice_style
LINES = ["Start with this file.", "Its main theorem says the Riemann Hypothesis follows from a statement called Every Character.",
         "It had two hundred and nine imports. Two hundred and seven were never used.", "Cut the imports, and they all fall away."]
SR = 24000
rng = np.random.default_rng(4)

# warm chain (no 2-4 kHz boost: that band reads as tension)
CHAIN = ("highpass=f=65,asetrate=24000*{r},aresample=48000,atempo={t},equalizer=f=170:t=q:w=1:g=2.5,equalizer=f=450:t=q:w=1.2:g=1,"
         "equalizer=f=3000:t=q:w=1.3:g=-3.5,treble=g=-2.5:f=7000,acompressor=threshold=0.1:ratio=2.5:attack=12:release=180:makeup=1.5,"
         "aformat=channel_layouts=stereo,chorus=0.85:0.9:28:0.10:0.25:0.5,acrusher=bits=12:mode=log:aa=1:mix=0.035,aecho=0.8:0.5:30|55:0.09|0.05,loudnorm=I=-16:TP=-1.5")

def creak(x, amount):
    """Vocal fry on the last ~0.4 s of voiced sound: irregular 45-75 Hz glottal pulses."""
    e = np.abs(signal.hilbert(x)); e = signal.filtfilt(*signal.butter(2, 30, fs=SR), e)
    voiced = np.where(e > 0.12 * e.max())[0]
    if not len(voiced): return x
    end = voiced[-1]; start = max(0, end - int(0.42 * SR))
    t = np.arange(len(x)) / SR
    env = np.ones(len(x)); tk = start / SR
    while tk < end / SR:
        tk += rng.uniform(1 / 75, 1 / 45)
        env += np.exp(-((t - tk) / 0.0028) ** 2) * 1.0
    seg = slice(start, end)
    ramp = np.clip((np.arange(end - start)) / (0.25 * SR), 0, 1) * amount
    mod = (1 - ramp) + ramp * np.clip(env[seg] - 1, 0, 1) * 1.6
    y = x.copy(); y[seg] = x[seg] * mod
    return y

def gravel(x, amount):
    """Subtle roughness: shimmer (slow random AM), a quiet octave-down shadow, soft saturation."""
    n = len(x)
    am = signal.filtfilt(*signal.butter(2, 70, fs=SR), rng.standard_normal(n)); am /= np.abs(am).max() + 1e-9
    y = x * (1 + 0.16 * amount * am)
    lowshadow = signal.filtfilt(*signal.butter(2, [70, 400], btype='band', fs=SR), np.abs(x)) * np.sign(x)
    y = y + 0.18 * amount * lowshadow
    sat = np.tanh(2.2 * y) / np.tanh(2.2)
    return (1 - 0.3 * amount) * y + 0.3 * amount * sat * np.abs(y).max()

def measure(path):
    y, sr = sf.read(path); y = y.mean(1) if y.ndim > 1 else y
    w = int(0.04 * sr); hop = int(0.01 * sr); f0s, rs, fry = [], [], 0
    for i in range(0, len(y) - w, hop):
        s = y[i:i + w]
        if np.sqrt((s ** 2).mean()) < 0.02: continue
        s = s - s.mean(); ac = np.correlate(s, s, 'full')[w - 1:]
        lo, hi = int(sr / 400), int(sr / 40); j = lo + np.argmax(ac[lo:hi]); r = ac[j] / ac[0]
        if r > 0.3:
            f0 = sr / j; f0s.append(f0); rs.append(min(r, 0.999))
            if f0 < 95: fry += 1
    f0s = np.array(f0s); rs = np.array(rs)
    modal = f0s[f0s >= 95]
    X = np.abs(np.fft.rfft(y)) ** 2; fr = np.fft.rfftfreq(len(y), 1 / sr)
    band = lambda a, b: X[(fr >= a) & (fr < b)].sum()
    return dict(f0=round(float(np.median(modal))), range_st=round(float(12 * np.log2(np.percentile(modal, 90) / np.percentile(modal, 10))), 1),
                fry_pct=round(100 * fry / len(f0s), 1), hnr_db=round(float(np.median(10 * np.log10(rs / (1 - rs)))), 1),
                aperiodicity=round(float(np.mean(1 - rs)), 3), tension_db=round(float(10 * np.log10(band(2000, 4000) / band(200, 1000))), 1),
                seconds=round(len(y) / sr, 1))

C = [
 dict(id='v1', name='Alloy, British vowels', voice={'af_alloy': .75, 'bf_emma': .25}, st=-1.0),
 dict(id='v2', name='Kore, smoky', voice={'af_kore': .8, 'bf_lily': .2}, st=-1.0),
 dict(id='v3', name='Emma, low', voice={'bf_emma': 1.0}, st=-2.0),
 dict(id='v5', name='Aoede, dark', voice={'af_aoede': .7, 'bf_emma': .3}, st=-1.5),
]
AMOUNT = float(os.environ.get('AMOUNT', '1.0'))
meta = []
for c in C:
    v = sum(w * S(n) for n, w in c['voice'].items()); r = 2 ** (c['st'] / 12)
    parts = []
    for ln in LINES:
        x, sr = k.create(ln, voice=v, speed=1.0, lang='en-gb')
        x = gravel(creak(x.astype(float), 0.75 * AMOUNT), AMOUNT)
        parts += [x, np.zeros(int(0.3 * sr))]
    x = np.concatenate(parts); x = x / (np.abs(x).max() + 1e-9) * 0.9
    sf.write(f"r2_{c['id']}_dry.wav", x.astype(np.float32), sr)
    subprocess.run([FF, '-hide_banner', '-loglevel', 'error', '-y', '-i', f"r2_{c['id']}_dry.wav", '-af', CHAIN.format(r=f'{r:.5f}', t=f'{1 / r:.5f}'), '-ar', '48000', f"r2_{c['id']}.wav"], check=True)
    m = measure(f"r2_{c['id']}.wav"); m0 = measure(f"{c['id']}.wav") if os.path.exists(f"{c['id']}.wav") else None
    meta.append(dict(id=c['id'], name=c['name'], voice=c['voice'], semitones=c['st'], speed=1.0, lang='en-gb', **m,
                     round1=m0))
    print(c['id'], m, '| round1', m0)
ref = measure('ref.wav'); print('ref', ref)
json.dump(dict(candidates=meta, current=ref, amount=AMOUNT), open('voices2.json', 'w'), indent=1)
