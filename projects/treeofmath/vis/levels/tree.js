/* Exported from the studio's research/topical-tree/phone by to_site.py: change it there, not here. */
// The Tree of Math, one level at a time: field › topic › problem › lemma. Same data as the whole tree (../page/data.js).
// Every mark is data: a node is a field, topic or problem; its number is how many problems it holds; its ring shows their states; a branch is
// as thick as the square root of what it carries; a problem's stalk is one step longer for each doubling of its recorded pieces.
// The view itself (levels, path, rows, Find, back) is Visual's kit, phone.js, copied unchanged; this file is the tree and what it says.
import { phoneView, reviewStates, dot } from './phone.js?v=20261229b';
const D = window.TOPICAL, $ = (id) => document.getElementById(id), fmt = (n) => n.toLocaleString('en-US'), states = reviewStates();
['open', 'flagged', 'solved, not vetted', 'solved and vetted', 'solved before'].forEach((label, q) => { states[q].label = label; });   // Joel, Dec 29: "prefer solved. Disproof is also a solution."; the kit's tints and marks
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// Topic tags come in lower case. For display only the first letter is raised; a few are abbreviations, and p, q and t are written small in mathematics.
// OEIS's own labels (easy, hard, more) stand in quotes, so that they don't read as ours.
const ABBR = { np: 'NP', cw: 'CW', kk: 'KK', dg: 'DG', gap: 'GAP', pbw: 'PBW', pcf: 'PCF', abc: 'abc', p: 'p', q: 'q', t: 't' };
const titled = (s) => { const w = s.split(' ')[0]; return (ABBR[w] || w[0].toUpperCase() + w.slice(1)) + s.slice(w.length); };

// ---- data ----
const P = D.problems, NP = P.id.length, PBY = new Map(P.id.map((id, k) => [id, k])), C = new Map(D.concepts.map((c) => [c.id, c]));
const stateOf = (k) => 'ofnvku'.indexOf(P.t[k]) % 5;   // the letter count_states.mjs gives it: o, u open; f flagged; n solved, not vetted; v solved and vetted; k solved before
const FIELDS = D.fields.map((f) => ({ ...f }));
const G = D.groups.f.map((f, i) => ({ t: 'topic', f: FIELDS[f], up: D.groups.p[i], n: D.groups.n[i], name: { t: titled, k: (x) => `“${x}”` }[D.groups.k[i]]?.(D.groups.t[i]) ?? D.groups.t[i], name0: D.groups.t[i], kind: D.groups.k[i], ch: [] }));
for (const g of G) if (g.up >= 0) G[g.up].ch.push(g); else g.f.top = g;
const SID = new Map();                           // each topic's name in the whole tree's addresses (sel=f-…, t-….…), worked out the same way as there
for (const g of G) {
  if (g.up < 0) g.sid = 'f-' + slug(g.f.field);
  else { const base = (G[g.up].up < 0 ? 't-' + slug(g.f.field) : G[g.up].sid) + '.' + (slug(g.name0) || 'x'); let id = base; for (let q = 2; SID.has(id); q++) id = `${base}-${q}`; g.sid = id; }
  SID.set(g.sid, g);
}
const GOF = new Array(NP);                       // the topic each problem hangs from
{ let at = 0; for (const f of FIELDS) { (function put(g, a) { g.at = a; for (const c of g.ch) { put(c, a); a += c.n; } g.own = a; for (let k = a; k < g.at + g.n; k++) GOF[k] = g; })(f.top, at); at += f.n; } }
const SUM = states.map(() => new Uint32Array(NP + 1));
for (let k = 0; k < NP; k++) { const s = stateOf(k); for (let q = 0; q < 5; q++) SUM[q][k + 1] = SUM[q][k] + (q === s); }
const tally = (spans) => SUM.map((S) => spans.reduce((t, [a, b]) => t + S[b] - S[a], 0));

