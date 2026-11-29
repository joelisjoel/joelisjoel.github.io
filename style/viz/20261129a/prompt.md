# Prompt: joelisjoel visualization (style 20261129a)

Build this visualization in the joelisjoel house style for interactive viz:

- Full-screen canvas on a black ground. Start from
  `/style/viz/20261129a/viz-kit.css` (frame, HUD, control bar, popover) and
  `controls.ts` (gestures and keys); don't reinvent them.
- Top-left HUD panel: breadcrumb `joelisjoel / Projects / <title>`, an amber
  monospace eyebrow, the current state, then the key numbers in large
  tabular monospace. Keep it under 360px wide so the picture shows on a phone.
- Bottom control bar: round 44px play/pause, a scrubber with labeled stops,
  "Reset view", and one hint line naming every gesture in plain words.
- Gestures: tap to identify (18px pick radius), drag to orbit, pinch or
  wheel to zoom at the fingers/cursor, two-finger or shift-drag to pan,
  double-tap to fly in, double-tap empty space to reset. Keys: Space
  play/pause, ← → step, Esc closes the popover.
- A tapped thing opens a popover: what kind of thing it is in plain words, its
  numbers, what is inside it counted by kind (with real names where known),
  one or two action buttons ("Fly here", "Watch the change ▶"), and a collapsed
  "What do these words mean?" glossary with one plain sentence per term. For a
  link, quote the real line that makes it and say which way it points.
- Write for a reader who knows nothing of the field. Example 0 in the menu,
  also linked from the HUD, is "How to read this map": four or five steps,
  each flying to one real item, quoting a few lines of it and explaining one
  kind of thing, with Back and Next, ending on the whole picture and its totals.
- Then two to four guided examples in the same menu, each a short story with a date.
- Palette: one cool main hue for structure, amber (#FFB547) for emphasis,
  muted gray for secondary text; blue (#4DA3FF) vs red (#FF5F64) for two
  sides of a contest. Glow is fine; text stays crisp.
- Idle auto-rotate after 3 s at 0.1 rad/s; none under prefers-reduced-motion.
- Cap device pixel ratio at 2, redraw only on change, show a loading bar with
  the download size, load nothing from third parties.
- Phone first, then check desktop: both must work with only the hint line as
  instructions.
