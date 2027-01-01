# The Thought Balloons globe, first version

The globe as it was first published, on December 23, 2026, with only the word and topic filters added since:
https://joelisjoel.org/projects/thought-balloons/globe1/

The current one is at `../globe/`, with its own map.

## What each mark shows

Every mark is data unless it says "layout only". The rules are in `app.js`; the
numbers come from `data/`.

| Mark | Shows | Rule |
|---|---|---|
| A balloon | one topic (an article in every language it's written in), or one word from the titles, on one day. In the hour-by-hour view, one language's Wikipedia | `data/topics*.json`, `data/words*.json`, `data/loop.json` |
| A balloon's size | reads that day, or that hour. Its area is in proportion to them, down to a smallest size | radius `0.13 * sqrt(reads / ref)` of the globe's radius, `0.1625 * sqrt(reads / ref)` hour by hour. `ref` is fixed for each view |
| The smallest size | keeps the quietest balloons in sight, so those don't compare: all topics under about 1,300 reads are drawn alike | 0.0035 of the globe's radius; 0.006 hour by hour |
| A balloon's place | the average of the country points its readers read from, weighted by reads, from its eight biggest countries. It can land in the middle of an ocean | |
| A small shift in place | layout only. Balloons read almost only in one country would share one point, so each moves up to 4 degrees in a fixed direction | `scatter` |
| A balloon's height | how far apart its readers are: low for one country, high for many | the center sits `0.012 + 1.05 * r + 0.5 * spread^0.75` globe radii above the ground, where `r` is its own radius and `spread` runs from 0 (one country) to 1 (all around the globe). Not proportional. The current globe has a taller rule |
| A balloon's color | how widely it's read, by the same `spread`. In the hour-by-hour view, one color for each language | `spreadColor` |
| Amber | the balloon you chose | |
| String, and the glow at its foot | the place on the ground under the balloon. The glow is a little wider under a bigger balloon, but it isn't to scale: it carries no number | |
| A name and a number | the biggest balloons that have room for a label, and their reads | |
| The dark side of the globe | night at that hour (hour-by-hour view only) | |
| Country borders | the map (Natural Earth) | `data/borders.json` |
| Grid lines, the rim's glow, the specks far behind the globe | layout only | |
