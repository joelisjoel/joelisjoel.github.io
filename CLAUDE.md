# joelisjoel.org

Joel's personal site. GitHub Pages builds the `main` branch with Jekyll and
serves it at joelisjoel.org (joelisjoel.com redirects there via Squarespace).
Pushing to `main` publishes within about a minute.

## Where things live

| Path | What |
|---|---|
| `_data/home.yml` | **All homepage content**: hero, sections, items, articles, social links. The copy comes from Joel's "Joel Is Joel Visual Resume" deck (Google Slides); keep the deck's order |
| `index.html` | Homepage template (hero, What's new, then one block per section) |
| `about/`, `thoughts/`, `projects/`, `archive/` | Section pages; each just names its section |
| `_layouts/default.html` | Page shell: head, top bar, sticky section tabs, footer; the footer ends with a faint Edit on GitHub pencil, bottom right (`_includes/edit-link.html`, web style 20261230a; at Joel's request, Dec 29), which opens the page's file, or `_data/home.yml` for pages built from it |
| `_layouts/section.html` | Full section page: every item plus its `more` text; with `page_style: gallery` on the section (Projects), a grid of equal cards (`_includes/gallery-card.html`: thumbnail, meta, title, tagline; a project with a `hashtag:` is titled by it, `#TreeOfMath`, with its name under it, as on its own page: Joel, Dec 30) that open each item's page instead |
| `_layouts/item.html` | One item on its own page, `/<section>/<id>/` (stub files hold only front matter); an item with `versions:` lists them below its article, newest first (`_includes/versions.html`) |
| `_includes/card.html` | One homepage card; `home-section.html` is one homepage section; `thumb.html` is the shared thumbnail (image, letter mark or icon) |
| `_includes/whats-new.html` | "What's new" at the top of the homepage, above Projects: the first lines of `whats_new` in `home.yml`, the rest folded (one line is `news-line.html`) |
| `_includes/entry.html` | One item on a section page: thumbnail, tagline, full article (`more`, Markdown) and its link button (`cta`); its Older videos row is `older-videos.html` (shared with versions) |
| `_includes/versions.html` | An item's versions on its own page: an index, then one section per version (see Versions below) |
| `_includes/icons/*.svg` | Brand icons (Simple Icons, CC0) |
| `assets/site.css` | All styles; dark by default (a light palette is kept for a future switch) |
| (house style) | **Not in this repo.** The versioned house style (`web/ viz/ video/ audio/ voice/`, dated folders like `20261128a`) lives in `style/` of `joelisjoel/Saga` (private), moved there 2026-12-12. Start new visualizations, videos and sound from the current version in its `style/README.md`. A page that needs the shared code carries a pinned copy next to itself (e.g. `projects/treeofmath/tree/viz-kit.css`) |
| `images/home/` | Card thumbnails, 640x360 JPEG |
| `images/versions/` | Pictures for item versions that have no video yet, 1280x720 JPEG |
| `projects/<project>/` | **One folder per project** (see Project layout): `index.html` is the landing page, `videos/` every cut of its videos, `<page>/` each sub-visualization |
| `projects/riemann/` | Riemann Proof Viz: the item page plus one full-screen view per version, `jellyfish/`, `knowtree1/`, `knowtree2/`; `viz/` is a stub to the newest (notes: `projects/riemann/CLAUDE.md`) |
| `projects/riemann101/` | Exploring the Riemann Proof (item `riemann101`; "Riemann for High School" until Dec 29, when Joel renamed it; the address stays): a series of explainer videos on one page, first episode at the top; sources and scripts are in dendroslabs `video/riemann-hs/`; `viz/` is a stub to Riemann's newest view, and `/riemann101/` is the short link |
| `projects/pnp/` | P vs NP (item `pnp`): the item page plus one full-screen view per version, `viz/` (the prize in the middle), `tour/` (the guided tour), `tug/` (the tug of war) and `tug1/` (the first view, frozen at the record of Dec 6); generated from `joelisjoel/joelisjoel` `pnp/` (notes: `projects/pnp/CLAUDE.md`); `/pnp/`, `/pnp/tug/` and `/projects/pequalsnp/` are redirect stubs |
| `projects/treeofmath/` | The Tree of Math (item `treeofmath`; until Dec 29 the Left to Solve tree at `projects/lefttosolve/`; Left to Solve, lefttosolve.com, is now one of its sources): the item page, `viz/` (the interactive tree), exported from the staging repo, and `tree/` (the first tree) (notes: `projects/treeofmath/CLAUDE.md`). `/treeofmath/` is its short link, and `/mathtree/` a second one. Redirect stubs: `/projects/treeofmath/vis/` (and its `levels/`), `/projects/treeofmath/viz/levels/`, `/lts/`, `/projects/lefttosolve/` (and its `math/`, `tree/`), `/projects/left-to-solve/`, `/projects/learntosolve/` (and its `tree/`). **`projects/lefttosolve/videos/` still serves the posted videos: don't move it** |
| `projects/knowledgetree/` | The Tree of Knowledge (item `knowledgetree`): the project page, `viz/` (the 3D tree on a wide screen, one level at a time on a phone) and `data-tools/` (its build script, not served) (notes: `projects/knowledgetree/CLAUDE.md`; what each mark shows: its `README.md`). `/knowledgetree/` is its short link |
| `projects/consciousness/` | History of Consciousness (item `consciousness`), a draft: the project page and `viz/`, the machine consciousness debate as a tree, exported from `joelisjoel/joelisjoel` `consciousness/` (notes: `projects/consciousness/CLAUDE.md`). `/consciousness/` is its short link |
| `riemann/` | `data/` for the jellyfish and knowtree1 (loaded by absolute path), and redirect stubs for the old addresses (`/riemann/`, `/riemann/stack/`, ...) |
| `assets/redirect.js` | Redirect stubs for moved pages: keeps `?query` and `#hash`, which a meta refresh drops |
| `llms.txt` | Plain-text summary for AI assistants, generated from `home.yml` |
| `linkme/` | Standalone links page (replaces Linktree); plain HTML |
| `swarm/` | Standalone page: "Data Arts Swarm" (retitled at Joel's request, Dec 31), the studio drawn as a swarm (Joel, Dec 26; redrawn at Joel's request, Dec 29, in the style of Daemon Swarm, MIT): a force map in plain SVG drawn by `swarm/app.js`; redrawn at Joel's request, Dec 30: Daemon Swarm's light page and muted palette, the inputs (Joel, the desk) as bars across the top and the outputs (joelisjoel.org, Joel's posts) as bars at the bottom, round agents coloured by family whose **area is each agent's share of the tokens it wrote** (output tokens over the same hours as the messages, relative to the busiest, `tokens:`; Ops' rule, Dec 30: cache writes after a quiet spell or a summary measure the gap, not the work), exactly in proportion with no minimum radius, hollow at one fixed size with no count, a ring for the share of the last 30 days each ran, and **bundles of thin lines for messages** (`messages:`, one line per `message_unit` messages one agent sent another, in the sender's colour); no moving dots; the wiring follows a dragged circle; the map's height fits the phone's screen below its top. Three views (Families, Traffic, All), and Growth, a time-lapse of each team appearing on the day it started (Dec 30; a stretch with no team starting passes as at most a week, Dec 31). **Playback** (at Joel's request, Dec 31): with a `daily:` block in the roster (`from`, `days`, and `messages` as `[from, to, [one count per Pacific day]]`, counted by the sender), a strip under the map plays the messages a day at a time and loops, the bundles adding up a window of 1 to 7 days (no more than `days`, which runs from 2 up) ending on the day shown, with one small bar per day along the day slider, scaled to the busiest day; a count is `null` on a day the sender's record doesn't cover: that day is a gap, left out of every sum, and a card names it (the rules are in the roster's comment); circle size stays the share over the hours above; no autoplay with reduced motion; a tap on a circle or a line pauses it, and Growth shows the hours above. Without `daily:` there's no strip. `since:` is the Pacific date each team's own chat started (Ops, Dec 31). **A tap on a circle or a line opens a card** in the corner of the map away from it (at Joel's request, Dec 31; Growth's day shows there too): its family, its share of the tokens and the hours they count, its ring's 30 days, its messages, what its colour means (each family's `about:` in `_data/swarm.yml`, words only) and its page's link; a line's card gives the messages each way. Nothing goes on the card that isn't already on the page. **Its roster is `_data/swarm.yml`** (Ops, Dec 30): the agent count, the window, the stamp and the map all come from it, so **a new team is one line there**; bump its `as_of:` when you change it. **Token shares and message counts are real data, relative only** (Ops, Dec 30): both from each agent's own transcript over the same window, every model call and message counted once (`tokens_measure:` names what circle area counts); no totals, costs, session ids or times on the page, and no raw totals in the repo (Quality checks them privately). Its own strict CSP (`script-src 'self'`, its pinned Bricolage font in `swarm/fonts/`), no analytics, not linked from the homepage. **Names, not jobs** (at Joel's request, Dec 31): team names stay, but nothing on the page spells out how the studio runs: no table of jobs, no steps of how a piece goes live, no `role` lines in the roster (its data is in the page's source too), and a family's `about:` names its colour and members, not what they do. **No plan arrows** (at Joel's request, Dec 31): the only lines on the map are measured messages, so there's no Channels view and no flow list in `swarm/app.js`. **Only the studio's agents** (Ops, Dec 29): no other chats, no session ids, no times beyond the start dates, no place names. Keep the studio's codename, Joel's whereabouts and pronouns off it |
| `plus/` | Standalone page: Plus, an adding game for young kids (Joel, Dec 28): ten sums against the clock at two levels, picked on the home screen (at Joel's request, Dec 31: level 1 two one-digit numbers; level 2 a one-digit and a two-digit number, answers to 108, whose hint after a wrong try shows tens as rods and ones as a stack), stars and badges for fast rounds, a mastery bar between rounds (Dec 31: 15 seconds for the ten sums is 100%, 20 seconds 80%, `100 × (15 / t)^0.7757`, the same scale for both levels, the player's best marked on it), a space theme (at Joel's request, Dec 30: a CSS starfield, and a rocket that flies from the Earth to the Moon, one star per right answer), best times, badges and a score board per level, kept on the device (localStorage, key `plus.v2`; a `plus.v1` save from before levels carries over as level 1); the numbers are spoken by the house voice (Medi 20261223a, `voice/n0.mp3` to `n108.mp3`, each checked with two recognizers; a level loads only the clips it needs, and a missing one plays a tick). Plain HTML, its own strict CSP, no analytics and no outside requests (notes for a new owner: `plus/CLAUDE.md`; the clips are built and checked by `plus/tools/voice.py`, and `plus/tools/test.js` is its browser test). Linked only from Math Games (item `mathgames`, `projects/mathgames/`), the last item in Projects, kept folded with no `updated:` so it's easy to find but not prominent (Joel, Dec 30); it lists Plus as one example of a math game. Keep any child's name off it, and keep players' names on the device |
| `projects/style-explorer/` | Standalone page: "Pick a look", ten blind this-or-that picks of how our data videos look (Joel's preference test, Dec 27); the primes to 10,000 on a spiral, computed in the page; picks only in the address, no analytics (the exception under Analytics); not linked from the homepage. Notes and the data map: its `README.md` |
| `projects/data_arts/` | Data Arts Working Group (item `data_arts`): the pitch video (`videos/`) and Joel's essay with key frames (`figures/`); `/projects/dawg/` is a redirect stub that keeps its old `videos/` for direct links |
| `dawg/` | The Data Arts Working Group's own pages (Joel's site notes, Dec 29; `_layouts/dawg.html`): the calls to action on top (Discord; Follow on X once Joel confirms the handle), then a tab per page. `/dawg/` is "Why Data Arts?", the pitch video and Joel's essay from the `data_arts` item (it was a short link to `/projects/data_arts/` until Dec 29), `/dawg/projects/` the Data Arts projects as the same cards as `/projects/` (Joel, Dec 30; not Skywyrm, Dendros or Math Games: **a new Data Arts project adds its id to the `data_arts` item's `dawg_projects:`**), and `/dawg/contributors/` is the contributor style (`dawg/contributors/index.md`). The Discord call to action is a button in Discord's own blurple (Joel, Dec 30). The About Joel entry Data Arts Working Group links here |
| `data_arts/` | Data Arts issues, generated by `data_arts/_tools/build.mjs` (see the README and `.claude/skills/data-arts-weekly/`). Since Dec 17 the section home is a redirect to `/projects/data_arts/` (section.json `redirect`); issue pages, the feed and `videos/dawg_pitch.mp4` (kept for direct links; a 720p copy since Dec 29, to save space: the page plays the full one at `/projects/data_arts/videos/`) stay |
| `cube/ metacube/ snake/ snake3/ worldview/ globe2/` | Older browser toys; plain HTML, leave as is |

## Common edits

- **Add an item**: copy an item in `_data/home.yml` into the right section,
  then give it its own page: create `<section>/<id>/index.html` holding only
  front matter (`layout: item`, `section:`, `item:`, `title:`; copy
  `thoughts/pascals-bunker/index.html`). Links everywhere (cards, menu,
  llms.txt) point to that page, /section/id/. Without it they link to the section
  page. Items with no article and no `url` (the About roles) don't get a page:
  the full section page says more than a page of their own would.
  The homepage shows the first 3 items per section and folds the rest under
  "Show N more" automatically. Order in the file = order on the page.
  **Projects is different** (Joel, Dec 26: every project updated in the
  last month shows, and the rest fold): it shows every card whose
  `updated: YYYY-MM-DD` (Pacific) is within `recent_days` (31) of the site
  build, and folds the rest. **When you publish to a project, bump its
  `updated:`.** A card with no `updated:` folds; if none is recent, the
  first 3 show.
- **What's new** (Joel, Dec 28: short, the most recent dated updates only,
  three lines showing, each a date, a series chip and a plug, written for a
  graduate-school reader without overselling): `whats_new:` in `_data/home.yml` is a
  newest-first list of `{date, series, title, url}`. The homepage shows the
  first `show` (3) above Projects and folds the rest under "Show all N
  updates". **When you publish something people can watch or open, add one
  line at the top** (with the `updated:` bump): `date` in Pacific (the
  video's own date if it has one); `series` a key of `whats_new.series` (add
  a new series there with a grey chip: no `tint`); `title` the plug, one
  plain line for a graduate reader that says what the piece shows, not why
  it's exciting (no puns, no superlatives); `url` the item page with the
  version's `#anchor`, or the page itself. Leave out fixes and corrections
  that change nothing people can see. **Chip colours:** four tints exist,
  each checked with the dataviz palette validator, all pairs, on both
  themes: the palette's first three slots for Joel's hot series, Riemann,
  P vs NP and the Tree of Math (key `lts`), and a green of their own for the
  Tree of Knowledge (at Joel's request, Dec 31; a darker step than the
  palette's green, the only greens that stay apart from the orange for
  colour-blind readers). Don't add a fifth or move one to another series
  without running the validator. **Each series has a `url`**, its project
  page, and its chip links there (at Joel's request, Dec 31). The opened
  list ends with a second "less" (`assets/news.js`).
- **Project layout**: a project with pages of its own lives in one folder,
  `projects/<project>/`: `index.html` is its landing page (the item page),
  `videos/` holds every cut of its videos, and each sub-visualization gets a
  folder of its own, `projects/<project>/<page>/`, with its data inside it.
  Name the project short, lowercase and easy to type, because people type
  it from posts (`pnp`, not `pequalsnp`).
  Keep an agent's notes in `projects/<project>/CLAUDE.md` and add that path to
  `exclude:` in `_config.yml`, or the notes are published. Riemann
  (`projects/riemann/`) is the worked example. The media pipeline
  (`joelisjoel/Saga`, private) publishes to these paths.
- **Add a section**: add a block under `sections:` and create
  `<id>/index.html` with `layout: section` and `section: <id>` (copy
  `projects/index.html`).
- **Images**: 640x360 JPEG in `images/home/`; strip metadata (location!)
  before committing. About-section images show square.
- **Articles**: put ~200 words of Markdown in an item's `more:`. The
  homepage card then opens the article on the section page; the item's `url`
  becomes the button under the article (label from `cta:`).
- **No picture?** Leave `image` out: the item shows without one. Don't
  stand in letters or generic art for a missing logo.
- **Videos**: add `youtube: <video id>` to an item and its section page
  shows the YouTube player (youtube-nocookie.com) instead of the thumbnail.
  A clip hosted here goes in the `videos/` folder next to its page
  (`projects/<project>/videos/`, or `<section>/<id>/videos/` for an item
  that isn't a project) and on the item as `videos:`, a
  newest-first list of `{file, date, note}`: the player shows the first, and
  the rest appear below the item as **Older videos**, a sideways row of
  thumbnails that play in the main player (`assets/videos.js`). Each
  thumbnail is the clip's `poster:`, or else `<name>-poster.jpg` next to the
  clip (1280x720 JPEG, metadata stripped), so give every new clip one.
  Name daily clips `<project>-<yyyy-mm-dd>.mp4` (Pacific date). Pages can't
  redirect a video file, so moving a clip breaks direct links to it: put it in
  the right folder the first time. If the clips after the first aren't older
  ones (a vertical cut, say), set `videos_title: More videos` next to `videos:`
  to change that heading. A version
  (see Versions) takes the same `videos:` list, and its section plays them
  the same way. Under each player is **one Share menu** (`_includes/share.html`,
  web style 20261228a, Joel's house standard, Dec 27): Share… (the phone's share sheet), Copy link,
  **Download video (MP4)** for a video hosted here (at Joel's request, Dec 26,
  so a video can be saved on a phone), and **Post on X** only when the item or version
  has `share_post:`, a sentence or two that explains the video. Links carry
  Analytics' standard tags (web style 20261228c; at Joel's request, Dec 28):
  `utm_medium=share`, `utm_source` `x`, `copy_link` or `share_sheet`, and
  `utm_campaign` the video's id: its file's name without `.mp4`
  (`thought-balloons-2026-12-28`), or the item's id for a YouTube embed
  (web style 20261228d). An older video that plays takes its own name.
  `utm_medium=social` is kept for Joel's own posts (Distribution's values). Nothing else on the page may copy, download, post or
  email that video (Quality checks it). `share: false` on the first video (or
  on an item) keeps only Download, for a cut that shouldn't be passed around
  yet. On an item it holds for all the item's videos. Otherwise it follows
  the video that plays (web style 20261230d): an older video
  with `share: false` offers only Download while it plays, and the pill reads
  Download; a shareable older video under a draft first video offers Share…
  and Copy link while it plays. Post on X stays with the first video. `assets/videos.js` points Download at whichever video the player
  shows. **Under the menu, the playing video's date and note**
  (`_includes/video-note.html`, web style 20261229a): a clip's `note:` is its
  own title and length, so write it for the newest clip too and it shows
  wherever the clip plays; the date is left out when the version's `dates:`
  already say it. **The narration's voice and the music need no
  mention** in a note, a tagline, an article or a `share_post:`. Nothing has to
  name them anywhere, credits included (Joel, Dec 28); only a CC BY recording stays credited where its licence needs
  it. The Share title and text name the playing video as well (a version: the item and the clip's date,
  then its note; an episode: the series and episode, then its tagline), and
  `assets/videos.js` swaps all of it when an older video plays, the link
  too (web style 20261230c): Copy link and Share… go to the playing card's
  `#id`, never to another video's anchor. Every card has an id (web style
  20261230d): its version's anchor where it has one, else `v-` and its file's
  name without `.mp4` (`#v-thought-balloons-2026-12-28`). A link to a card's
  id loads that video in the player, without playing it, so a shared past
  daily stays that daily after it leaves Latest. Only a card whose id an
  earlier card in its row took falls back to its row's heading (`#older-past`,
  or `#older-<id>` on an item page). `assets/share.js` reads the link when
  tapped.
