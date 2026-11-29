# Handoff: voice 20261128b and music 20261128b (in progress)

> **Update, 29 Nov 2026: the voice is decided.** Joel tuned his own narrator,
> **Medi**, in the Voice Lab: Kokoro `af_heart`, darkened mostly by formant
> depth. It is published as `style/voice/20261128b` (commit `ad1ca99`, now the
> default for all projects). None of the V1–V5 candidates below was picked; they
> stay here as history. The Riemann tour already has Medi narration on
> dendroslabs.github.io branch `claude/riemann-style-experiments-bhj6bj`.
> **Update, 29 Nov 2026: the music is decided too.** From round 3 Joel picked
> **Lantern**: piano and strings played by openly licensed recordings of real
> instruments (VSCO 2 CE and D. Smolken bass, both CC0; Salamander Grand Piano,
> CC BY 3.0, credit required). It becomes house style `audio/20261129a`. The spec
> is at `video/score-lab/style/audio-20261129a/README.md` in dendroslabs.github.io,
> branch `claude/adoring-volta-8f6a7s`. That session is extending Lantern to the
> full tour, with deeper ducking and a music credit on the end card, on the same
> branch: **don't edit `video/riemann-tour` audio files elsewhere until it
> lands.** Neither round-1/2 music candidate here was picked, so this folder is
> now history; nothing in it is pending.

Working folder for the next voice and music styles. Folders starting with `_`
are never published by Jekyll, so nothing here is live. When the picks are
made, write the real versions under `style/` and leave this folder as history.

## Goal

1. **`style/voice/20261128b`**: a new narrator. Joel's direction: the current
   voice (`voice/20261128a`) "has too much tension". He wants something darker,
   with a light British accent. His reference point was Demi Moore's low, husky
   register. Describe the qualities, never the person: these are stock
   synthetic voices, and we don't clone or imitate anyone.
