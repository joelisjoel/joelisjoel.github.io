import os, json, subprocess, numpy as np, soundfile as sf
from kokoro_onnx import Kokoro
import imageio_ffmpeg
FF = imageio_ffmpeg.get_ffmpeg_exe()
k = Kokoro(os.path.expanduser('~/models/kokoro-v1.0.onnx'), os.path.expanduser('~/models/voices-v1.0.bin'))
S = k.get_voice_style
LINES = ["Start with this file.", "Its main theorem says the Riemann Hypothesis follows from a statement called Every Character.",
         "It had two hundred and nine imports. Two hundred and seven were never used.", "Cut the imports, and they all fall away."]
NEW = ("highpass=f=70,asetrate=24000*{r},aresample=48000,atempo={t},equalizer=f=180:t=q:w=1:g=2.5,"
       "equalizer=f=3200:t=q:w=1.2:g=-3,treble=g=-2:f=7500,acompressor=threshold=0.1:ratio=2.5:attack=15:release=200:makeup=1.5,"
       "aformat=channel_layouts=stereo,chorus=0.8:0.9:30:0.12:0.25:0.6,acrusher=bits=12:mode=log:aa=1:mix=0.04,aecho=0.8:0.5:35|60:0.10|0.06,loudnorm=I=-16:TP=-1.5")
OLD = ("highpass=f=80,equalizer=f=3500:t=q:w=1.2:g=3,aformat=channel_layouts=stereo,chorus=0.7:0.85:21|33:0.20|0.16:0.30|0.40:1.1|0.8,"
       "aecho=0.85:0.6:19|41:0.16|0.08,acrusher=bits=11:mode=log:aa=1:mix=0.10,loudnorm=I=-16:TP=-1.5")
C = [
 dict(id='ref', name='Current (20261128a)', voice='af_heart', lang='en-us', speed=1.0, st=0, chain=OLD, gap=0.3),
 dict(id='v1', name='Alloy, British vowels', voice={'af_alloy': .75, 'bf_emma': .25}, lang='en-gb', speed=0.85, st=-1.0, gap=0.45),
 dict(id='v2', name='Kore, smoky', voice={'af_kore': .8, 'bf_lily': .2}, lang='en-gb', speed=0.88, st=-1.0, gap=0.45),
 dict(id='v3', name='Emma, low', voice={'bf_emma': 1.0}, lang='en-gb', speed=0.86, st=-2.0, gap=0.45),
 dict(id='v4', name='Nicole, husky', voice={'af_nicole': .7, 'bf_isabella': .3}, lang='en-gb', speed=0.92, st=-1.5, gap=0.45),
]
def f0(x, sr):
    w = int(0.04 * sr); hop = int(0.01 * sr); f = []
    for i in range(0, len(x) - w, hop):
        s = x[i:i + w].astype(float)
        if np.sqrt((s ** 2).mean()) < 0.02: continue
        s = s - s.mean(); ac = np.correlate(s, s, 'full')[w - 1:]; lo, hi = int(sr / 350), int(sr / 60); j = lo + np.argmax(ac[lo:hi])
        if ac[j] > 0.45 * ac[0]: f.append(sr / j)
    return float(np.median(f))
meta = []
for c in C:
    v = c['voice'] if isinstance(c['voice'], str) else sum(w * S(n) for n, w in c['voice'].items())
    parts = []
    for ln in LINES:
        x, sr = k.create(ln, voice=v, speed=c['speed'], lang=c['lang']); parts += [x, np.zeros(int(c['gap'] * sr), np.float32)]
    x = np.concatenate(parts); sf.write(f"{c['id']}_dry.wav", x, sr)
    r = 2 ** (c['st'] / 12)
    chain = c.get('chain') or NEW.format(r=f'{r:.5f}', t=f'{1 / r:.5f}')
    subprocess.run([FF, '-hide_banner', '-loglevel', 'error', '-y', '-i', f"{c['id']}_dry.wav", '-af', chain, '-ar', '48000', f"{c['id']}.wav"], check=True)
    y, sr2 = sf.read(f"{c['id']}.wav"); y = y.mean(1) if y.ndim > 1 else y
    subprocess.run([FF, '-hide_banner', '-loglevel', 'error', '-y', '-i', f"{c['id']}.wav", '-c:a', 'aac', '-b:a', '128k', f"voice-{c['id']}.m4a"], check=True)
    meta.append(dict(id=c['id'], name=c['name'], voice=c['voice'], lang=c['lang'], speed=c['speed'], semitones=c['st'],
                     pitch_hz=round(f0(y, sr2)), seconds=round(len(y) / sr2, 1)))
    print(meta[-1])
json.dump(meta, open('voices.json', 'w'), indent=1)
