// The Tree of Knowledge, the page: loads the tree, then shows it in 3D on a
// wide screen (tree3d.js) or one level at a time on a phone (phone.js, the
// house phone view). The same address opens the same thing on both.
import { readView, keepAddress, followAddress, viewsMenu, sharePanel, shareFrom } from './viewlink.js?v=20261230a';
import { KnowledgeState, STATES } from './marks.js?v=20261230a';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const fmt = (n) => n.toLocaleString('en-US');
const some = (n, one, many = one + 's') => `${fmt(n)} ${n === 1 ? one : many}`;
const wiki = (title) => `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`;
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const SMALL = matchMedia('(max-width: 760px), (max-height: 520px)');
const PIECE = 'knowledgetree';
const TITLE = 'The Tree of Knowledge';
const POST = '10,000 ideas from Wikipedia as one tree. Every twig is a real link between two articles, and some twigs tell a story: one runs back through geological time, though the tree was never given a date.';

const marks = new KnowledgeState();
let T, D = null, COLORS = [];
let kindOf, kids, keyOf, byKey;
let detailReady;

boot().catch((e) => { $('wait').textContent = 'The tree didn’t load. Check your connection and reload the page.'; $('bar').hidden = true; console.error(e); });

async function boot() {
  T = await load('data/tree.json?v=20261230a', (share) => { $('bar').firstElementChild.style.width = `${Math.round(share * 100)}%`; });
  const n = T.name.length;
  kindOf = T.kind.map((k) => T.kinds[k]);
  kids = T.name.map(() => []);
  for (let i = 1; i < n; i++) kids[T.parent[i]].push(i);
  // An address for everything: fields and topics by name, ideas by Wikipedia's page id, which never changes
  keyOf = new Array(n); byKey = new Map();
  for (let i = 0; i < n; i++) {
    keyOf[i] = i === 0 ? '' : kindOf[i] === 'concept' ? `idea-${T.pageid[i]}` : (keyOf[T.parent[i]] ? keyOf[T.parent[i]] + '/' : '') + slug(T.name[i]);
    byKey.set(keyOf[i], i);
  }
  detailReady = fetch('data/detail.json?v=20261230a').then((r) => (r.ok ? r.json() : null)).then((d) => { D = d; }).catch(() => {});
  if (SMALL.matches) phone(); else await wide();
  $('loading').hidden = true;
  SMALL.addEventListener('change', () => location.reload());
}

async function load(url, progress) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const total = 610000, parts = [];
  let got = 0;
  for (const reader = r.body.getReader(); ;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length; progress(Math.min(1, got / total));
  }
  return JSON.parse(await new Blob(parts).text());
}

const isIdea = (i) => kindOf[i] === 'concept';
const find = (name) => T.name.findIndex((x, i) => x === name && isIdea(i));
const KINDNAME = { root: 'The whole tree', domain: 'Field', group: 'Part of a field', topic: 'Topic', concept: 'Idea' };
function topicOf(i) { while (isIdea(i)) i = T.parent[i]; return i; }
function pathOf(i) { const out = []; for (i = topicOf(i); i > 0; i = T.parent[i]) out.unshift(i); return out; }
function ideasOn(i) { const out = []; (function walk(j) { for (const k of kids[j]) { if (isIdea(k)) out.push(k); walk(k); } })(i); return out; }

/** Names holding the words, most linked-to first; names that start with them before the rest. */
function search(q, most = 30) {
  q = q.trim().toLowerCase();
  if (q.length < 2) return [];
  const hits = [];
  for (let i = 1; i < T.name.length; i++) {
    const at = T.name[i].toLowerCase().indexOf(q);
    if (at < 0) continue;
    hits.push([i, (T.name[i].length === q.length ? 2e9 : at === 0 ? 1e9 : 0) + (isIdea(i) ? T.score[i] : 1e5 + T.mass[i])]);
  }
  return hits.sort((a, b) => b[1] - a[1]).slice(0, most).map((h) => h[0]);
}

const WORDS = [
  ['Idea', 'one Wikipedia article. The tree holds 10,000 of the 48,512 that Wikipedia’s editors list as vital.'],
  ['Linked from', 'how many of those 48,512 articles have a link to this one.'],
  ['Hangs from', 'an idea in the same topic with more links to it, where one of the two articles links to the other. If there are several, it’s the one most like it.'],
  ['Most like', 'the two articles link to many of the same pages.'],
];
function glossary() {
  const d = el('details', 'vz-gloss');
  d.append(el('summary', null, 'What do these words mean?'));
  for (const [w, line] of WORDS) { const p = el('p'); p.append(el('b', null, w + ': '), line); d.append(p); }
  return d;
}