2. **Split music from audio.** Add a new style kind `style/music/20261128b`
   for the score. Add `style/audio/20261128b`, a copy of `audio/20261128a` with
   the music direction moved out; it keeps only the mix, loudness and stems
   targets. Update `style/README.md` (the table and the line "All five kinds
   share one current version") and `style/index.json`.
3. **Rebuild the Riemann tour's audio** with the picks. The tour lives in
   `dendroslabs/dendroslabs.github.io` at `video/riemann-tour/`. See "Rebuild"
   below.

## Status: round 2 is out; waiting on Joel's picks

- Listening page: private Claude artifact
  https://claude.ai/artifact/378pKQNJ3rrjcixZhYRKrz (round 2). Only Joel can
  open it. A copy is `auditions-round2.html` with the samples in `samples/`.
- Joel answers with a line like `Round 2 · Voice: V1 Alloy, British vowels ·
  Music: M3 Uplifting, organic`.

### Feedback history

- **Round 1** (`samples/round1/`): slower, darker voices at speed 0.85–0.92;
  music in the first, more electronic style. Joel's notes:
  - Music: dial the intensity down 10%. There's a little too much rave hi-hat,
    and the tracks still sound synthetic, so make them more organic.
  - Voice: keep the original speed so every read is fast-paced, and drop the
    overly intimate ASMR option (V4 Nicole).
  - Voice: increase the vocal fry and subtle gravel by 30% without going into
    a higher-pitched tension. A Demi Moore frequency analysis is a useful
    baseline.
- **Round 2** (`samples/`): voices at speed 1.0 with phrase-end fry and gravel
  (amount 1.3); organic music. This is the current round.

## Round 2 candidates

All voices: Kokoro v1.0 (local), British phonemes (`lang en-gb`), speed 1.0.
Fry and gravel come from `tools/voices2.py`: `creak()` adds irregular 45–75 Hz
pulses over the last 0.42 s of each line, and `gravel()` adds shimmer, a
low-band shadow and soft saturation. The amount is `AMOUNT=1.3`. The effects
chain is `CHAIN` in that script.

| Id | Voice (style-vector blend) | Shift | Median pitch | Fry share | Tension band (2–4k vs 0.2–1k) |
|---|---|---|---|---|---|
| ref | af_heart (current, `voice/20261128a`) | 0 | 203 Hz | 2.9% | −14.6 dB |
| V1 | 75% af_alloy + 25% bf_emma | −1 st | 147 Hz | 8.6% | −19.1 dB |
| V2 | 80% af_kore + 20% bf_lily | −1 st | 157 Hz | 9.0% | −22.6 dB |
| V3 | 100% bf_emma | −2 st | 164 Hz | 7.3% | −12.5 dB |
| V5 | 70% af_aoede + 30% bf_emma | −1.5 st | 170 Hz | 8.1% | −22.2 dB |

Full measurements are in `voices2.json`. The baseline target (no published
analysis of Demi Moore's voice exists, and we don't model a real person from
recordings) is a low, husky female speaking voice:
- median pitch 150–175 Hz (typical adult women: about 202–267 Hz);
- creaky phrase ends, with fry at 5–15% of voiced frames;
- tension band at or below the current voice.

V1 is closest on every measure.

| Id | Music (round 2, `tools/music_panel2.py` + `tools/organic.py`) |
|---|---|
| M1 | Refined pulse, organic: 116 BPM, A minor. Muted Karplus-Strong guitar arpeggios (new rhythm every bar), upright bass, Rhodes comping, soft kick, rim then brushes, shaker, conga, a marimba counter-melody, strings in the lift. |
| M2 | Piano and strings: 76 BPM, B minor. Warmer piano, cello pizzicato, bowed cello line then violins, no drums. |
| M3 | Uplifting, organic: 116 BPM, D major (D–A–Bm–G). Strummed acoustic guitar, marimba ostinato, piano, light kick, brushed backbeat, tambourine, conga fills, a flute hook, strings. |

Round 2 against round 1: energy above 6 kHz is about 6 dB lower, loud
sections are about 3 dB lower, and there are no open hi-hats.

## Run the tools

```bash
pip install kokoro-onnx soundfile numpy scipy imageio-ffmpeg
mkdir -p ~/models && cd ~/models && for f in kokoro-v1.0.onnx voices-v1.0.bin; do \
  curl -sLO https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/$f; done
cd tools
python3 voices.py                 # round 1 voices (also writes ref.wav and v1..v4.wav, used by round 2)
AMOUNT=1.3 python3 voices2.py     # round 2 voices + measurements -> voices2.json
python3 music_panel2.py           # round 2 music -> music2-m1..m3.mp3
```

No samples or loops are used. Everything is synthesized, so it's free of rights
issues. Claude can't listen; check the spectrum and levels and let Joel judge.

## After the picks

1. **Write `style/voice/20261128b/`** (README and prompt.md). Copy
   `voice/20261128a`, put "What changed" at the top, and record the exact
   settings: blend, `lang`, speed, semitone shift, fry and gravel amount, the
   effects chain, and the measured pitch, fry and tension against the baseline.
   Keep the rules: the voice is audibly synthetic, it's disclosed, and it's no
   imitation of a real person.
2. **Write `style/music/20261128b/`** (README and prompt.md). Cover the chosen
   direction, the organic instrument set, no exact repeats, intensity, and "no
   rave hats". Also write `style/audio/20261128b/` with only the technical
   targets: −14 LUFS integrated, true peak below −1 dBTP, music 18–20 dB under
   the voice, 48 kHz AAC, and keep stems.
3. **Update `style/README.md` and `style/index.json`.** Voice, music and audio
   move to 20261128b; web, viz and video stay at 20261128a.
4. **Rebuild the tour.** Work in `dendroslabs.github.io/video/riemann-tour/`,
   whose `tools/tts.py` already supports `{id: weight}` blends and a `lang`
   setting:
   - `narration.json`: set `voice` (the blend), `lang`, `speed`, and the style
     tag. Port `creak()`/`gravel()` into the TTS step or into `encode.sh`, and
     use the new chain.
   - Replace `tools/music.py` with the chosen generator, laid out to
     `timing.json` (chapter starts, silent slots). Mix to the audio targets.
   - Re-render the frames, because new speech lengths change the timing (about
     25 minutes). Then `bash tools/encode.sh`, check `ebur128` (−14 LUFS) and
     the voice-to-music gap, and send a 720p copy.
   - Optional, from `video/20261128a`: a 5 s silent cold open with one typed
     claim line, and an end card with a line that invites replies.
