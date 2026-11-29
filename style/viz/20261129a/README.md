# Viz style · 20261129a

## What changed (from 20261128a)

**Explain every thing to a newcomer.** Readers who don't know the field (Joel
asked for this on Riemann Proof Viz: "I know nothing about Lean") must be able
to read the map from the page alone. Source: `/riemann/`, Nov 29.

- **The popover names the kind of thing in plain words**, then its numbers,
  then what is inside it, counted by kind ("Inside: 9 theorems · 7
  definitions · 6 types · 8 instances"), with real names where the data has
  them.
- **For a link, show the real line that makes it** (`import New.Main`) and
  say which way it points ("Main imports New.Main").
- **A collapsed glossary in every popover**, "What do these words mean?",
  with one plain sentence per term that appears in that popover, and one
  line on how the pieces fit together.
- **A guided walk for newcomers is example 0**, "How to read this map",
  also linked from the HUD ("New to X? How to read this map ›"). Four or
  five steps, each flies to one real item, quotes a few lines of it, and
  explains one kind of thing; Back and Next buttons; the last step zooms out
  to the whole picture with its totals.
- **The About panel says what each kind of thing is** before it says where
  the data comes from.

Everything below is unchanged from 20261128a apart from the two bullets on
the popover and guided examples.

---

First version (20261128a): written down from Riemann Proof Viz (`/riemann/`, 3D) and the
P vs NP tug of war (`/pnp/`, 2D). `viz-kit.css` and `controls.ts` here turn
the shared parts into code; new visualizations should start from them.

## Page frame

- **Full screen.** The canvas fills the window; panels float over it.
- **Top left: HUD panel.** Breadcrumb (`joelisjoel / Projects / Item`), an
  amber monospace eyebrow, the current state (stage, date, who), then the
  key numbers in large tabular monospace. Semi-opaque dark panel, 12px
  corners, max 360px wide, so the picture stays visible behind it on a phone.
- **Bottom: control bar.** Play/pause (round, 44px), a scrubber with labeled
  stops under it, "Reset view". Fades into the picture from below; respects
  the safe areas (notch, home bar).
- **Under the control bar: one hint line** that lists every gesture in plain
  words, e.g. "Tap a dot to identify it · drag to orbit · pinch to zoom ·
  two fingers to pan · double-tap to fly in".
- **Popover** for a tapped thing: what kind of thing it is in plain words,
  its numbers, what is inside it by kind, then one or two action buttons
  ("Fly here", "Watch the cut ▶"), then a collapsed "What do these words
  mean?" glossary. × to close; Esc closes.
- **Guided examples** in a small menu: example 0 is "How to read this map"
  for newcomers, then two to four numbered stories, each with its date, that
  move the camera and play the relevant change.
- **About** in a `<details>`: what the dots and lines mean, where the data
  comes from, what is not yet verified.

## Gestures and keys

| Action | Phone | Desktop |
|---|---|---|
| Identify | Tap | Click (hover highlights, mouse only) |
| Orbit (3D) | One-finger drag | Drag |
| Pan | Two-finger drag | Shift-drag or right-drag |
| Zoom | Pinch, centered on the fingers | Scroll wheel, centered on the cursor |
| Fly to | Double-tap a thing | Double-click |
| Reset | Double-tap empty space | "Reset view" |
| Play/pause | ▶ button | Space |
| Step | Tap a scrubber label | ← → |
| Close popover | × or tap elsewhere | Esc |

A tap is a press that moves less than 8 device pixels and lasts under
500 ms; a double-tap is two taps within 320 ms. Picking uses an 18px radius
(16px in 2D) so fingers can hit thin lines.

## Motion

- Idle auto-rotate (3D) starts after 3 seconds without input, slowly
  (0.1 rad/s), and never while a popover is open or a finger is down.
- Camera moves ease; zoom interpolates in log space.
- `prefers-reduced-motion`: no auto-rotate, no animated flights (jump
  instead).

## Look

- Black or near-black ground. Each piece may have its own palette, but it
  always uses: a cool main hue for structure (violet or cyan), **amber
  (#FFB547) for emphasis and "look here"**, muted gray for secondary text.
  For two sides of a contest, blue (#4DA3FF) vs red (#FF5F64).
- Numbers: tabular monospace. Labels: system sans. Eyebrows: monospace caps.
- Glow is allowed in viz (not on site pages), but keep text crisp.

## Performance and loading

- Cap device pixel ratio at 2. Redraw only when something changed.
- Show a loading box with a progress bar and the download size
  ("Loading the import maps (12.6 MB)…"); keep buttons disabled until ready.
- Data lives next to the page (`data/`, `data.json`); no third-party
  requests (CSP `default-src 'self'`).

## Accessibility

- The canvas has an `aria-label` that says what it shows; update it with the
  current state where it changes (P vs NP does this).
- Every button has a text label or `aria-label`. Tap targets 44px.
