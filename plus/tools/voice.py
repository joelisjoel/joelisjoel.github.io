"""Build Plus's spoken clips (plus/voice/*.mp3) in the house voice, Medi 20261223a.

  python3 plus/tools/voice.py --saga ~/saga [--out DIR] [n34 n80 ...]          build clips
  python3 plus/tools/voice.py --saga ~/saga --check [--out DIR] [n34 n80 ...]  check them

Needs a checkout of joelisjoel/Saga (private: the voice recipe, voicefx and the recognizers),
kokoro-onnx with the Kokoro v1.0 model files in ~/models, numpy, soundfile, scipy, node and
ffmpeg; --check also needs sherpa-onnx and the Whisper small.en and base.en models Saga's
talent/voice/tools/scrub.py loads. With no names it does all 111 clips. Build into a scratch
folder, check there, and copy only clips that pass into plus/voice/.

--check passes a clip when Whisper small and base both hear the right words (digits or words),
its active level is within 1 dB of -18 dBFS, its peak is at or under -1.5 dBFS and it starts and
ends quiet (first and last 10 ms under -25 dB of the loudest). A clip built by this script from
the recipe below comes out byte for byte as published (checked Dec 31).

The recipe (Dec 30 for go, best and n0-n18; Dec 31 for n19-n108):
1. Kokoro says "<Words>!" (e.g. "Thirty-four!") with Medi's voice blend, speed 1.0.
2. voicefx styles it with Medi's params, fry, gravel and growl off: a single word sounds rough with them.
3. Trim: from 40 ms before the first frame within 40 dB of the loudest, to 20 ms after the last
   frame within 45 dB (35 dB for the TAIL ones); 5 ms fade in, 25 ms fade out.
4. Gain so the active level (10 ms frames within 30 dB of the loudest) is -18 dBFS.
5. MP3, 48 kbps, 24 kHz mono, no tags, bit-exact.
A few numbers needed another take to be heard right (SPECIAL): a carrier phrase "Number. <words>",
cut at the pause, so the word starts clean ("eight" alone reads as "I ate"); another speed; a cut
just after the final s; the words apart; or IPA with a clear t.
"""
import argparse, json, os, subprocess, sys, tempfile
import numpy as np, soundfile as sf

