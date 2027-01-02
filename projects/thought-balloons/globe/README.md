# The Thought Balloons globe

What the world read on Wikipedia, day by day, as balloons over a globe:
https://joelisjoel.org/projects/thought-balloons/viz/

## What each mark shows

Every mark is data unless it says "layout only". The rules are in `app.js`; the
numbers come from `data/`, built by `../data-tools/`.

| Mark | Shows | Rule |
|---|---|---|
| A balloon | one topic (an article in every language it's written in), or one word from the titles, on one day | `data/topics*.json` |
| A balloon's size | reads that day. Its area is in proportion to them: four times the reads, four times the area | radius `0.13 * sqrt(reads / ref)` of the globe's radius, with nothing added and no smallest size. `ref` is fixed for each view, so sizes compare between days. A balloon with a few hundred reads is a speck; its string shows where it is. In the hour-by-hour view it's a language's reads that hour, `0.1625 * sqrt(reads / ref)` |
| A balloon's size, noosphere view | its highest day in the three weeks before, by the same rule. It shrinks away only when it leaves | |
| Size between two days | the change from one day to the next, while the days play | `frameBalloons` |
| A balloon's place | the average of the country points its readers read from, weighted by reads, from its eight biggest countries. It can land in the middle of an ocean | |
| A small shift in place | layout only. Balloons read almost only in one country would share one point, so each moves up to 4 degrees in a fixed direction | `scatter` |
| A balloon's height | how far apart its readers are | see "Height" below |
| String, and the glow at its foot | the place on the ground under the balloon. The glow is one size for all: it carries no number. In the noosphere view a balloon near its peak is tied, and a fading one lets go and trails a short tail | |
| A balloon's color | its kind: film and TV, music, news, tech and science, sport, places and ideas, or other. For words, paler means more widely read. In the hour-by-hour view, one color for each language | `KIND_HEX` |
| Amber | the balloon you chose | |
| Faint balloons | every balloon outside the day's top five, or outside the kind you lit up. They fade so the named ones can be read | |
| A number and a name | the day's five biggest jumps above their own usual level, with the reads and how many times the usual that is. Topics about a crime's victims keep their balloons but are never among the five | `picks` in the data; `../data-tools/picks.py` and `victims.py` |
| A thin line from a name | the name was moved to a free spot; the line leads back to its balloon | layout only |
| Line and dots on the ground | the chosen balloon's place on each of the 45 days before. Bigger and brighter only means later: these dots carry no number of reads | |
| "Its year": a line through bigger dots | the chosen balloon's place each month it was among the balloons on two days or more. A dot's area is in proportion to that month's reads | radius `6 * sqrt(reads / its biggest month)` pixels |
| The ring on one of those dots, and the white dot that runs along the line | the month the drawing has reached. One size: no number | |
| Small dots around that line | its place on each day | |
| Tennis line | the average place of the readers of tennis players' pages, each month. One dot size; the latest month is bigger | `trails` in `data/season.json` |
| Dots near the center of all reading | the average place of all Wikipedia reading, one dot a day: cyan for weekdays, amber for weekends. The two rings are the year's weekday and weekend averages. One size for all days | `world` in `data/season.json` |
| The strip under the globe | each kind's share of the day's balloon reads, averaged over 7 days | `data/season.json` |
| Bars in a balloon's card | its reads on each day of the year it was a balloon, in proportion to its own biggest day. A bar is at least one pixel tall, so that a quiet day shows. The amber line is the day on screen | `drawSpark` |
| Hidden balloons | traffic that is probably automated, hidden until you choose to show it, and never a star or in the top five. Most are found by rules: one country gives most of a page's reads in a language it hardly reads, or several times its usual day. Seven were marked by hand on January 1, 2027: unrelated pages on Chinese Wikipedia that rise and stop together, each day with nearly the same mix of countries, and under 1% of it from Taiwan, which usually gives 87% of Chinese Wikipedia's reads. Six of them are in the days this globe shows | `unusual` in the data; the rules and the list are in `../data-tools/unusual.py` |
| A star (noosphere view) | one past burst: a day with 100,000 reads or more and at least 8 times the usual. Its place is its readers' average that day, moved up to 2.5 degrees so that stars over one country don't share a point | `sky` in `data/season.json` |
| A star's size | the burst's reads, by area | `36 * sqrt(reads / the biggest burst)` pixels across, with nothing added |
| A star's brightness, and the glint on the biggest | more reads, brighter. It isn't proportional, and a star dims a little as its burst gets older | |
| A star rising | layout only: it grows and climbs into place over three days after its burst | |
| How far up a star sits | layout only: 0.92 to 1.04 of the sky's radius, fixed for each star, so that they don't overlap | `starShell` |
| Dashed rings (noosphere view) | where a balloon has lost half, 7/8 and 63/64 of its peak reads | `drawRings` |
| The dark side of the globe | night at that hour (hour-by-hour view only) | |
| Country borders | the map (Natural Earth) | `data/borders.json` |
| Grid lines, the rim's glow, the specks far behind the globe | layout only | |

## Height

Height is a shaped curve of how far apart a balloon's readers are. **It isn't
proportional:** a balloon twice as high is more widely read, but not by exactly
twice.

- **Spread** is 1 minus the length of the average above. It's 0 when every read
  comes from one country, and 1 when the readers balance out around the whole
  globe. The largest in the data is 0.925.
- **Since January 1, 2027** the center of a balloon sits this far above the
  ground, in globe radii, where `r` is the balloon's own radius:

  `0.012 + 1.05 * r + 0.95 * (1 - exp(-(spread / 0.42)^1.6))`

  The curve is nearly flat at zero, so a topic read in one country rests near
  the ground. It's steep in the middle and levels off at just under one globe radius.
  The term in `r` only keeps a big balloon clear of the ground.
- **From December 23 to 31, 2026** the last term was `0.5 * spread^0.75`. A topic
  read in one country looks lower now, and one read around the world about twice
  as high.

| Spread | For example | Height before | Height now |
|---|---|---|---|
| 0.06 | read almost only in one country | 0.07 | 0.05 |
| 0.20 | | 0.16 | 0.26 |
| 0.29 | the middle topic read in 100 countries or more | 0.21 | 0.41 |
| 0.50 | | 0.31 | 0.71 |
| 0.925 | the most spread out | 0.48 | 0.93 |

Heights in the table leave out the balloon's own radius.

**In the noosphere view height means something else:** how many times a balloon's
reads have halved since its highest day in the three weeks before, 0.14 of a globe
radius for each halving.

The first version, at `../globe1/`, keeps the old rule.

## Changes to the sizes

On January 1, 2027, four sizes were put in proportion to their numbers:

- **Stars** had a constant added (`3 + 21 * sqrt(…)`), which made small bursts look
  too big beside large ones.
- **Month dots** had one too (`2.4 + 2.4 * sqrt(…)`), and the latest month was always
  drawn large.
- **Balloons** had a smallest size (0.0035 of the globe's radius). About one topic
  balloon in eight was drawn at it, whatever its reads.
- **The glow at a string's foot** grew with the balloon, though it stands for no number.
  Now it's one size.
