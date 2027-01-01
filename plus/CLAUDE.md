# Plus: notes for whoever picks it up

Plus is an adding game for young kids at joelisjoel.org/plus/: ten sums against the clock, on a
rocket trip from the Earth to the Moon. It's plain HTML, CSS and JavaScript with no build step.
Jekyll copies it as it is. These notes aren't published (`_config.yml` excludes them and `tools/`).

## Rules

- **No child's name or age** anywhere: on the page, in the code, in commits or PRs. Test players
  get made-up names ("Tester").
- **Everything stays on the device.** Players' names, times, badges and boards live in
  localStorage. Nothing is sent, and there's no analytics (no Tag Manager) and no outside request
  of any kind.
- **Its own strict CSP**, in `index.html`: `default-src 'none'; script-src 'self'; style-src
  'self'; img-src 'self' data:; media-src 'self'; connect-src 'self'; base-uri 'none';
  form-action 'none'`. Only loosen it deliberately. `connect-src 'self'` is for the voice clips.
- **Linked only from Math Games** (item `mathgames`, `projects/mathgames/`, the last item in
  Projects, folded, with no `updated:`). It's easy to find there, but not prominent. Don't add it to
  the homepage, What's new or `llms.txt` unless Joel asks.
- **Public text** (commits, PRs, the page) says "at Joel's request, <date>" for his asks, and no
  more than that.
- **Size**: the site is near GitHub Pages' 1 GB limit. The 111 clips are 0.91 MB. Keep additions
  small, and say how big they are in the PR.

## Files

