# P vs NP: the tug of war

The page: https://joelisjoel.org/projects/pnp/tug/

## What each mark shows

Every mark is data unless it says "layout only". Nothing is placed at random.

The rope (live):

- Knot, left to right: Not equal's share of the tasks the two sides have settled since midnight on Dec 27, Pacific time. The amber stem is the exact place.
- Rope: a plain scale from "all Equal" to "all Not equal", with a tick at each tenth and longer ones at the ends and the half.
- Dot: one settled task. Its color is its side: bright when the result passed the Lean checker (a proof or a refutation), darker when it's an answer OpenGoat accepted. Every dot has the same size and the same area around it.
- Block of dots, height: the clock hours it covers, one at first and more as days are added; the caption says how many. Newest is at the top.
- Block of dots, width: how many tasks that side settled in those hours.
- A dot's place inside its block: results that passed the checker are packed first, from the middle out, then the accepted answers. Within each kind the order carries no data.
- The two bars under "Two ways to count": each side's share of the same settled tasks, once for those that passed the checker and once for the accepted answers. The pale line is half each. Same colors as the dots.
- The two bars under "New work, or signed off?": the tasks each side has settled since the pause, both on one scale. The filled part was done since the pause. The outlined part was finished before it and logged only now.
- Time in the picture is when OpenGoat's log counted a task, not when the work was done.
- Middle lane: the clock. With more than one day, a line marks midnight, Pacific time, and the numbers are the tasks each side settled that day. The latest day runs to the last time we read the log. The top block runs to the same moment, so it can cover a little more or less than the others; its width is still tasks per hour.
- Dashed break across the time line: a run of a day or more in which neither side settled anything, left out of the scale. It's labeled with its first and last
  hours. Its height is layout only, and the hours in it don't count toward any block's height. Now there is one: Dec 29 to 31, while OpenGoat was paused.
- Gap between the two sides: layout only, room for the clock.

The field (Dec 12, and its replay):

- Dot or square: one lemma in OpenGoat's record. Blue is Equal, red is Not equal.
- Height on the field, in the end zones and in the stands: the lemma's place in OpenGoat's record for its side, first at the top.
- Zone (field, end zone, stands): open, proved and in service to an open lemma, or out of play.
- Distance to the middle, on the field: our score of how far up a lemma stands (0.12 for being open, up to 0.5 for the proved work under it, up to 0.38 for its reach: naming P vs NP, or how many open lemmas build on it).
- Distance to the middle, in an end zone: service, the best strength of an open lemma it supports.
- Size, brightness and halo of a field dot: strength, our score. The size is to scale: the radius is 4.7 × the square root of the strength, in pixels with the whole field in view, so twice the area is twice the strength. The halo starts at 0.35 and the white center at 0.5.
- Size and brightness of an end zone dot: service. The size is to scale on its own, smaller scale: the radius is 2.8 × the square root of the service. The brightness stops rising at 0.6.
- Two exceptions to scale: in the replay a dot is never under 0.5 pixels, and on a tour stop the claims it names are never under the stop's own smallest size.
- Open ring near the goal line: a parked (blocked) lemma. Its distance is the same score, on a compressed scale.
- Thin line: an open lemma rests on the lemma at the other end. Brighter means the open lemma is stronger.
- Row in the stands: a slice of the record, as long as its count of lemmas out of play. Side color is proved, white is refuted, gray is withdrawn, always in that order.
- Truth's block: one square per item in its record, in the record's order, down then across. Pale is proved. Amber is everything else: open, in work, blocked, withdrawn or refuted. The block's shape is layout only.
- Knot on the field: each side's share of the total pull on Dec 12.
- Dashed line: the middle of the field, equal pull.
- Motion in the replay: a lemma moving from one zone to the next, at the time its status changed. Birth times are estimated.
- Amber ring: the lemma you picked.
- On a tour stop: the claims the stop is about keep their light, the smallest drawn larger so one alone can be seen. The rest dim.
- Up close (tap a dot): the claims it rests on, below it row by row from the left in the order they were filed, and the one it serves above. There, place
  means nothing else. White is open, a white square is refuted, gray is closed without a result.

## Data

- `live.json`: the rope. Counts only, one entry per block of hours, from [OpenGoat's public log](https://data.pequalnp.com/c/pnp/events.json).
- `tug_v2.json`: the field, OpenGoat's record of Dec 12, 2026, with our score for each lemma. `tug_hist.json`: its replay from Dec 7.
- `walk.json`: the tour's stops, and which lemma each one serves.

Where each number comes from, and the scripts that build these files:
https://github.com/joelisjoel/joelisjoel/blob/claude/p-np-project-overview-vf39gz/pnp/pages/tug_v2.sources.md
