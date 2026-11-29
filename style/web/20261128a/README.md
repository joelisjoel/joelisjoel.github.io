# Web style · 20261128a

First version: written down from the site as built (`assets/site.css`,
`_layouts/`, `_includes/`).

## Look

- **Dark by default.** Black page, near-white ink, one accent: teal. Teal is
  used sparingly: links, kickers, hovers, the active tab. A light palette
  exists in `site.css` for a future theme switch; it isn't used yet.
- **Flat.** No gradients, drop shadows or glow on site pages. (Visualizations
  may glow; see `viz/`.)
- **Type:** Inter (system fallback) for everything; system monospace for
  meta lines, dates and numbers.
- **Corners:** 14px cards, round pills for buttons like "Link me".
- **Images:** 640x360 JPEG thumbnails (16:9); 400x400 for About items. Strip
  metadata, location above all, before committing.

Tokens are in `tokens.css` here, copied from `assets/site.css`.

## Layout and navigation

- Top bar: menu button (left), then the `joelisjoel` wordmark.
- Sticky section tabs under it (Thoughts, Projects, About, Archive) plus a
  "Link me" pill on the right.
- Site menu: a left drawer, **closed by default**, listing Home, each
  section, each item and each item's own page. Closes on link, backdrop or Esc.
- Breadcrumbs on every page below the homepage: `Home / Section / Item`.
  Standalone pages (visualizations) show `joelisjoel / Projects / Item` in
  their own type.
- Footer: social icons, "All my links", Archive.

## Content rules

- Sentence case for headings and buttons.
- One page per item, with a ~200-word article and one call-to-action button.
- Placeholders are marked `todo: true` and look dashed; never fake a logo or
  image to fill a gap.
- Only the site's own files load (CSP). Third-party scripts, fonts and images
  are off by default; the one exception is the YouTube privacy-enhanced
  player.
- No last name, email, phone or address on the site unless Joel asks.
