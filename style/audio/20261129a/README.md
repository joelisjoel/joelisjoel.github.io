# Audio style · 20261129a: Lantern

## What changed from 20261128a

- **Music is played by recordings of real instruments.** Rounds 1 and 2 of the
  Riemann tour score synthesized every note from oscillators, and Joel heard
  "cheap midi" with "jarring sawtooth distortion". From this version the code
  still writes every note, but each note plays a recorded sample of a real
  player (openly licensed libraries, below), mixed in a concert-hall reverb.
- **The default score is Lantern, not an electronic pulse.** Joel picked it by
  ear on 29 Nov 2026 from round 3 (three pieces under Medi; "All are good.
  Let's go with lantern for now").
- **Ducking is deeper and measured.** The music drops to about 9 LU under the
  narrator while she speaks and rises about 6.5 LU between lines. This replaces
  the proposed "18–20 dB below the voice", which was never measured.
- **The music gets an end credit**, on the end card and in the description.
  The piano library's license requires one, and Joel wants it.

## The default: Lantern

Piano and strings, warm and unhurried, in the B minor / D major family.

- **Grid:** the video's 120 bpm cut grid, felt as slow quarters. Chords change
  every 2 or 4 s; chapter changes land on the cut.
- **Piano:** a pedalled four-note figure in quarters (eighths for a lift),
  pitched above the voice (around B4–D6), with low root octaves on each chord.
- **Strings:** cellos and basses hold roots and fifths and swell with each
  chord; violas keep a common tone (often D4) under the changes; violins carry
  a melody only in long notes (2–4 s) high in their range.
- **Harp:** a rolled chord at each change in the second half, and a sweep into
  big arrivals.
- **Under narration:** nothing melodic in the voice's range (about G3–G4).
  Musical statements go where the voice is silent: the title card, silent
  slots, and the end card.
- **Word painting at the key line.** In the Riemann tour, on "Cut the imports,
  and they all fall away," everything stops, a lone piano line falls through
  the silence, then the strings swell into the next chord.
- **Harmony it used:** Bm9 · Gmaj9 · D/F# · Asus4–A for openings; G · D/F# ·
  Em7 · Asus4–A · Bm9 · Gmaj7 for the second chapter; arrivals on D (add9).
  Common tones carry across changes, so it never lurches.

**Alternatives that passed** (pick per piece when Lantern doesn't fit):
*Pulse*, spiccato strings in eighths with a 3-3-2 accent, D minor, for urgent or
investigative pieces; *Wonder*, marimba, pizzicato strings and woodwinds, F major,
for light or kid-aimed pieces. Both are in the same score lab.

## Instruments

| Library | Used for | License |
|---|---|---|
| VSCO 2 Community Edition (Versilian Studios) | violin, viola, cello and bass sections; horn, flute, clarinet, harp, marimba, glockenspiel, percussion | CC0 |
| Salamander Grand Piano V3 (Alexander Holm), Yamaha C5, 16 velocity layers | piano | CC BY 3.0 (credit required) |
| D. Smolken double bass | pizzicato and arco double bass | CC0 |

Rights: only openly licensed instrument recordings and music written for the
piece. No loops, no other people's tracks, and no AI-generated audio unless
Joel names a service for a piece.

## Mix

| Stage | Setting |
|---|---|
| Hall | synthesized stereo impulse, RT60 2.4 s, pre-delay 26 ms; reverb returns high-passed at 220 Hz, low-passed at 9 kHz |
| Players | timing humanized by about 7–12 ms, velocity by about 0.03; strings start early by their attack time (60–80 ms) so they speak on the beat |
| Stage | violins left, violas center, cellos and basses right, harp right |
| Master | high-pass 28 Hz; −2 dB dip at 2.6 kHz (Q 0.8) to leave room for the narrator; +1 dB shelf at 9.5 kHz; glue compressor −24 dB, 1.7:1, 30/250 ms; lookahead limiter at −1 dBFS |
| Music stem | −16 LUFS on its own |
| Into the video mix | music at −24 LUFS before the ×0.7 in `encode.sh`; voice at −26.8 LUFS (ffmpeg `ebur128` on the whole voice track) |
| Ducking | `sidechaincompress=threshold=0.017:ratio=6:attack=25:release=700:knee=4`, keyed by the voice |
| Final | loudnorm −15 LUFS, true peak −1.5 dB (as the Riemann tour does) |

Measured on the whole Riemann tour: the voice sits 8.7 LU above the ducked
music while speaking, and the music rises about 8 LU between lines (6.5 LU on the
first minute, which Joel approved). On the music alone, the 2–5 kHz band is
11.3 dB under the 250 Hz–1 kHz band (round 2's synth score: 4.7 dB), and stereo
width (side over mid) is 0.66 (round 2: 0.12).

## Credit

End card and description:

> Music: "Lantern", written in code by Claude for joelisjoel. Piano: Salamander
> Grand Piano by Alexander Holm (CC BY 3.0). Strings and harp: VSCO 2 Community
> Edition by Versilian Studios (CC0).

Add other libraries if a piece uses them (D. Smolken double bass, CC0).

## Production

1. Get the libraries: `video/score-lab/tools/fetch_samples.sh` in
   `dendroslabs.github.io` (about 3.5 GB).
2. Write the cue as a module against the piece's `timing.json` (chapter
   starts, silent slots, when the voice speaks). `video/score-lab/cues/a_lantern.py`
   is the reference; every voicing is written out.
3. Render with `tools/render.py`, then check with `tools/check.py`: loudness,
   harsh band, stereo width, clicks, largest pitch shift. Claude can't listen,
   so Joel does one listening pass before anything is shared.
4. Mix with the ducking above and put the credit on the end card. The Riemann
   tour is the worked example: `video/riemann-tour/tools/score.py`,
   `tools/encode.sh`, and the `MUSIC` rows in `scenes/ch4.js`.
5. Record `Audio: style/audio/20261129a (Lantern)` in the project notes.

## Kept from 20261128a

- 48 kHz stereo AAC in the final .mp4; true peak below −1 dBTP.
- Keep stems (voice, music) with the project so a mix can change without a
  re-render.
- A song version of an essay stays a separate clip, never mixed into it.

## Files

- `README.md`: this page.
- `prompt.md`: the same conventions written as instructions for a prompt.
