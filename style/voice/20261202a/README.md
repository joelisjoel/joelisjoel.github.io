# Voice style · 20261202a: Medi 2026-12-02a

## What changed from 20261128b

- **A new base voice blend.** The narrator is now 75% Kokoro `af_alloy` and
  25% `af_heart`. The first Medi was 100% Heart. Joel tuned it by ear in the
  Voice Lab and saved it on 2 Dec 2026.
- **Lower, with less processing.** Pitch drops half a semitone as before, but
  formant depth is only −0.75 semitones, against −2.5 in the first Medi. The
  blend itself sits lower, near 155 Hz on the Riemann tour lines against about
  195 Hz. That is inside round 2's 150–175 Hz target for the first time.
- **Slightly faster.** Pace 1.06 (6% faster than Kokoro's output), set in the
  lab. It shortens every line, so timings worked out on the raw lines still fit.
- **A trace of texture.** Fry 0.06 over the last 0.24 s of each phrase,
  gravel 0.03, growl 0.02. Breath stays off.
- **The same tone and sheen** as the first Medi: a −2 dB cut at 3 kHz, +1.5 dB
  air, compression 0.66, chorus 0.21, echo 0.23, crush 0.27, room 0.07.
- **The engine is voicefx 2.** Its Breath was rebuilt to pulse with each
  vocal-fold cycle. This voice doesn't use Breath, so it matches what Joel heard.

Finished pieces keep their voice. The Riemann tour and the P vs NP clips made
before 3 Dec stay on `voice/20261128b`. New narration uses this version.

## The narrator

- A calm, clear, feminine AI voice with a light digital sheen, so it is
  audibly synthetic. It never pretends to be Joel or any real person, and it
  isn't modelled on anyone's voice.
- Warm and unhurried in tone. The script stays tight: short sentences, one
  idea each, plain words, and numbers spoken the way people say them.

## Exact settings (`medi.json`)

| Stage | Setting |
|---|---|
| TTS | Kokoro v1.0 (kokoro-onnx, local), style-vector blend 0.75 `af_alloy` + 0.25 `af_heart`, `lang en-us`, speed 1.0 |
| Shape | pitch −0.5 st (formants kept), depth −0.75 st, pace 1.06 |
| Texture | fry 0.06 over the last 0.24 s of each phrase, gravel 0.03, growl 0.02, breath 0 |
| Tone | warmth 0, tension −2 dB at 3 kHz, air +1.5 dB at 8 kHz, compress 0.66 |
| Sheen | chorus 0.21, echo 0.23 (19/41/71 ms taps), crush 0.27, room 0.07 |
| Level | each line rendered to −16 LUFS with a −1 dBFS limiter (`render()` default) |

Measured on three Riemann tour lines: median pitch 149–159 Hz, H1–H2 about
3.8 dB, HNR about 13.6 dB, and a "tension" ratio (2–4 kHz against 0.2–1 kHz)
from −20.5 to −14.5 dB. The first Medi on the same lines measured about
193 Hz, 5.3 dB and 13.5 dB. This voice is clearer and less breathy.

## Production

1. Synthesize each line with Kokoro, blending the two voices' style vectors:

   ```python
   style = 0.75 * k.get_voice_style("af_alloy") + 0.25 * k.get_voice_style("af_heart")
   samples, sr = k.create(text, voice=style, speed=1.0, lang="en-us")
   ```

   Keep phonetic overrides (`say` fields, inline IPA) in this step.
2. Style every line: `node apply.mjs medi.json styled/ vo/*.wav` (Node 18 or
   later, no dependencies).
3. Mix with **no other voice effects**. Duck the music under the voice as the
   current `audio/` style says.
4. Record `Voice: style/voice/20261202a (Medi 2026-12-02a)` in the project notes.

The worked pipeline is `video/riemann-tour` in `dendroslabs.github.io`. Its
`tools/tts.py` takes a blend such as `"voice": {"af_alloy": 0.75, "af_heart": 0.25}`.

## Rules that carry over

- Disclose it: "Narration is a synthetic voice" in the description.
- Local TTS by default. Use a metered voice API only when Joel names one.
- Finished pieces keep the voice they shipped with. A re-cut is a new piece.

## Files

- `medi.json`: the settings above, machine-readable.
- `voicefx.js`: the voice engine (ES module, no dependencies).
- `apply.mjs`, `wav.mjs`: a command-line wrapper for Node.
- `prompt.md`: the same conventions, written as a prompt.