ONES = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split()
TENS = "_ _ twenty thirty forty fifty sixty seventy eighty ninety".split()
def words(n):
    if n < 20: return ONES[n]
    if n < 100: return TENS[n // 10] + ('' if n % 10 == 0 else '-' + ONES[n % 10])
    return 'one hundred' + ('' if n == 100 else ' ' + words(n - 100))

TEXT = {f"n{i}": words(i)[0].upper() + words(i)[1:] + "!" for i in range(109)}
TEXT.update(go="Go!", best="New best!")
TAIL = {"n5": 35, "n7": 35, "n8": 35}
SPECIAL = {
    "n5": dict(speed=1.05), "n6": dict(scut=True), "n8": dict(carrier=True),
    "n50": dict(speed=1.05), "n56": dict(speed=1.05, scut=True),
    "n63": dict(text="Sixty three!"), "n73": dict(text="Seventy three!"), "n66": dict(carrier=True),
    "n80": dict(carrier=True, ipa="ˈeɪti!"), "n88": dict(carrier=True, ipa="ˈeɪti ˈeɪt!"), "n81": dict(speed=0.95),
    **{f"n{i}": dict(carrier=True) for i in (82, 83, 84, 85, 86, 87, 89)},
}
TARGET = -18.0

def env(a, sr, win=0.02):
    f = int(sr * 0.005); w = int(win / 0.005); n = len(a) // f
    e = (a[:n * f].reshape(n, f) ** 2).mean(1)
    return np.convolve(e, np.ones(w) / w, 'same'), f

def render(k, v, name, raw):
    sp = SPECIAL.get(name, {}); text = sp.get("text", TEXT[name]); speed = sp.get("speed", 1.0)
    if not sp.get("carrier"):
        a, sr = k.create(text, voice=v, speed=speed, lang="en-us")
    else:                                # "Number. <words>", cut at the quietest point near the end of "Number."
        car = k.tokenizer.phonemize("Number.", "en-us")
        c, sr = k.create(car, voice=v, speed=1.0, lang="en-us", is_phonemes=True); ce, f = env(c, sr)
        cdb = 10 * np.log10(ce + 1e-12); c_end = np.where(cdb > cdb.max() - 35)[0][-1] * f / sr
        if "ipa" in sp: a, sr = k.create(car + " " + sp["ipa"], voice=v, speed=1.0, lang="en-us", is_phonemes=True)
        else: a, sr = k.create("Number. " + text, voice=v, speed=1.0, lang="en-us")
        e, f = env(a, sr); lo, hi = int((c_end - 0.12) * sr / f), int((c_end + 0.35) * sr / f)
        a = a[(lo + int(np.argmin(e[lo:hi]))) * f:]
    sf.write(raw, a, sr)

def frames(a, sr):
    f = int(sr * 0.01); n = len(a) // f; x = a[:n * f].reshape(n, f)
    return 20 * np.log10(np.sqrt((x ** 2).mean(1)) + 1e-9), (np.abs(np.diff(np.sign(x), axis=1)) > 0).mean(1), f

def finish(name, styled, out):
    a, sr = sf.read(styled); a = a.astype(np.float64); db, zc, f = frames(a, sr); top = db.max()
    on = int(np.argmax(db > top - 40)); start = max(0, on - 4) * f
    last = int(np.where(db > top - TAIL.get(name, 45))[0][-1]); end = min(len(a), (last + 2) * f)
    if SPECIAL.get(name, {}).get("scut"):   # end just after the final s: frames with many zero crossings, after the loudest
        pk = int(np.argmax(db)); s = [j for j in range(pk, len(db)) if zc[j] > 0.25 and db[j] > top - 40]
        if s: end = min(end, (max(s) + 2) * f)
    b = a[start:end].copy(); n = int(sr * 0.005); b[:n] *= np.linspace(0, 1, n); n = int(sr * 0.025); b[-n:] *= np.linspace(1, 0, n)
    d2, _, _ = frames(b, sr); act = d2[d2 > d2.max() - 30]; gain = TARGET - 10 * np.log10(np.mean(10 ** (act / 10)))
    wav = styled[:-4] + "-trim.wav"; sf.write(wav, b.astype(np.float32), sr)
    subprocess.run(["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", wav, "-af", f"volume={gain:.2f}dB",
                    "-ac", "1", "-ar", "24000", "-c:a", "libmp3lame", "-b:a", "48k", "-map_metadata", "-1", "-id3v2_version", "0",
                    "-write_xing", "0", "-fflags", "+bitexact", "-flags:a", "+bitexact", out], check=True)

SAME = {"won": 1, "to": 2, "too": 2, "for": 4, "ate": 8}
NUM = {w: i for i, w in enumerate(ONES)}; NUM.update({w: 10 * i for i, w in enumerate(TENS) if w != "_"})
def heard_number(text):
    """"Thirty-four!", "34.", "one hundred and eight" -> 34, 34, 108; anything else -> None."""
    t = text.lower().replace("-", " ").replace(",", "")
    t = "".join(c if c.isalnum() or c == " " else " " for c in t).split()
    if len(t) == 1 and t[0].isdigit(): return int(t[0])
    if len(t) == 1 and t[0] in SAME: return SAME[t[0]]   # a lone word that sounds the same ("to" for two)
    n, seen = 0, False
    for w in t:
        if w == "and" and seen: continue
        if w == "hundred" and seen: n *= 100; continue
        if w not in NUM: return None
        n += NUM[w]; seen = True
    return n if seen else None

def check(saga, folder, names):
    sys.path.insert(0, os.path.join(saga, "talent/voice/tools")); import scrub
    ears = [scrub.Listener("small"), scrub.Listener("base")]; t = tempfile.mkdtemp(); bad = 0
    for n in names:
        mp3 = os.path.join(folder, n + ".mp3"); wav = f"{t}/{n}.wav"
        if not os.path.exists(mp3): print(f"{n}: missing"); bad += 1; continue
        subprocess.run(["ffmpeg", "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", mp3, wav], check=True)
        a, sr = sf.read(wav); db, _, f = frames(a, sr); top = db.max()
        act = db[db > top - 30]; level = 10 * np.log10(np.mean(10 ** (act / 10))); peak = 20 * np.log10(np.abs(a).max())
        said = [e(wav) for e in ears]
        if n.startswith("n"): ok_words = [heard_number(h) == int(n[1:]) for h in said]
        else: ok_words = [" ".join(h.lower().strip(" .!").split()) == TEXT[n].lower().strip("!") for h in said]
        fails = [f"{e.model} heard {h!r}" for e, h, ok in zip(ears, said, ok_words) if not ok]
        if abs(level - TARGET) > 1: fails.append(f"active level {level:.1f} dB")
        if peak > -1.5: fails.append(f"peak {peak:.1f} dBFS")
        if db[0] > top - 25 or db[-1] > top - 25: fails.append("starts or ends loud")
        print(f"{n}: " + ("ok" if not fails else "; ".join(fails)) + f"  ({len(a) / sr:.2f} s, {level:.1f} dB, peak {peak:.1f})")
        bad += bool(fails)
    print(f"{len(names) - bad} of {len(names)} pass"); return bad

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--saga", required=True); ap.add_argument("--out", default=os.path.join(os.path.dirname(__file__), "..", "voice"))
    ap.add_argument("--check", action="store_true"); ap.add_argument("names", nargs="*"); o = ap.parse_args()
    names = o.names or list(TEXT); bad = [n for n in names if n not in TEXT]
    if bad: sys.exit(f"unknown clips: {bad}")
    if o.check: sys.exit(1 if check(o.saga, o.out, names) else 0)
    from kokoro_onnx import Kokoro
    m = os.path.expanduser(os.environ.get("KOKORO_DIR", "~/models")); k = Kokoro(f"{m}/kokoro-v1.0.onnx", f"{m}/voices-v1.0.bin")
    medi = json.load(open(os.path.join(o.saga, "style/voice/20261223a/medi.json")))
    blend = lambda d: sum(w * k.get_voice_style(n) for n, w in d.items())
    v = blend(medi["kokoro"]["voice"]["timbre"]).copy(); v[..., 128:] = blend(medi["kokoro"]["voice"]["delivery"])[..., 128:]; v = v.astype("float32")
    word = json.loads(json.dumps(medi)); word["params"].update(fry=0, gravel=0, growl=0)
    t = tempfile.mkdtemp(); json.dump(word, open(f"{t}/medi-word.json", "w")); os.makedirs(f"{t}/raw")
    for n in names: render(k, v, n, f"{t}/raw/{n}.wav")
    for n in names:                      # style one clip at a time, so a clip doesn't depend on the batch
        subprocess.run(["node", os.path.join(o.saga, "style/voice/20261223a/apply.mjs"), f"{t}/medi-word.json", f"{t}/styled", f"{t}/raw/{n}.wav"],
                       check=True, stdout=subprocess.DEVNULL)
        finish(n, f"{t}/styled/{n}.wav", os.path.join(o.out, n + ".mp3"))
    print(f"{len(names)} clips written to {os.path.normpath(o.out)}")

if __name__ == "__main__":
    main()