- **Versions**: when a project is shown in successive versions (new
  visualizations of the same thing), give its item a `versions:` list,
  newest first, instead of a `url` and `videos`. Its page then shows the
  article as a short project intro, an index, and one section per version,
  newest at the top and the first version at the bottom, so the history reads
  by scrolling down. Each version has: `id` (anchor `#id`), `title`, `dates`,
  `blurb` (one line), `url` of its full-screen page and `cta` for its Open
  button, `image` (1280x720 in `images/versions/`, shown until it has a
  video), `stats` (a list of `{n, label}`, its key numbers), `videos`
  (newest first, `{file, date, note}` as below; the first plays, the rest are
  its Older videos), `source` (what it is built from: a list of
  `{repo, commit, path, note}`, linked on GitHub) and `more` (its explainer,
  Markdown). The site menu and `llms.txt` list each version under the item.
  Add a new version at the top of the list; keep the old ones and their pages.
  Riemann Proof Viz is the worked example. `versions_index: after` on the item
  puts the index after the first version, so its video leads the page (P vs NP).
- **Project page** (web style 20261230e; Joel's project anatomy, Dec 28,
  his site standard, and his notes of Dec 29): a project's landing page can use
  `layout: project` in place of `layout: item` (`_layouts/project.html`, a
  pinned copy). **Addresses:** the page is `/projects/<project>/`, its alias
  `/<project>/` is a redirect stub at the root (copy
  `riemann/stack/index.html`), and the interactive viz is
  `/projects/<project>/viz/`, its own page or a stub to the newest version's
  (Joel leaned to `viz` over `vis`, and Ops answered `viz`, Dec 29). A `vis/` made before then stays
  as a redirect stub to `viz/`, so no published link breaks.
  **More than one live viz** (Joel, Dec 30; a convention, not a
  migration): a project with one viz keeps `viz/`. A second live version
  goes at `/projects/<project>/viz/<name>/` (or `viz/vN/`), and `viz/`
  itself shows the newest or a picker. Version pages that already have an
  address keep it (Riemann's `jellyfish/`, `knowtree1/`, `knowtree2/`;
  P vs NP's `tour/`, `tug/`, `tug1/`); move one only with a redirect stub
  left at the old address.
  In Joel's order it shows:
  1. the page: meta; the title, which is the hashtag (`#TreeOfMath`, from
     `hashtag:` without the #, in CamelCase; the browser tab and the link
     preview keep the name and add it, `The Tree of Math (#TreeOfMath)`)
     with the project's name under it, or the name
     alone without a hashtag; then a chip for each link that is set,
     **Discord channel** (`discord:`, an invite, `https://discord.gg/<code>`:
     a `discord.com/channels/…` link opens only for members) and **YouTube
     playlist** (`playlist:`); then the tagline. Each project has its own
     channel (Joel, Dec 29), so there's no section-wide fallback: with no
     `discord:` line, no chip;
  2. the **call to action**: `<project>/viz/` when it exists (or the older
     `vis/`), else `cta` and
     `url`, else the newest version's; then **Live code on GitHub**
     (`code:`) when set. No link to the hashtag's page on YouTube (web style
     20261231a, Joel's House Rules, Dec 31: YouTube shows only as the
     playlist chip, when there's a playlist). **`code:` must point at a public
     repository only** (Ops, Dec 29), on its default branch: never
     `joelisjoel/Saga` or another private repository (`dendroslabs`
     included), never a link with a token or any query, never a `claude/…`
     working branch. Check it opens signed out. The layout refuses the
     obvious cases as a backstop;
  3. **Start here**: `intro:`, the file of the intro video, which must be
     one of its videos;
  4. **Latest**: the newest of the other videos, the item's `videos` then
     each version's. Start here's and Latest's videos carry, from the day
     they're posted, the id they'll keep in Past videos (web style
     20261230e; Ops and Distribution, Dec 30): their version's anchor where
     one sits on them, else `v-` and the file's name
     (`#v-treeofmath-2026-12-29-solved`). Copy link gives it in place of
     `#start` or `#latest`, so a link shared today keeps opening that video
     after a newer one takes Latest. `#start` and `#latest` stay the
     sections' ids;
  5. **Past videos**: the rest, which play in the Latest player. A version
     with no `url` (video only, or an episode) keeps its `#id` on its first
     video, wherever it plays (Start here, Latest or its Past videos card),
     so published links to it still land; don't give a version an id the
     page uses itself (`start`, `latest`, `explore`, `about`). An id the
     article already carries (`{: #math}`, or a heading's) stays there, and
     the version gets none;
  6. **Explore**: one card per version with a `url`, its "More about this
     version" holding `stats`, `more` and `source`; then **About the
     videos** (web style 20261230b): each version with no `url` (video only,
     or an episode) keeps its text there, with dates, title, `blurb`, a
     Watch it link to its video, and "More about this video" ("these
     videos" when the version lists more than one) holding
     `stats`, `more` and `source`, so nothing on `layout: item` is lost;
  7. **About this project**: `more`.

  A part with nothing to show is left out. **`playlist:` must be the
  view-only link**, `https://www.youtube.com/playlist?list=<id>`: a link with
  `jct=` is an invite that lets anyone add videos. **Never commit one**, since
  `home.yml` is public; Quality's privacy check fails it. The layout's drop
  (any case) is only a backstop. Each team switches its own page.
- **Episodes**: for a video series, use the same `versions:` list with
  `versions_as: episodes` on the item. The list then runs first episode
  first, so add a new episode at the bottom. An episode needs no `url`: the
  menu and `llms.txt` link to its section, `/section/item/#id`. Exploring
  the Riemann Proof (`projects/riemann101/`) is the worked example.
- **Moving a page**: leave a redirect stub at the old address (copy
  `riemann/stack/index.html`: `assets/redirect.js` plus a meta refresh), and
  point every link at the new address. Published videos and posts use old
  addresses, so never delete a stub.
- **Placeholders** have `todo: true`. They get a dashed outline and are left
  out of `llms.txt`. Remove the flag once the real content is in.
- Quote YAML values that contain `: ` (colon + space), or the build fails.

## Rules

- `index.html` must keep the `data_arts:start` / `data_arts:end` markers: the
  weekly Data Arts build rewrites the block between them, and
  `data_arts/_tools/check.mjs` link-checks `index.html` as plain HTML, so keep
  `src`/`href` attributes out of it (put markup in `_includes/`). The
  block is only shown once it links to an issue (`data_arts/issues/`), so
  the homepage doesn't advertise Data Arts before there's content.
- Only the site's own files load on the main pages (scripts included): the
  layout's Content-Security-Policy blocks anything third-party. The scripts are
  `assets/nav.js` (the site menu and breadcrumbs, on every page),
  `assets/tabs.js` (highlights the current section tab, homepage only),
  `assets/news.js` (the second "less" under What's new, homepage only),
  `assets/videos.js` (plays Older videos in the main player; item, project
  and section pages) and `assets/share.js` (Share… and Copy link in the Share menu under
  videos). The one third-party exception is `frame-src https://www.youtube-nocookie.com` for video embeds;
  loosen the CSP in `_layouts/default.html` only deliberately.
- Analytics: Google Tag Manager container `GTM-NVN5TL52` (added 2026-12-03
  at Joel's request) loads on every page that uses the default layout, via
  `assets/gtm.js` plus Google's `gtm.js`. The CSP allows
  www.googletagmanager.com and Google Analytics hosts for that and nothing
  more. The eleven full-screen visualizations (the Tree of Knowledge in
  `projects/knowledgetree/viz/`, the Riemann views in
  `projects/riemann/jellyfish/`, `knowtree1/` and `knowtree2/`, the Tree of
  Math's in `projects/treeofmath/viz/` and `tree/`, and the P vs NP views in
  `projects/pnp/viz/`, `tour/`, `tug/` and `tug1/`, and
  `projects/consciousness/viz/`) load it too (added Dec 13 for launch
  measurement, Saga #20 and #37): the same two script tags before `</head>`,
  and the same Google hosts added to their own CSP's `img-src`, `script-src`
  and `connect-src`. Give every new full-screen view both. `linkme/` and the
  redirect stubs don't have it.
  **Exception: a page that asks visitors for their preferences loads no Tag
  Manager** (Ops, Dec 28): a preference test shouldn't track the person taking
  it. Its CSP sets `connect-src 'none'`, and its answers live only in its
  address. `projects/style-explorer/` is the one so far.
- The house style lives in `joelisjoel/Saga` `style/`, not here: don't add
  a `style/` folder back. Versions there are never edited in place. A page
  that uses shared style code copies the file next to itself, pinned, with
  its origin in the first line (`/* copy of style/viz/20261129a/viz-kit.css in
  joelisjoel/Saga ... */`), because the private repo can't serve it.
- Don't publish Joel's last name, email, phone or address unless he asks.
- `snake/spec.md`, `snake3/spec.md` and similar files are human-authored
  specs: don't edit them. The snake games aren't listed on the homepage;
  Joel wants them linked only from the Skywyrm article.

## Preview locally

```bash
gem install github-pages
jekyll build -d /tmp/site && python3 -m http.server -d /tmp/site 8000
```

GitHub Pages builds with Jekyll 3.10 and Liquid 4.0.4 (the `github-pages`
gem), so build with that before merging, not with a newer Jekyll: a newer
one accepts things Pages refuses, and a failed build stops every deploy
until it's fixed. The one that bit (Dec 30): `where_exp` takes a single
condition there, with no `and` or `or`; use a `for` loop with `if`.