| File | What |
|---|---|
| `index.html` | Five screens, shown one at a time: `home` (avatar and name, best time, badge shelf, level picker, Go, scores, sound, rename), `count` (3-2-1 lift-off), `play` (rocket trip bar, clock, the sum, the hint, the keypad), `done` (time and new-best trophy, stars, mastery bar, badges earned, again/home/scores) and `board` (this level's scores). Also the name dialog `nameBox`. |
| `plus.js` | All behaviour, one IIFE, no libraries. |
| `plus.css` | All styles, including the CSS starfield. It's dark only. Sizes scale with the screen's width and height (`vmin`, `vh`), so nothing scrolls. |
| `voice/` | The spoken clips: `n0.mp3` to `n108.mp3`, `go.mp3` and `best.mp3` ("New best!"). |
| `tools/voice.py` | Builds and checks the clips (not served). |
| `tools/test.js` | The browser test (not served). |

## How a round works (`plus.js`)

- **Levels** (`LEVELS`, picked on home, kept in the save):
  - Level 1: two numbers from 0–9, never 0 + 0.
  - Level 2: one number from 1–9 and one from 10–99, in random order, so answers run 11–108.
  - `makeRound(L)` never repeats a sum in a round, and never gives the same answer twice in a row.
- **The pad** takes up to `MAXLEN[level]` digits (2 or 3). An entry is checked once it has as many
  digits as the answer, so a short wrong answer (9 for 12) waits for a second digit. That's the
  same at both levels, and it was kept on purpose, Dec 31.
- **A wrong try** buzzes, clears the entry and, on the first miss of a sum, shows the hint (`drawHint`):
  - a number up to 9 as dots, five to a row;
  - a number of 10 or more as tens and ones: a rod of ten for each ten, then a short stack of ones,
    drawn to the same unit.
- **The clock** stops while the game cheers a right answer. A round's time is the thinking time only.
- **Stars:** 1 for finishing, plus 1 under 60 s (`STAR2`) and 1 more under 40 s (`STAR3`).
- **Badges** (`BADGES`) are counted per level: first round, no wrong tries, under 60, 40 and 30
  seconds, beat your best, and 100 sums.
- **Mastery** (`mastery(t)`) is shown on the done screen: `min(100, round(100 × (15 / t)^0.7757))`.
  - 15 s is 100%, 20 s is 80%, 30 s is 58%, 60 s is 34% and 120 s is 20%. It never reaches 0.
  - Both levels use the same scale. The bar shows this round, and a 🏆 tick marks the player's best
    for the level.
- **Boards** keep the 20 fastest rounds per level and show 10.

## Saved state

localStorage key `plus.v2`:

```json
{ "who": 0, "sound": true, "level": 1,
  "players": { "0": { "name": "", "lv": { "1": { "best": 25.3, "rounds": 3, "solved": 30, "badges": { "first": 3 } } } } },
  "boards": { "1": [ { "p": 0, "t": 25.3, "s": 3, "m": 0, "d": 1767225600000 } ] } }
```

- `who` is the avatar index (eight avatars, one player each).
- A board row is `p` player, `t` seconds, `s` stars, `m` misses and `d` the time it was played.
- `fromV1` turns a `plus.v1` save (from before levels, Dec 28–31) into level 1.
- "Clear scores" removes both keys.
- **If the shape changes again**, make it `plus.v3` with a `fromV2`, so nobody's scores are lost.

## Sound

- Web Audio only. The audio context starts inside the Go tap, because iOS needs a tap.
- `loadClips(level)` fetches the clips up to that level, once each: level 1 fetches 21, and level 2
  fetches 90 more.
- A clip that hasn't loaded plays a short tick instead, so a missing file never breaks a round.
- The other sounds (lift-off, the boop, star twinkles) are synthesized tones.
- The sound toggle on home is kept in the save.

## The voice clips

All 111 clips are in the house voice, Medi 20261223a. It's a Kokoro blend, styled by the house
voice tools in `joelisjoel/Saga` `style/voice/` (private).

- **`tools/voice.py` is the recipe.** It rebuilds any clip byte for byte as published (checked
  Dec 31), and `--check` runs two speech recognizers and the level checks on them. The docstring
  gives the steps and what it needs (a Saga checkout and the Kokoro and Whisper models).
- Each clip is "<Words>!" ("Thirty-four!", "One hundred eight!"), styled without fry, gravel or
  growl, trimmed, set to −18 dBFS active level, and saved as 48 kbps MP3.
- **Some numbers needed other takes** to be heard right (`SPECIAL` in the script):
  - n8 and the 80s (80–89 except 81) are cut from "Number. …", because "eight" alone reads as
    "I ate"; n66 is cut the same way;
  - n80 and n88 also use IPA with a clear t;
  - n5, n50 and n56 use speed 1.05, and n81 uses 0.95;
  - n6 and n56 are cut right after the final s;
  - n63 and n73 say the two words apart.
- **Before committing a new or changed clip:**
  1. build it into a scratch folder;
  2. run `--check` there;
  3. listen to it;
  4. copy only passing clips into `voice/`.
- **Known and left for a later pass:** n6 ends a little abruptly, and n8's final t has a slight hiss.
- The narration's voice needs no mention or credit anywhere, the same as the rest of the site.

## Testing

```bash
python3 -m http.server 8765 --bind 127.0.0.1 &    # from the repo's root
node plus/tools/test.js                           # PLUS=https://joelisjoel.org/plus/ for the live page
```

- It plays a full round at each level on iPhone 13, iPhone SE, 320×568 and iPad (both ways).
- Each round includes a wrong try, and the test checks the hint against the sum.
- It also checks:
  - a v1 save carries over;
  - both levels' ranges;
  - the mastery percent;
  - the two boards stay apart;
  - 21 then 111 clips are fetched, and all of them decode;
  - no console errors and no other host;
  - every screen fits without scrolling, with and without the trophy;
  - 99 + 9 = 108 fits at 320 px.
- Run it after any change, and on the live page after it merges.
- Run a Jekyll build too (see the site's CLAUDE.md).

## History

- Dec 28: first version, at Joel's request: ten one-digit sums, stars, badges and a score board.
- Dec 30: a space theme (starfield, a rocket from the Earth to the Moon), and the numbers re-voiced
  in the house voice.
- Dec 31: two levels, the tens-and-ones hint, the mastery bar and saves per level; clips to 108.
  All at Joel's request.
