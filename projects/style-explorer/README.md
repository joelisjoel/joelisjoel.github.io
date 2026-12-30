# Style explorer

`/projects/style-explorer/`: ten "this or that" picks of how our data
videos look: the preference test Joel asked for on Dec 27, beside a study
of how six explainer channels look. Phone-first. Each step plays
the same short clip two ways; the viewer taps the one they'd rather watch.
Three options take two picks (the favourite meets the next one), four take
three. The page doesn't say which option is the house look today until the
end, so the test stays blind.

**Exception to the site's analytics rule: this page loads no Tag Manager.**
A page that asks visitors for their preferences doesn't track them (the
site's `CLAUDE.md`, Analytics).

**The picks live only in the address** (`#view=pick|result&ground=…&palette=…`,
plus `same=`, the letters of the dimensions where every round was "Same to
me", so a tie isn't counted as keeping today's look;
read and written by the pinned `viewlink.js`). Nothing is sent or stored:
the page has no analytics, no cookies and loads nothing from another site
(`connect-src 'none'`). That is on purpose, unlike the other full-screen
views, which load Tag Manager: a preference test should not track the person
taking it. To hand in a set of picks, share or copy the link (the house
Share menu: Share…, Copy link, Download picture; no X entry, since there is
no written post).

## The ten dimensions

| Key | Dimension | Options (first = today) |
|---|---|---|
| `ground` | Ground | black · navy · paper |
| `palette` | Palette | neon (cyan, amber) · violet (the viz kit's) · sunset (rose, gold) · ink (slate, amber) |
| `face` | Title face | unbounded · bricolage (Bricolage Grotesque) · slab (Zilla Slab) |
| `captions` | Captions | band · words (word by word) · keywords |
| `glow` | Glow | neon · soft · flat |
| `pace` | Pace | steady · quick · slow |
| `density` | Focus | balanced · hero (the rest dimmed) · all (the non-primes too) |
| `weight` | Mark size | regular · fine · bold |
| `camera` | Camera | still · drift · push |
| `card` | Title card | veil (title left) · centre (over a blur) · band (across the bottom) |

The study's first draft had **texture** (clean, film grain, paper) in place
of mark size. It came out: grain and paper are marks that show no data, which
the house rule "faithful to the data" (viz 20261228a) doesn't allow.

## What each mark shows

The scene is the same in every option: the whole numbers 1 to 10,000 on a
Sacks spiral, computed in the page (`app.js`, a sieve; no data file).

| Element | Shows |
|---|---|
| Dot position | the number *n*: distance √*n* from the centre, angle 2π√*n* (so every square lands on one ray) |
| A field-coloured dot | a prime (all 1,229 primes up to 10,000, none left out) |
| A gold dot | a prime of the form *n*² + *n* + 41 (86 of them up to 10,000); Euler's formula, prime for every *n* from 0 to 39 |
| A faint dot (Focus: "Everything" only) | a number that isn't prime |
| Dot size | nothing: every prime is drawn the same size; gold dots are 1.25× so they read as the thing to look at. Mark size scales all dots together |
| Brightness of the field dots | nothing about the numbers: the Focus dial sets how far they step back from the gold (0.22, or 0.78) |
| Colour (palette) and glow | which group a dot is in (prime, gold, not prime); the hues themselves are the dial |
| Growth from the centre | number order: a circle of radius *r* shows every number up to *r*² |
| Camera move | layout only: the whole picture moves together; no mark moves against another |
| Title card, captions, corners | the frame, not data. The title card holds the money shot (the end of the camera move, fully grown) for 1.5 s, then fades into the clip, as in video 20261228a. The corners are the house two-corner credits |

Words on screen: "Why do primes line up?", "The primes up to 10,000,
wound into a spiral", "Each dot is a prime, wound out from 1 in a spiral.",
"The gold dots are n² + n + 41: prime for every n from 0 to 39." The 39 is
computed (`eulerRun - 1`); 1,229 and 86 are `STYLEX.counts` in the page.
Euler gave the formula in 1772.

## Files

| File | What |
|---|---|
| `index.html` | the page, its CSP and its words |
| `app.js` | the data, the drawing, the test |
| `viewlink.js`, `viz-kit.css` | pinned copies of the house viz style 20261230a (origin in line 1; `vz-scroll` on `html` and `body` lets the page scroll): shared links carry Analytics' tags, `utm_source` the way it was shared, `utm_medium=share` and `utm_campaign=style-explorer` |
| `fonts/` | Unbounded 800 (from the house video kit), Bricolage Grotesque 800 and Zilla Slab 700 (from Fontsource), each with its SIL Open Font License |
| `card.jpg` | the social card: today's look, frame one |

## Testing

`window.STYLEX` gives the dimensions, the picks, the view, the pair on
screen, the counts and `choose(value)`. Serve the repo root
(`python3 -m http.server`) and open `/projects/style-explorer/`; Jekyll isn't
needed.
