# Prompt: joelisjoel video (style 20261128a)

## Production method (do not skip)

Make this video entirely as code, not as AI-generated video or image clips:

- Write the animation as a program (Manim for math and geometry; p5.js or
  Remotion otherwise; or screen-capture the live visualization page).
- Break it into scenes. One encoded file per scene, all at the same size,
  frame rate and encoder settings; join with ffmpeg concat and `-c copy`,
  then add audio with `-c:v copy`.
- Put colors, type, easing and timeline helpers in one shared module.
- Render frames separately from encoding, so a stopped render can resume.
- Narration: use a local TTS (e.g. Kokoro) unless a specific voice service
  is named. Voice: see `/style/voice/20261128a/prompt.md`.
- Before the full render, draw the busiest frames at full size and check
  them. After it, confirm transitions land, nothing clips or overlaps, and
  the runtime matches the target.
- Deliver the .mp4, a poster JPEG, the scene sources and the script.

## Format

- Essay: 1920x1080, ≤ 3:00. Viz clip: 1280x720, 45–90 s.
- H.264, 30 fps, yuv420p, AAC 48 kHz stereo, `+faststart`.

## Style (default; may be overridden)

- Palette: TRON (1984): black ground, cyan and electric-blue glowing lines,
  thin glowing grid geometry, amber/orange accent for emphasis.
- Motion: fast cutting, 2–5 s scenes, hard cuts or quick wipes, sustained
  energy.
- Type: monospace or geometric sans, neon treatment.
- Essays open with a silent 5 s cold open (title from frame one, one typed
  line) and end on a 3 s end card with one line inviting replies.
- Every on-screen fact needs a source; never put a paraphrase in quotes.
- Music: see `/style/audio/20261128a/prompt.md`.