function goButton(i, go, note) {
  const li = el('li'), b = el('button'); b.type = 'button';
  const sw = el('span', 'sw'); sw.style.setProperty('--c', COLORS[T.domain[i]]);
  b.append(sw, el('span', null, T.name[i]), el('small', null, note ?? T.domains[T.domain[i]]));
  b.addEventListener('click', () => go(i));
  li.append(b); return li;
}

/** What we know about one idea, for the card (wide) and the leaf's level (phone). */
function ideaBody(i, box, go) {
  if (D?.blurb[i]) box.append(el('p', null, D.blurb[i]));
  box.append(el('p', 'muted', `Linked from ${some(T.score[i], 'vital article')}.`));
  const up = T.parent[i], h = el('p', 'hang');
  const b = el('button', 'linkish', T.name[up]); b.type = 'button'; b.addEventListener('click', () => go(up));
  if (isIdea(up)) {
    const way = D?.twig[i];
    h.append('Hangs from', b, way === 3 ? '· each links to the other' : way === 1 ? `· “${T.name[i]}” links to it` : way === 2 ? `· it links to “${T.name[i]}”` : '');
  } else h.append('Grows straight from the topic', b);
  box.append(h);
  const on = kids[i];
  if (on.length) {
    box.append(el('p', 'sub', `Hanging from it: ${fmt(on.length)}`));
    const ul = el('ul', 'near'); on.slice(0, 6).forEach((k) => ul.append(goButton(k, go, `${fmt(T.score[k])} links`))); box.append(ul);
    if (on.length > 6) box.append(el('p', 'muted', `and ${fmt(on.length - 6)} more`));
  }
  if (D?.bridges[i]?.length) {
    box.append(el('p', 'sub', 'Links across the tree'));
    const ul = el('ul', 'near'); D.bridges[i].forEach((k) => ul.append(goButton(k, go))); box.append(ul);
  }
  box.append(el('p', 'sub', 'Do you know it?'));
  const mine = el('div', 'mine');
  STATES.forEach((s) => {
    const m = el('button', null, s.label); m.type = 'button';
    m.setAttribute('aria-pressed', String(marks.get(T.pageid[i]) === s.id));
    m.addEventListener('click', () => marks.set(T.pageid[i], s.id));
    mine.append(m);
  });
  box.append(mine);
  const p = el('p'), a = el('a', 'big', 'Read it on Wikipedia'); a.href = wiki(T.name[i]); a.target = '_blank'; a.rel = 'noopener'; p.append(a); box.append(p);
}