// ---- the levels ----
const SHORT = { logic: 'Logic & sets', disc: 'Combinatorics', num: 'Number theory', alg: 'Algebra', geo: 'Geometry', ana: 'Analysis', prob: 'Probability', none: 'No field yet' };
const NODES = new Map(), ROOT = { t: 'root', key: '', name: 'The Tree of Math', n: NP, spans: [[0, NP]], up: null };
const put = (n) => { let key = n.key; for (let q = 2; NODES.has(key); q++) key = `${n.key}-${q}`; n.key = key; NODES.set(key, n); return n; };
put(ROOT);
const own = (g, up) => (g.own < g.at + g.n ? [put({ t: 'own', key: up.key + '/problems', name: g.ch.length ? 'Problems right here' : 'Problems', n: g.at + g.n - g.own, spans: [[g.own, g.at + g.n]], from: g.own, up })] : []);
function topic(g, up) {
  put(Object.assign(g, { key: `${up.key}/${slug(g.name) || 'x'}`, spans: [[g.at, g.at + g.n]], up }));
  g.kids = g.ch.length ? [...g.ch.map((c) => topic(c, g)), ...own(g, g)] : null; if (!g.ch.length) g.from = g.own;   // a topic with nothing under it opens straight onto its problems
  return g;
}
ROOT.kids = D.branches.map((b) => {
  const fs = FIELDS.filter((f) => f.branch === b.id), n = fs.reduce((s, f) => s + f.n, 0), B = put({ t: 'field', key: b.id, name: SHORT[b.id], long: b.name, n, up: ROOT, spans: fs.map((f) => [f.top.at, f.top.at + f.n]), fs });
  B.kids = fs.flatMap((f) => {                   // a site field that is nearly the whole field (Number Theory, Combinatorics) isn't a level of its own
    if (f.n < 0.9 * n || !f.top.ch.length) return [topic(f.top, B)];
    f.top.up = B; f.top.merged = B; return [...f.top.ch.map((c) => topic(c, B)), ...own(f.top, B)];
  });
  return B;
});
for (const n of NODES.values()) n.st = tally(n.spans);
const PROBS = new Map(), problem = (k) => { if (PROBS.has(k)) return PROBS.get(k); let up = GOF[k].merged || GOF[k]; if (up.kids) up = up.kids.find((c) => c.t === 'own' && k >= c.from && k < c.from + c.n) || up; const n = { t: 'problem', key: 'p:' + P.id[k], name: P.ti[k], k, n: 1, up }; PROBS.set(k, n); return n; };
const listOf = (n) => n.list || (n.list = Array.from({ length: n.n }, (_, q) => n.from + q).sort((a, b) => P.k[b] - P.k[a] || a - b).map(problem));   // problems: most recorded work first
const KIND = { root: 'All of it', field: 'Field', problem: 'Problem', own: 'Problems' }, TAG = { t: 'Topic', f: 'Topic', k: 'Kind of sequence', y: 'Year', s: 'Source' };
const kindOf = (n) => (n.t === 'topic' ? TAG[n.kind] : KIND[n.t]);


