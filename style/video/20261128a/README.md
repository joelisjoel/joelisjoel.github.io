# Video style · 20261128a

First version: written down from the "Hunt for Pi" video prompt template
(Drive) and the published videos (`/videos/`: Pascal's Bunker, Riemann Proof
Viz, the P vs NP daily clips).

## Formats

| Use | Size | Length |
|---|---|---|
| Essay video (Thoughts) | 1920x1080, 16:9 | ≤ 3:00 (X Premium native upload limit for these) |
| Viz clip (Projects) | 1280x720, 16:9 | 45–90 s |
| Square social cut (optional) | 1080x1080 | ≤ 60 s |

Encoding, all formats: H.264, 30 fps, yuv420p; AAC 48 kHz stereo; `.mp4`
with `-movflags +faststart`. A poster frame ships beside each video as
`<name>-poster.jpg` at the same size. Daily clips of a living viz are named
`<slug>-yyyy-mm-dd.mp4`.

Recent P vs NP clips moved from square (720 and 1080) to 16:9 on Nov 28;
16:9 is the default from here.

## Look

- **Palette (default):** TRON (1984): black ground, cyan and electric-blue
  glowing lines, thin glowing grid geometry, amber/orange for emphasis or
  contrast. A viz clip uses its viz's own palette instead (see `viz/`).
- **Type:** monospace or geometric sans with a neon treatment matching the
  palette. Big numbers on screen, tabular.
- **Motion:** fast cutting. Scenes of 2–5 s, hard cuts or quick wipes, not
  long fades; keep the energy up rather than lingering.

## Structure

- **Cold open (essays):** a silent 5 s hook with the title on screen from the
  first frame and one typed line (a quote or a claim) that makes the
  question.
- **Chapters** with on-screen headers; each line of narration has an id and
  a timestamp in the script (`p1 · 0:05`), so edits stay surgical.
- **End card:** held 3 s, the title plus one line that invites a reply.
- **Sources:** every on-screen fact has a source listed in the script doc and
  in the video's description. Paraphrases never go in quotation marks.
- **Disclosure:** "Narration is a synthetic voice" in the description when
  the voice is synthetic.

## Production method

- Make the video as code (Manim for math and geometry, p5.js or Remotion for
  the rest, or film the live viz page), not AI-generated footage.
- One scene per file, all with the same size, frame rate and encoder
  settings; join with ffmpeg's concat demuxer and `-c copy`; add sound with
  `-c:v copy`. Keep rendering and encoding separate so a stopped render
  resumes.
- A shared module for colors, type, easing and timeline helpers, so a style
  change happens in one place.
- Before the full render, draw a few frames at full size at the busiest
  moments and look at them. After it, check transitions, clipping and total
  runtime against the target.
- Deliver the .mp4, the poster, the scene sources and the script.