// ---------------------------------------------------------------- the walk and the stories, each with its own address
const WALK = [
  { name: 'walk-1', idea: 'Photosynthesis', dist: 9, title: 'Step 1 · One dot is one idea', line: 'Photosynthesis, one Wikipedia article',
    text: () => `This dot is the article on photosynthesis. The bigger a dot, the more of Wikipedia’s vital articles link to it: ${fmt(T.score[find('Photosynthesis')])} for this one. The color is its field, here the life sciences.` },
  { name: 'walk-2', idea: 'Photosynthesis', middle: true, dist: 9, title: 'Step 2 · A twig is a real link', line: 'Photosynthesis hangs from metabolism',
    text: () => 'The amber line runs down to metabolism, because the two articles link and more articles link to metabolism. Every twig on the tree is made this way. 8,832 of the 10,000 ideas hang from another idea. The rest grow straight from their topic.' },
  { name: 'walk-3', node: () => topicOf(find('Photosynthesis')), dist: 46, title: 'Step 3 · A crown is a topic', line: 'Biological processes and physiology',
    text: () => { const t = topicOf(find('Photosynthesis')); return `These ${some(T.mass[t], 'idea')} are one topic, “${T.name[t]}”. The topics are Wikipedia’s own. A crown’s area grows with the number of ideas in it.`; } },
  { name: 'walk-4', node: () => pathOf(find('Photosynthesis'))[0], dist: 100, title: 'Step 4 · A bough is a field', line: 'The life sciences',
    text: () => { const d = pathOf(find('Photosynthesis'))[0]; return `Follow the wood down and you reach a bough, one of eleven fields. This one holds ${some(T.mass[d], 'idea')}. Thicker wood carries more ideas.`; } },
  { name: 'walk-5', whole: true, title: 'Step 5 · The whole tree', line: '11 fields, 251 topics, 10,000 ideas',
    text: () => 'Eleven fields, 251 topics and 10,000 ideas. Click any dot to see what it hangs from, and where it links across the tree.' },
];
const STORIES = [
  { name: 'deep-time', idea: 'Precambrian', middle: true, dist: 9, title: 'The twig that runs back in time', line: 'From the Ice Age to the Precambrian, one link at a time',
    text: () => 'Follow the amber line: Precambrian, Cambrian, Paleozoic, Devonian, Carboniferous, Mesozoic, Triassic, Jurassic, Cretaceous, Miocene, Pleistocene. That’s nearly the order of geological time. The tree was never given a date. It only knows which articles link, and which have more links to them, and older periods tend to have fewer.' },
  { name: 'physicists', idea: 'Marie Curie', middle: true, dist: 9, title: 'From Einstein to Curie', line: 'Five physicists on one twig',
    text: () => 'Marie Curie hangs from Ernest Rutherford, who hangs from Niels Bohr, then Richard Feynman, then Albert Einstein. Each pair of articles is linked. It’s a line of links, not of teachers and students.' },
  { name: 'entropy', idea: 'Entropy', dist: 105, across: true, title: 'Entropy reaches across', line: 'One idea, three fields',
    text: () => 'Entropy sits in physics. Its links reach to three of the people who worked it out, Rudolf Clausius, Ludwig Boltzmann and Josiah Willard Gibbs, and to mathematics, where entropy measures information.' },
];
const NAMED = new Map([...WALK, ...STORIES].map((v) => [v.name, v]));

