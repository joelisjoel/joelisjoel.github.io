# Voice style · 20261128b: Medi

## What changed from 20261128a

- **The narrator has a name and a fixed sound: Medi.** Joel picked it by ear
  on 29 Nov 2026 in the Voice Lab: one line, every knob live. It replaces the
  per-project voice chains, such as ffmpeg chorus, echo and crush strings in
  each video's encode script.
- **Same base voice, darker.** Medi is Kokoro `af_heart`, the voice of the
  earlier videos. It is darker mostly from formant depth (−2.5 semitones),
  which keeps the note and lowers the resonances; the pitch itself drops only
  half a semitone. A cut in the 3 kHz strain band, a little air and
  compression, and a light digital sheen finish it.
- **The effects are code, not a recipe.** `voicefx.js` in this folder is the
  whole chain in plain JavaScript (TD-PSOLA pitch and formants, phrase-end
  fry, tone EQ, compressor, chorus, echo, bit-crush, room). The Voice Lab and
  every video run this same file, so Medi sounds the same everywhere.
- Round 2's darker British candidates (V1–V5) were not picked, and neither
  was a pitch target of 150–175 Hz. Medi sits near 195 Hz.

## The narrator

- Calm, clear, feminine AI voice with a light digital sheen, so it is audibly
  synthetic. It never pretends to be Joel or any real person, and it isn't
  modelled on anyone's voice.
- Warm and unhurried in tone. The script stays tight: short sentences, one
  idea each, plain words, numbers spoken the way people say them.

## Exact settings (`medi.json`)

| Stage | Setting |
|---|---|
| TTS | Kokoro v1.0 (kokoro-onnx, local), voice `af_heart`, `lang en-us`, speed 1.0 |
| Shape | pitch −0.5 st (formants kept), depth −2.5 st (formants lowered), pace 1.00 |
| Texture | fry 0.05 over the last 0.35 s of each phrase; gravel, growl and breath off |
| Tone | warmth 0, tension −2 dB at 3 kHz, air +1.5 dB at 8 kHz, compress 0.66 |
| Sheen | chorus 0.21, echo 0.23 (19/41/71 ms taps), crush 0.27, room 0.07 |
| Level | each line rendered to −16 LUFS, −1 dBFS limiter (`render()` default) |

Measured on the sixteen lines of the Riemann tour: median pitch 188–207 Hz
(one short line 231 Hz), vocal fry on 1–11% of voiced frames, and the
2–4 kHz vs 0.2–1 kHz "tension" ratio between −18.1 and −14.0 dB. The old
chain on the same test line measured 202 Hz, 5.2% and −13.1 dB.

## Production

1. Synthesize each line with Kokoro as above, one WAV per line. Keep the
   phonetic overrides (`say` fields, inline IPA) as before.
2. Style every line:
   `node apply.mjs medi.json styled/ vo/*.wav` (Node 18+, no dependencies).
   In a browser, import `voicefx.js` and call `analyze()` then `render()`.
3. Mix with **no other voice effects**. Duck the music under the voice as
   before. When a project switches from an old chain, match the old voice
   level into the mix, so its balance stays as approved.
4. Pace: set Kokoro's speed (for example 1.05 for a tight essay) rather than
   Medi's pace knob. Medi's settings stay as they are.
5. Record `Voice: style/voice/20261128b (Medi)` in the project notes.

A worked example is the Riemann tour in `dendroslabs.github.io`
(`video/riemann-tour`: `tools/voice.mjs`, `tools/encode.sh`). The Voice Lab
that made Medi is `video/voice-lab` in the same repo.

## Rules that carry over

- Disclose it: "Narration is a synthetic voice" in the description.
- Local TTS by default. Use a metered voice API only when Joel names one.
- Finished pieces keep the voice they shipped with. A re-cut is a new piece.

## Files

- `medi.json`: the settings above, machine-readable.
- `voicefx.js`: the voice engine (ES module, no dependencies).
- `apply.mjs`, `wav.mjs`: a command-line wrapper for Node.
- `prompt.md`: the same conventions written as a prompt.