// ---- what only this tree draws and says ----
const svg = (g, tag, attrs, text) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (text) e.textContent = text; g.append(e); return e; };
const OPEN = states[0].color, DONE = states[2].color, STEP = 2.2;   // STEP: the longest stalk (23,908 pieces) still fits above the top node
const pieces = (k) => (k ? `${fmt(k)} ${k === 1 ? 'piece' : 'pieces'}` : '');
function stalk(g, n, { x, y, r }) {              // on a problem in the arch: how much work is recorded on it, and how much of that is solved
  const L = STEP * Math.log2(1 + P.k[n.k]), d = P.k[n.k] ? L * P.c[n.k] / P.k[n.k] : 0, y0 = y - r - 1; if (!L) return;
  if (d) svg(g, 'path', { d: `M${x} ${y0}v${-d}`, stroke: DONE, 'stroke-width': 4 }); if (d < L) svg(g, 'path', { d: `M${x} ${y0 - d}v${d - L}`, stroke: OPEN, 'stroke-width': 4 });
}
function beads(g, n, { x, y }) {                 // a problem's own level: its recorded pieces, one bead each or one for every so many
  const k = P.k[n.k], COLS = 17, per = Math.max(1, Math.ceil(k / (COLS * 15))), m = Math.ceil(k / per), done = Math.round(P.c[n.k] / per), rows = Math.ceil(m / COLS);
  if (m) svg(g, 'path', { d: `M${x} ${y - 24}V${y - 40}`, stroke: 'var(--vz-phone-twig)', 'stroke-width': 3 });
  for (let q = 0; q < m; q++) { const row = Math.floor(q / COLS), len = row === rows - 1 ? m - row * COLS : COLS; svg(g, 'circle', { cx: x + ((q % COLS) - (len - 1) / 2) * 20, cy: y - 50 - row * 17.5, r: 6, fill: q < done ? DONE : OPEN }); }
  dot(g, x, y, 24, states[stateOf(n.k)]);
  if (!m) svg(g, 'text', { x, y: y - 60, 'font-size': 14, 'text-anchor': 'middle', class: 'muted' }, 'No reductions or steps recorded yet');
  if (per > 1) svg(g, 'text', { x: x + 38, y: y + 5, 'font-size': 12, class: 'muted' }, `1 bead = ${per} pieces`);
}
const WHY = {                                    // what its state rests on
  o: 'It has a Lean statement, and no proof of it has been accepted yet.', u: 'Nobody has written it in Lean yet.',
  f: 'Lean accepted a proof, but a review found that the Lean statement does not say what the problem says. So the problem itself is still open.',
  n: 'Lean accepted a proof. No maintainer has signed off yet that the Lean statement asks the original question.',
  v: 'Lean accepted a proof. A review confirmed that the Lean statement says what the problem says, and that the result is new.',
  k: 'It was solved before: Left to Solve lists it as a known result, an exercise, or settled elsewhere.',
};
function more(n, box) {
  const say = (t, cls = 'line') => { const p = document.createElement('p'); p.className = cls; p.textContent = t; box.append(p); };
  if (n.t === 'problem') {
    const k = P.k[n.k]; say(WHY[P.t[n.k]]); say(k ? `${pieces(k)} recorded: proofs that reduce it to smaller statements, and those statements (lemmas). ${fmt(P.c[n.k])} solved.` : 'Nobody has recorded a reduction or a step for it.');
    const a = document.createElement('a'); Object.assign(a, { className: 'vz-act', href: 'https://lefttosolve.com/p/' + encodeURIComponent(P.id[n.k]), target: '_blank', rel: 'noopener', textContent: 'Open on Left to Solve ↗' }); box.append(a);
  } else if (!n.kids) say('The stalk on a problem is its recorded work: one step longer for each doubling, green for the solved part. No stalk: none recorded.');
  if (n === ROOT) { say('Known math is the trunk. Each field grows from it, then topics, then problems.'); return share(n, box); }
  const f = n.fs ? n.fs.reduce((a, b) => (b.n > a.n ? b : a)) : n.t === 'problem' ? GOF[n.k].f : n.f || n.up.f || n.up.fs[0], rests = [];
  for (let c = C.get(f.grows_from); c; c = C.get(c.main)) rests.unshift(c.label); if (rests.length) say('Grows from known math: ' + rests.join(' › '), 'line rests');
  share(n, box);
}
// Share: the phone's own sheet, or a copied link. The link opens this level; ?source= says how it was passed on, as on the whole tree.
function share(n, box) {
  const b = document.createElement('button'), native = typeof navigator.share === 'function'; Object.assign(b, { type: 'button', className: 'vz-act', textContent: native ? 'Share' : 'Copy link' }); box.append(b);
  b.addEventListener('click', async () => {
    const url = (how) => `${location.origin}${location.pathname}?source=${how}${n === ROOT ? '' : '#' + encodeURI(n.key)}`, told = (method) => { if (Array.isArray(window.dataLayer)) window.dataLayer.push({ event: 'share', method, content_type: 'viz_view', item_id: 'treeofmath-levels#' + n.key }); };
    try {
      if (native) { await navigator.share({ title: n === ROOT ? 'The Tree of Math' : `${n.name} · The Tree of Math`, url: url('share') }); told('share'); } else { await navigator.clipboard.writeText(url('copy')); told('copy'); b.textContent = 'Link copied'; }
    } catch (e) { if (e.name !== 'AbortError') b.textContent = 'Couldn’t share: copy the address instead'; }
  });
}
// The whole tree (../page/) names places its own way (sel=b-num, f-…, t-….…, p-…): its links open the same place here, and "See the whole tree" goes back to it.
const AT = new Map();
for (const [sid, g] of SID) SID.set(sid, g.merged || g);
for (const b of ROOT.kids) SID.set('b-' + b.key, b);
for (const [sid, n] of [...SID].sort((a, b) => b[0].startsWith('b-') - a[0].startsWith('b-'))) if (!AT.has(n)) AT.set(n, sid);   // a field's own name first
const selOf = (n) => (n === ROOT ? '' : n.t === 'problem' ? 'p-' + P.id[n.k] : AT.get(n) || selOf(n.up));
{ const q = new URLSearchParams(location.hash.slice(1)); if (q.has('view') || q.has('sel')) { const s = q.get('sel') || '', k = s.startsWith('p-') && PBY.has(s.slice(2)) ? 'p:' + s.slice(2) : SID.has(s) ? SID.get(s).key : ''; history.replaceState(null, '', location.pathname + location.search + (k ? '#' + encodeURI(k) : '')); } }
$('whole').addEventListener('click', () => { const s = selOf(window.__phone.cur); $('whole').hash = s ? 'view=whole&sel=' + encodeURIComponent(s) : ''; });
function search(q) {                             // the eight biggest topics by that name, then the problems with the most recorded work, then the other topics
  const hit = [...NODES.values()].filter((n) => n.t !== 'own' && n !== ROOT && n.name.toLowerCase().includes(q)).sort((a, b) => b.n - a.n), ps = [];
  for (let k = 0; k < NP; k++) if (P.ti[k].toLowerCase().includes(q)) ps.push(k);
  return [...hit.slice(0, 8), ...ps.sort((a, b) => P.k[b] - P.k[a]).map(problem), ...hit.slice(8)];
}

window.__tree = { NODES, ROOT, P, stateOf, problem, SID, selOf };
window.__phone = phoneView({
  root: ROOT, title: 'The Tree of Math', states, search, more, leaf: beads, mark: stalk,
  kids: (n) => n.kids || (n.t === 'problem' ? null : listOf(n)), up: (n) => n.up, key: (n) => n.key,
  byKey: (k) => (k.startsWith('p:') ? (PBY.has(k.slice(2)) ? problem(PBY.get(k.slice(2))) : null) : NODES.get(k) || null),
  name: (n) => n.name, size: (n) => n.n, kind: kindOf, tally: (n) => n.st, state: (n) => stateOf(n.k), note: (n) => pieces(P.k[n.k]),
  line: (n) => `${fmt(n.n)} ${n.n === 1 ? 'problem' : 'problems'}${n.kids ? `, in ${fmt(n.kids.length)} ${n === ROOT ? 'fields' : 'parts'}` : ''}`,
  els: { stage: $('stage'), path: $('path'), about: $('about'), find: $('find'), rows: $('rows'), more: $('more'), up: $('up'), top: $('top'), findButton: $('seek') },
});