// ---------------------------------------------------------------- wide: the whole tree in 3D
async function wide() {
  const { KnowledgeTreeVis, DOMAIN_COLORS } = await import('./tree3d.js?v=20261230a');
  COLORS = DOMAIN_COLORS;
  $('wide').hidden = false;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const spec = {
    views: ['whole', ...NAMED.keys()], aliases: { walk: 'walk-1' },
    at: [[-150, 150], [-30, 150], [-150, 150], [4, 900], [-1000, 1000], [0.12, 3.02]],
    sel: (k) => k !== '' && byKey.has(k),
    keys: { field: T.domains.map(slug), know: ['on'] },
  };
  const st = { view: 'whole', at: null, sel: null, field: null, know: false };
  const vis = new KnowledgeTreeVis($('stage'), T, {
    spin: !calm, onSelect: (i) => { if (!quiet) choose(i, false); }, onHover: () => labels(), onCamera: () => { const now = performance.now(); if (now - last > 90) { last = now; labels(); } sync(); },
    focusShift: (i) => ({ x: isIdea(i) ? 0.02 : 0 }),
  });
  let quiet = false, last = 0;
  vis.still = calm;
  vis.leftPad = $('hud').getBoundingClientRect().right; vis.resize();
  window.__knowledgeTree = vis;
  marks.onChange(() => { vis.applyMarks((id) => marks.get(id)); mine(); if (vis.selected >= 0 && !$('pop').hidden) card(vis.selected); });
  vis.applyMarks((id) => marks.get(id));

  const state = () => {
    const s = { view: st.view, keys: {} };
    if (vis.selected >= 0 && !NAMED.has(st.view)) s.sel = keyOf[vis.selected];
    if (st.field != null) s.keys.field = slug(T.domains[st.field]);
    if (st.know) s.keys.know = 'on';
    const now = vis.camera6;
    if (st.base && now.some((v, q) => Math.abs(v - st.base[q]) > (q < 4 ? 0.5 : 0.02))) { s.at = now.map((v, q) => +v.toFixed(q < 4 ? 1 : 2)); s.at[4] = +(((now[4] % 6.2832) + 6.2832) % 6.2832).toFixed(2); }
    return s;
  };
  const save = keepAddress(state);
  let saved = '';
  function sync() { if (vis.flight || vis.spin && vis.idle > 3 && !vis.held) return; const k = JSON.stringify(state()); if (k !== saved) { saved = k; save(); } }

  const say = (s) => { $('eyebrow').textContent = s; };
  const describe = (s) => {
    const v = NAMED.get(s.view);
    const what = v ? v.title : s.sel ? T.name[byKey.get(s.sel)] : 'Whole tree';
    return what + (s.keys?.field ? ` · only ${T.domains[T.domains.findIndex((d) => slug(d) === s.keys.field)]}` : '') + (s.at ? ' · from where you are now' : '');
  };

  // The card
  function card(i, v) {
    const box = $('popbody'); box.textContent = '';
    vis.held = true;
    if (v) {
      box.append(el('p', 'kind', WALK.includes(v) ? 'How to read this tree' : 'A story in the tree'), el('h2', null, v.title.replace(/^Step \d · /, '')), el('p', null, v.text()));
      const at = WALK.indexOf(v), row = el('div', 'acts');
      const b = (label, to) => { const a = el('a', 'vz-act', label); a.href = `#view=${to}`; row.append(a); };
      if (at > 0) b('Back', WALK[at - 1].name);
      if (at >= 0 && at < WALK.length - 1) b('Next', WALK[at + 1].name);
      if (at === WALK.length - 1) b('A story: the twig that runs back in time', 'deep-time');
      box.append(row, glossary());
    } else {
      const over = [KINDNAME[kindOf[i]], ...(isIdea(i) ? pathOf(i) : pathOf(i).slice(0, -1)).map((p) => T.name[p])];
      box.append(el('p', 'kind', over.join(' › ')), el('h2', null, T.name[i]));
      if (isIdea(i)) ideaBody(i, box, (k) => { choose(k); vis.focus(k); });
      else {
        box.append(el('p', null, `${some(T.mass[i], 'idea')}. The most linked-to:`));
        const ul = el('ul', 'near'); ideasOn(i).sort((a, b) => T.score[b] - T.score[a]).slice(0, 8).forEach((k) => ul.append(goButton(k, (q) => { choose(q); vis.focus(q); }, `${fmt(T.score[k])} links`))); box.append(ul);
      }
      const row = el('div', 'acts'), fly = el('button', 'vz-act', 'Fly here'), sh = el('button', 'vz-act', 'Share');
      fly.type = sh.type = 'button'; fly.addEventListener('click', () => vis.focus(i)); shareFrom(sh, menu);
      row.append(fly, sh); box.append(row, glossary());
    }
    $('pop').hidden = false; $('pop').scrollTop = 0;
  }
  function choose(i, draw = true) {
    st.view = 'whole'; st.base = null;
    vis.onlyHang = false;
    if (draw) { quiet = true; vis.select(i); quiet = false; }
    if (i < 0) { $('pop').hidden = true; vis.held = false; say('Whole tree'); } else { card(i); say(`${KINDNAME[kindOf[i]]} · ${T.name[i]}`); }
    st.base = homeCam; labels();
  }
  const homeCam = vis.camera6;
  const close = () => { choose(-1); };
  $('popx').addEventListener('click', close);

  // Go to a named view or an address
  async function open(s, jump) {
    const v = NAMED.get(s.view), ms = jump || calm ? 0 : 1100;
    field(s.keys?.field ? T.domains.findIndex((d) => slug(d) === s.keys.field) : null);
    know(s.keys?.know === 'on');
    if (v || s.sel) await detailReady;
    let cam = homeCam, i = -1;
    if (v && !v.whole) { i = v.idea ? find(v.idea) : v.node(); cam = lookAt(i, v.dist, v.middle); } else if (!v && s.sel) { i = byKey.get(s.sel); cam = lookAt(i, isIdea(i) ? 24 : 60); }
    vis.onlyHang = !!v && !v.across;
    if (v) { quiet = true; vis.select(i); quiet = false; st.view = s.view; card(i, v); say(v.title); } else choose(i);
    st.base = v || s.sel ? cam : homeCam;
    vis.moveTo(s.at || cam, ms);
    labels();
  }
  // Look at a node from outside the tree, a little above it
  function lookAt(i, dist, middle) {
    let p = [T.x[i], T.y[i], T.z[i]];
    if (middle) {                                       // the middle of the whole twig, as far back as it needs
      const c = []; for (let j = i; isIdea(j); j = T.parent[j]) c.push([T.x[j], T.y[j], T.z[j]]);
      p = [0, 1, 2].map((q) => (Math.min(...c.map((x) => x[q])) + Math.max(...c.map((x) => x[q]))) / 2);
      dist = Math.max(4, 1.9 * Math.max(...c.map((x) => Math.hypot(x[0] - p[0], x[1] - p[1], x[2] - p[2]))) / Math.tan(0.4));
    }
    if (!isIdea(i)) return [...p, dist, Math.atan2(p[0], p[2]), 1.12];
    // face on to the topic's crown: from beyond it, along the branch that carries it
    const t = topicOf(i), b = T.parent[t], ax = [T.x[t] - T.x[b], T.y[t] - T.y[b], T.z[t] - T.z[b]];
    return [...p, dist, Math.atan2(ax[0], ax[2]), Math.min(1.35, Math.max(0.35, Math.acos(ax[1] / Math.hypot(...ax))))];
  }

  // Panels
  const fields = $('fields');
  T.domains.forEach((name, d) => {
    const li = el('li'), b = el('button'); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
    const sw = el('span', 'sw'); sw.style.setProperty('--c', COLORS[d]);
    const node = kids[0].find((k) => T.domain[k] === d);
    b.append(sw, el('span', null, name), el('em', null, fmt(T.mass[node])));
    b.addEventListener('click', () => field(st.field === d ? null : d));
    li.append(b); fields.append(li);
  });
  function field(d) {
    st.field = d; vis.setDomainFilter(d); fields.classList.toggle('on', d != null);
    [...fields.querySelectorAll('button')].forEach((b, q) => b.setAttribute('aria-pressed', String(q === d)));
    labels(); sync();
  }
  function know(on) { st.know = on; vis.setEmphasis(on ? 1 : 0); $('know').setAttribute('aria-pressed', String(on)); sync(); }
  $('know').addEventListener('click', () => { know(!st.know); if (st.know && !marks.size) { $('yours').open = true; $('yours').scrollIntoView({ block: 'nearest' }); } });
  $('reset').addEventListener('click', () => { field(null); know(false); close(); vis.home(); });
  $('newto').addEventListener('click', () => { location.hash = '#view=walk-1'; });
  function mine() { const all = marks.size; $('yourcount').textContent = all ? `· ${fmt(all)}` : ''; }
  mine();
  $('save').addEventListener('click', () => { const a = el('a'); a.href = URL.createObjectURL(new Blob([marks.export()], { type: 'application/json' })); a.download = 'knowledge-tree-marks.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
  $('load').addEventListener('change', async (e) => { const f = e.target.files[0]; if (!f) return; try { $('said').textContent = `Added ${some(marks.import(await f.text()), 'mark')}.`; } catch (err) { $('said').textContent = 'That file doesn’t hold marks from this tree.'; } e.target.value = ''; });

  const q = $('q'), hits = $('hits');
  q.addEventListener('input', () => { hits.textContent = ''; const found = search(q.value, 7); found.forEach((i) => hits.append(goButton(i, (k) => { hits.hidden = true; q.value = ''; choose(k); vis.focus(k); }, isIdea(i) ? T.name[topicOf(i)] : KINDNAME[kindOf[i]]))); hits.hidden = !found.length; });
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') hits.querySelector('button')?.click(); if (e.key === 'Escape') { q.value = ''; hits.hidden = true; q.blur(); e.stopPropagation(); } });

  marksText($('markstext')); aboutText($('abouttext'));
  viewsMenu($('views'), { getState: state, groups: [
    { label: 'How to read this tree', views: WALK }, { label: 'Stories in the tree', views: STORIES },
    { label: 'Home', views: [{ name: 'whole', title: 'Whole tree', line: 'Everything at once' }] } ].map((g) => ({ label: g.label, views: g.views.map(({ name, title, line }) => ({ name, title, line })) })) });
  const menu = sharePanel($('share'), { piece: PIECE, title: TITLE, text: '10,000 ideas from Wikipedia as one tree.', post: POST, getState: state, describe,
    download: { label: 'Download picture', name: (s) => `${PIECE}-${(s.sel || s.view).replace(/\//g, '-')}.png`, blob: picture } });

  function picture() {                                  // the canvas with its labels and credits
    const src = $('stage').querySelector('canvas'), c = el('canvas'); c.width = src.width; c.height = src.height;
    const g = c.getContext('2d'), k = src.width / innerWidth; g.fillStyle = '#000103'; g.fillRect(0, 0, c.width, c.height); g.drawImage(src, 0, 0); g.scale(k, k);
    g.shadowColor = '#000103'; g.shadowBlur = 5; g.textBaseline = 'middle';
    for (const l of pool) { if (l.hidden) continue; const r = l.getBoundingClientRect(), css = getComputedStyle(l); g.font = `${css.fontWeight} ${css.fontSize} system-ui, sans-serif`; g.fillStyle = css.color; g.fillText(l.textContent, r.left + 12, r.top + r.height / 2); }
    g.font = '11px ui-monospace, monospace'; g.fillStyle = 'rgba(238,240,255,.6)'; g.fillText('#DataArtsWG · 2026-12-30', 16, 16);
    g.textAlign = 'right'; g.fillText('data by Wikipedia · art by @joelisjoel + Claude', innerWidth - 16, innerHeight - 16);
    return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('no picture'))), 'image/png'));
  }

  // Labels: the chosen idea and the twig it hangs on, then fields, topics and ideas, as many as fit without touching
  const layer = el('div', 'labels'), pool = []; $('stage').append(layer);
  const ideas = T.name.map((_, i) => i).filter(isIdea).sort((a, b) => T.score[b] - T.score[a]);
  const topics = T.name.map((_, i) => i).filter((i) => kindOf[i] === 'topic').sort((a, b) => T.mass[b] - T.mass[a]);
  function labels() {
    const dist = vis.spherical.radius, W = innerWidth, H = innerHeight, near = vis.selected >= 0 && isIdea(vis.selected);
    const tiers = [], sel = vis.selected, chain = [];
    for (let i = sel; i >= 0 && isIdea(i); i = T.parent[i]) chain.push(i);
    if (sel >= 0) tiers.push([0, [sel], 1]);
    if (vis.hovered >= 0 && vis.hovered !== sel) tiers.push([1, [vis.hovered], 1]);
    if (near) { tiers.push([1, chain.slice(1), 12]); if (D) tiers.push([1, D.bridges[sel], 4]); }
    const inField = (i) => st.field == null || T.domain[i] === st.field;
    if (dist > 45) tiers.push([2, kids[0].filter(inField), 11]);
    if (dist < 130) tiers.push([3, topics.filter(inField), dist < 45 ? 5 : 10]);
    if (dist < 75) tiers.push([4, ideas.filter(inField).slice(0, dist < 30 ? 10000 : 1500), dist < 30 ? 26 : 14]);
    const taken = ['hud', 'pop', 'controls'].map($).filter((e) => !e.hidden).map((e) => e.getBoundingClientRect()).map((r) => [r.left - 6, r.top - 6, r.right + 6, r.bottom + 6]);
    let used = 0; const p = {};
    for (const [tier, list, most] of tiers) {
      const seen = [];
      for (const i of list) { vis.project(i, p); if (p.visible && p.x > 8 && p.y > 24 && p.x < W - 20 && p.y < H - 20) seen.push([i, p.x, p.y, p.depth]); }
      if (tier === 4) seen.sort((a, b) => a[3] - b[3] || T.score[b[0]] - T.score[a[0]]);
      let n = 0;
      for (const [i, x, y] of seen) {
        if (n >= most) break;
        const e = pool[used] ?? layer.appendChild(pool[used] = el('div'));
        e.className = `lb t${tier}`; e.textContent = T.name[i]; e.hidden = false; e.style.setProperty('--c', COLORS[T.domain[i]]);
        const w = e.offsetWidth, h = e.offsetHeight, a = [x + 6, y - h / 2, x + 8 + w, y + h / 2];
        if (a[2] > W - 4 || taken.some((b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1])) { e.hidden = true; continue; }
        taken.push(a); e.style.transform = `translate(${a[0].toFixed(1)}px, ${a[1].toFixed(1)}px)`; used++; n++;
      }
    }
    for (let q2 = used; q2 < pool.length; q2++) pool[q2].hidden = true;
  }

  addEventListener('resize', () => { vis.resize(); labels(); });
  addEventListener('keydown', (e) => {
    if (e.target.closest('input')) return;
    if (e.key === 'Escape' && !$('pop').hidden) close();
    const at = WALK.findIndex((w) => w.name === st.view);
    if (e.key === 'ArrowRight' && at < WALK.length - 1) location.hash = `#view=${WALK[at + 1].name}`;
    if (e.key === 'ArrowLeft' && at > 0) location.hash = `#view=${WALK[at - 1].name}`;
    if (e.key === '/') { e.preventDefault(); q.focus(); }
  });
  followAddress(spec, (s) => open(s));
  detailReady.then(() => { if (D) vis.setDetail(D); });
  const first = readFirst(spec);
  if (first.view !== 'whole' || first.sel || first.at || first.keys?.field || first.keys?.know) await open(first, true); else st.base = homeCam;
  window.__open = open;
  labels();
}

/** The first address: a phone's (#idea-12, #physical-sciences/physics) opens the same thing here. */
function readFirst(spec) {
  let raw = ''; try { raw = decodeURIComponent(location.hash.slice(1)); } catch (e) { /* home */ }
  if (raw && byKey.has(raw)) return { view: 'whole', sel: raw };
  return readView(location.hash, spec);
}

// ---------------------------------------------------------------- phone: one level at a time
async function phone() {
  const { phoneView } = await import('./phone.js?v=20261230a');
  COLORS = (await import('./colors.js?v=20261230a')).DOMAIN_COLORS;
  document.documentElement.classList.add('vz-phone'); document.body.classList.add('vz-phone');
  $('phone').hidden = false;
  // A link made on a wide screen (#view=…&sel=…) opens the same idea here
  const spec = { views: ['whole', ...NAMED.keys()], aliases: { walk: 'walk-1' }, sel: (k) => byKey.has(k) };
  if (/view=|sel=/.test(location.hash)) {
    const s = readView(location.hash, spec), v = NAMED.get(s.view);
    const i = v?.idea ? find(v.idea) : v?.node ? v.node() : s.sel ? byKey.get(s.sel) : 0;
    history.replaceState(null, '', location.pathname + location.search + (i ? '#' + encodeURI(keyOf[i]) : ''));
  }
  const states = [
    { id: 'none', label: 'not marked', color: '#7480b0', mark: 'hollow' }, { id: 'heard', label: 'heard of it', color: '#7fb2ff', mark: 'fill' },
    { id: 'learning', label: 'learning', color: '#e8b35a', mark: 'fill' }, { id: 'known', label: 'known', color: '#1f8f57', mark: 'rim' },
  ];
  const held = new Map();                               // a topic's ideas, most linked-to first
  const inside = (i) => { if (isIdea(i)) return []; if (kindOf[i] !== 'topic') return kids[i]; if (!held.has(i)) held.set(i, ideasOn(i).sort((a, b) => T.score[b] - T.score[a])); return held.get(i); };
  const all = new Map();
  const under = (i) => { if (!all.has(i)) all.set(i, ideasOn(i)); return all.get(i); };
  const of = (n) => n.i;                                // phone.js keys its caches by object
  const N = T.name.map((_, i) => ({ i }));
  const view = phoneView({
    root: N[0], kids: (n) => inside(of(n)).map((k) => N[k]), up: (n) => (of(n) === 0 ? null : N[isIdea(of(n)) ? topicOf(of(n)) : T.parent[of(n)]]),
    key: (n) => keyOf[of(n)], byKey: (k) => (byKey.has(k) ? N[byKey.get(k)] : null),
    name: (n) => (of(n) === 0 ? TITLE : T.name[of(n)]), size: (n) => (isIdea(of(n)) ? 1 : T.mass[of(n)]), kind: (n) => KINDNAME[kindOf[of(n)]],
    line: (n) => `${some(T.mass[of(n)], 'idea')}${kindOf[of(n)] === 'topic' ? ', most linked-to first' : `, in ${some(kids[of(n)].length, of(n) === 0 ? 'field' : 'part')}`}`,
    states, tally: (n) => { const t = [0, 0, 0, 0]; for (const i of under(of(n))) t[marks.get(T.pageid[i])]++; return t; }, state: (n) => marks.get(T.pageid[of(n)]),
    leaf: (g, n) => twig(g, of(n), states),
    note: (n) => `${fmt(T.score[of(n)])} links`, search: (q) => search(q, 60).map((i) => N[i]),
    more: (n, box) => {
      const i = of(n);
      if (isIdea(i)) { ideaBody(i, box, (k) => view.go(N[k])); box.append(glossary()); }
      else if (i === 0) {
        box.append(el('p', 'line', 'Each idea is one Wikipedia article. A node’s size is how many ideas it holds, and its ring shows how many you’ve marked.'));
        const p = el('p', 'line', 'Start with a story:'); box.append(p);
        const ul = el('ul', 'near'); STORIES.forEach((s) => ul.append(goButton(find(s.idea), (k) => view.go(N[k]), s.title))); box.append(ul);
      }
    },
    title: TITLE,
    els: { stage: $('pstage'), path: $('ppath'), about: $('pabout'), find: $('pfind'), rows: $('prows'), more: $('pmore'), up: $('pup'), top: $('ptop'), findButton: $('pfindbtn') },
  });
  window.__phone = view;
  marks.onChange(() => { const y = scrollY; view.show(view.cur); scrollTo(0, y); });
  detailReady.then(() => { if (isIdea(of(view.cur))) view.show(view.cur); });
  sharePanel($('pshare'), { piece: PIECE, title: TITLE, text: '10,000 ideas from Wikipedia as one tree.', post: POST,
    getState: () => ({ view: 'whole', ...(of(view.cur) ? { sel: keyOf[of(view.cur)] } : {}) }), describe: (s) => (s.sel ? T.name[byKey.get(s.sel)] : 'Whole tree') });
}

/** The phone's drawing of one idea: the twig it hangs on, down to its topic. */
function twig(g, i, states) {
  g.querySelector('.twig')?.remove();                     // the kit's plain stalk: the twig takes its place
  const chain = []; let j = i;
  for (; isIdea(j); j = T.parent[j]) chain.push(j);
  chain.push(j);
  const NS = 'http://www.w3.org/2000/svg', put = (tag, at, text) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (text) e.textContent = text; g.append(e); return e; };
  const step = Math.min(58, 326 / Math.max(1, chain.length - 1)), top = 366 - 14 - step * (chain.length - 1), x = 96;
  put('path', { d: `M${x} ${top}V372`, stroke: 'var(--vz-emph)', 'stroke-width': 2 });
  chain.forEach((k, q) => {
    const y = top + q * step, last = q === chain.length - 1;
    put('circle', { cx: x, cy: y, r: q === 0 ? 10 : last ? 7 : 5, fill: last ? 'var(--vz-bg)' : COLORS[T.domain[k]], stroke: q === 0 ? 'var(--vz-emph)' : COLORS[T.domain[k]], 'stroke-width': 2 });
    put('text', { x: x + 20, y: y + 4.5, 'font-size': q === 0 ? 15 : 13, 'font-weight': q === 0 ? 700 : 400, class: last ? 'muted' : '' }, T.name[k].length > 32 ? T.name[k].slice(0, 31) + '…' : T.name[k]);
  });
}

function marksText(ul) {
  for (const [b, line] of [
    ['A dot', 'one Wikipedia article. Its size grows with how many vital articles link to it (on a log scale).'],
    ['A color', 'its field.'],
    ['A twig', 'a real link between two articles. It runs from an idea to the one it hangs from.'],
    ['A crown', 'a topic. Its area grows with the number of ideas in it.'],
    ['Out from a crown’s middle', 'more links away from the topic, then fewer links to the idea.'],
    ['Wood', 'thicker means more ideas on that branch.'],
    ['Amber', 'the idea you chose, and what it hangs from.'],
    ['Arcs, with light moving along them', 'links from the idea you chose. The light moves the way the link points. The bright ones reach other fields.'],
    ['Height and direction', 'only there to give each branch room. They carry no data.'],
  ]) { const li = el('li'); li.append(el('b', null, b + ': '), line); ul.append(li); }
}
function aboutText(box) {
  const link = (label, href) => { const a = el('a', null, label); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };
  const p1 = el('p'); p1.append('The data is ', link('Wikipedia’s list of vital articles', 'https://en.wikipedia.org/wiki/Wikipedia:Vital_articles'), ' as it stood in April 2022, with the links between them, collected in the ', link('wikivitals', 'https://github.com/ToineSayan/wikivitals-lvl5-04-2022'), ' dataset. Its editors chose 48,512 articles and sorted them into topics.');
  const p2 = el('p', null, 'The tree keeps 10,000 of them. Each field gets a share by its size, evened out a little so that small fields stay visible, and each topic keeps its most linked-to articles. So these aren’t simply the 10,000 most-linked pages.');
  const p3 = el('p', null, 'Links aren’t importance. The most linked-to article here is The New York Times, because so many articles mention it.');
  const p4 = el('p'); p4.append('The descriptions are by Wikipedia’s contributors. The dataset shortened them and dropped some punctuation. They’re under ', link('CC BY-SA', 'https://creativecommons.org/licenses/by-sa/4.0/'), '.');
  box.append(p1, p2, p3, p4);
}
