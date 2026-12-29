/* The Tree of Math (joelisjoel.org/projects/treeofmath/viz/). Exported from the studio's
   research/topical-tree by to_site.py: change it there, not here.
   Base: the foundations tree (research/foundations-tree): 60 ideas from grade school to college, each pinned to
   Mathlib, branching by what each one depends on (../branches.py).
   Crown: every Left to Solve problem, on branches that exist in the data: its first field, then the topic
   tags its source gives it, in the source's order (../build.py). Nothing here is drawn for looks alone (Joel, Dec 27: "keep the
   image faithful to the data"); what each mark shows is listed in ../SOURCES.md, and ../check_marks.cjs tests it.
   Five states, one colour each (Joel, Dec 24 to 29; ../STATES.md): light blue = known math and problems solved before, gold = open,
   red = flagged, a proof of the wrong statement, light green = solved but not vetted, dark green = solved and vetted. The ring shows
   each problem's state. A line beyond it is the work recorded on that problem: light green for the solved pieces, then gold.
   Style: viz/20261228a (viz-kit.css and viewlink.js, pinned copies next to this file). Data: data.js, from ../build.py.
   Addresses: #view=<whole|open|roots>[&sel=<idea id|b-<topic>|f-<field>|t-<field>.<tag>…|p-<problem id>>][&at=x,y,zoom&v=3][&labels=8|all] */
import { readView, keepAddress, followAddress, viewsMenu, sharePanel, shareFrom } from './viewlink.js?v=20261229c';

const D = window.TOPICAL;
const $ = (id) => document.getElementById(id);
const fmt = (n) => Number(n).toLocaleString('en-US');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pct = (a, b) => (b && a ? (100 * a / b).toFixed(a / b < 0.1 ? 1 : 0) : '0');
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const clip = (t, m) => (t.length <= m ? t : t.slice(0, m - 1).replace(/\s+\S*$/, '').replace(/[\s,;:(—–-]+$/, '') + '…');   // cut at a word
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const css = getComputedStyle(document.documentElement);
const v = (name) => css.getPropertyValue(name).trim();
const KNOWN = v('--known'), GOLD = v('--gold'), GREEN = v('--solved'), TWIG = v('--twig'), RIM = v('--rim');
const mix = (p, q, u) => '#' + [1, 3, 5].map((i) => { const a = parseInt(p.slice(i, i + 2), 16), b = parseInt(q.slice(i, i + 2), 16); return Math.round(a + (b - a) * u).toString(16).padStart(2, '0'); }).join('');
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };
const VETTED = v('--vetted'), FLAG = v('--flag'), LIGHT = v('--vetted-rim');
const BG = '#000103', FG = '#eef0ff', MUTED = '#a3a9c6', DIM = 'rgba(238,240,255,0.5)', SELC = '#ffffff';
const SANS = v('--vz-sans') || 'system-ui, sans-serif';

// ---------------------------------------------------------------- data ------
const BNAME = Object.fromEntries(D.branches_found.map((b) => [b.id, b.name])); BNAME.none = 'No field yet';
const LNAME = Object.fromEntries(D.levels.map((l) => [l.id, l.name]));
const SHORT_B = { logic: 'Logic & sets', disc: 'Combinatorics', num: 'Number theory', alg: 'Algebra', geo: 'Geometry', ana: 'Analysis', prob: 'Probability', none: 'No field yet' };
const C = new Map(D.concepts.map((c) => [c.id, c]));
const kids = new Map(D.concepts.map((c) => [c.id, []])), grows = new Map(D.concepts.map((c) => [c.id, []]));
for (const c of D.concepts) { for (const p of c.parents) kids.get(p).push(c.id); if (c.main) grows.get(c.main).push(c.id); }
const T = D.total;
const FIELDS = D.fields.map((f, i) => ({ ...f, i, sid: 'f-' + slug(f.field) }));
const FBY = new Map(FIELDS.map((f) => [f.sid, f]));
const BR = D.branches.map((b) => ({ ...b, sid: 'b-' + b.id, fs: FIELDS.filter((f) => f.branch === b.id) }));
const BBY = new Map(BR.map((b) => [b.sid, b]));
const P = D.problems, PBY = new Map(P.id.map((id, k) => [id, k])), NP = P.id.length;
const STATE = [                                  // a problem's state, in the order of the phone view; problems.t has the letter (../count_states.mjs)
  { of: 'ou', color: GOLD, name: 'Open' }, { of: 'f', color: FLAG, name: 'Flagged' }, { of: 'n', color: GREEN, name: 'Solved, not vetted' },
  { of: 'v', color: VETTED, name: 'Solved and vetted' }, { of: 'k', color: KNOWN, name: 'Solved before' } ];
const stateOf = (k) => STATE.findIndex((q) => q.of.includes(P.t[k]));
const share = (k) => (P.k[k] ? P.c[k] / P.k[k] : 0);   // how much of a problem's line is green: its solved pieces
const counts = (x) => STATE.map((q) => [...q.of].reduce((n, c) => n + x.st[c], 0)), solved = (x) => x.st.k + x.st.v, open = (x) => x.st.o + x.st.u;
// The branches between a field and its problems, in the order they are drawn. A branch holds the problems at .. at + n - 1:
// first those of its own sub-branches, then those that hang from it directly.
const G = D.groups.f.map((f, i) => ({ i, f: FIELDS[f], up: D.groups.p[i], n: D.groups.n[i], name: D.groups.t[i], kind: D.groups.k[i], ch: [] }));
for (const g of G) if (g.up >= 0) G[g.up].ch.push(g); else g.f.top = g;
{ let at = 0; for (const f of FIELDS) { (function put(g, a) { g.at = a; g.d = g.up < 0 ? 0 : G[g.up].d + 1; for (const c of g.ch) { put(c, a); a += c.n; } g.own = a; })(f.top, at); f.at = at; at += f.n; } }
const GBY = new Map();
for (const g of G) {                            // a branch's address: its field and tags, spelled out
  if (g.up < 0) { g.sid = g.f.sid; continue; }
  const base = (g.d === 1 ? 't-' + slug(g.f.field) : G[g.up].sid) + '.' + (slug(g.name) || 'x'); let id = base;
  for (let q = 2; GBY.has(id); q++) id = `${base}-${q}`;
  g.sid = id; GBY.set(id, g);
}

// ---------------------------------------------------------------- layout ----
// The crown stands on a true circle, RB from the centre, at every screen size. Inside it the ideas branch from a root
// below the centre: they are placed in a disc by angle and by how many ideas deep they are, and a Moebius map moves the
// disc's centre down to the root. It keeps circles circular, so branches still meet the crown squarely.
// Every problem gets the same angle. Its state is on the ring (R1, BAND wide: the width is layout only). A line goes out from RL
// only for recorded work: STEP for each doubling of its reductions and steps, so lengths can be compared all the way round.
const deg = Math.PI / 180, SWEEP = 248, RB = 6.8, R1 = 8.6, BAND = 0.2, RL = R1 + BAND + 0.06, STEP = 0.28, LOW = 0.55, GROUND = -RB - 0.6;
const GAP_FIELD = 0.3 * deg, GAP_TOPIC = 1.5 * deg;                          // empty angle between fields, and between topics
const lenOf = (k) => STEP * Math.log2(1 + P.k[k]);
const TALL = P.k.reduce((m, x, k) => (x > P.k[m] ? k : m), 0), RX = RL + lenOf(TALL);            // the problem with the most reductions and steps, and how far its line goes
const VR = RL + STEP * Math.log2(1 + [...P.k].sort((a, b) => a - b)[Math.floor(NP * 0.99)]);      // the whole-tree view holds 99 problems in 100; the longest lines run past it
const PER = (SWEEP * deg - FIELDS.reduce((s, f, i) => s + (!i ? 0 : FIELDS[i - 1].branch === f.branch ? GAP_FIELD : GAP_TOPIC), 0)) / NP, ROW = PER * R1;   // one problem's angle, and its width on the ring
const A = new Float64Array(NP);                 // each problem's angle
{
  let cur = (90 + SWEEP / 2) * deg;
  FIELDS.forEach((f, i) => {
    if (i) cur -= FIELDS[i - 1].branch === f.branch ? GAP_FIELD : GAP_TOPIC;
    f.a0 = cur; for (let k = f.at; k < f.at + f.n; k++) A[k] = f.a0 - (k - f.at + 0.5) * PER;
    cur -= f.n * PER; f.a1 = cur; f.a = (f.a0 + f.a1) / 2;
  });
  for (const b of BR) { b.a0 = b.fs[0].a0; b.a1 = b.fs[b.fs.length - 1].a1; }
  for (const g of G) { g.a0 = g.f.a0 - (g.at - g.f.at) * PER; g.a1 = g.a0 - g.n * PER; g.a = (g.a0 + g.a1) / 2; g.r = RB + (R1 - RB - 0.06) * (1 - 0.5 ** g.d); }   // the more tags, the closer to the ring
}
const pol = (a, r) => [r * Math.cos(a), r * Math.sin(a)];
const crownAt = (a, al) => pol(a, RB + al);
const disc = (rho, phi) => {                    // the map: 0 goes to the root, the rim to the rim
  const x = rho * Math.cos(phi), y = rho * Math.sin(phi), ni = y - LOW, dr = 1 - LOW * y, di = LOW * x, d = dr * dr + di * di;
  return [RB * (x * dr + ni * di) / d, RB * (ni * dr - x * di) / d];
};
const rimPhi = (th) => {                        // the angle at the root of the branch that meets the rim at angle th
  const x = Math.cos(th), ni = Math.sin(th) + LOW, dr = 1 + LOW * Math.sin(th), di = -LOW * x, p = Math.atan2(ni * dr - x * di, x * dr + ni * di);
  return p < -Math.PI / 2 ? p + 2 * Math.PI : p;
};
const rhoOf = (t) => { const y = -LOW + t * (1 + LOW); return (y + LOW) / (1 + LOW * y); };   // even steps up the middle
const at0 = (p) => disc(rhoOf(p.t), p.p);
for (const f of FIELDS) f.phi = rimPhi(f.a);
const POS = {};                                 // idea id → { t: how far out, 0 to 1; p: angle at the root }
{
  // Tips first: a tip stands near its own fields, or in order between its neighbours, with room to breathe.
  const tips = [], own = {}, DEEP = Math.max(...D.concepts.map((c) => c.step));
  for (const c of D.concepts) {                 // concepts come in drawing order; its own fields come after its branches
    const fe = FIELDS.filter((f) => f.grows_from === c.id), n = fe.reduce((s, f) => s + f.n, 0);
    if (!grows.get(c.id).length || fe.length) tips.push({ id: c.id, fe, n, w: 0.9 + 0.13 * Math.sqrt(n / 250) });
  }
  const order = []; (function walk(id) { grows.get(id).forEach(walk); const q = tips.find((x) => x.id === id); if (q) order.push(q); })('logic');
  const p0 = rimPhi(FIELDS[0].a0), p1 = rimPhi(FIELDS.filter((f) => f.grows_from).pop().a1), tw = order.reduce((s, q) => s + q.w, 0);
  let cur = p0;
  for (const q of order) { const w = q.w / tw * (p0 - p1), mid = cur - w / 2; cur -= w; own[q.id] = q.fe.length ? 0.22 * mid + 0.78 * q.fe.reduce((s, f) => s + f.phi * f.n, 0) / q.n : mid; }
  for (let it = 0; it < 400; it++) for (let i = 1; i < order.length; i++) { const e = (0.05 - own[order[i - 1].id] + own[order[i].id]) / 2; if (e > 0) { own[order[i - 1].id] += e; own[order[i].id] -= e; } }
  const ang = {};
  (function up(id) { const ks = grows.get(id); ks.forEach(up); const xs = ks.map((k) => ang[k]); if (id in own) xs.push(own[id]); ang[id] = xs.reduce((s, x) => s + x, 0) / xs.length; })('logic');
  for (const c of D.concepts) POS[c.id] = { t: 0.84 * c.step / DEEP, p: c.id === 'logic' ? Math.PI / 2 : ang[c.id] };
}
const posC = (c) => at0(POS[c.id]);
const thick = (id) => 0.055 * Math.sqrt(1 + C.get(id).rests);    // the more ideas rest on it, the thicker the branch

// a branch: leaves its parent the way the parent was growing, arrives pointing outward
function dirAt(p) { const a = at0({ t: Math.max(0, p.t - 0.01), p: p.p }), b = at0({ t: Math.min(1, p.t + 0.01), p: p.p }), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; }
function strip(p0, p1, w0, w1, m = 26) {
  const a = at0(p0), b = at0(p1), dd = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, ch = [(b[0] - a[0]) / dd, (b[1] - a[1]) / dd];
  const o = p0.t === 0 ? [0, 1] : dirAt(p0), e = dirAt(p1), pts = [], l = [], r = [];
  const c0 = [0, 1].map((q) => a[q] + (o[q] * 0.55 + ch[q] * 0.45) * dd * 0.42), c1 = [0, 1].map((q) => b[q] - (e[q] * 0.6 + ch[q] * 0.4) * dd * 0.36);
  for (let k = 0; k <= m; k++) { const u = k / m, w = 1 - u; pts.push([0, 1].map((q) => w * w * w * a[q] + 3 * w * w * u * c0[q] + 3 * w * u * u * c1[q] + u * u * u * b[q])); }
  for (let k = 0; k <= m; k++) {
    const s = pts[Math.max(0, k - 1)], t = pts[Math.min(m, k + 1)], dx = t[0] - s[0], dy = t[1] - s[1], d = Math.hypot(dx, dy) || 1, w = (w0 + (w1 - w0) * Math.pow(k / m, 0.7)) / 2;
    l.push([pts[k][0] - dy / d * w, pts[k][1] + dx / d * w]); r.push([pts[k][0] + dy / d * w, pts[k][1] - dx / d * w]);
  }
  return { l, r };
}
function outline(s, p = new Path2D()) { s.l.forEach((q, i) => (i ? p.lineTo(...q) : p.moveTo(...q))); for (let i = s.r.length - 1; i >= 0; i--) p.lineTo(...s.r[i]); p.closePath(); return p; }
const LIMBS = [...D.concepts].sort((a, b) => a.rests - b.rests).map((c) => {
  const w = thick(c.id), knot = new Path2D(); knot.arc(...posC(c), w / 2, 0, 7);
  let s;
  if (c.main) s = strip(POS[c.main], POS[c.id], w, w);
  else { const y0 = posC(c)[1]; s = { l: [[-w / 2, GROUND], [-w / 2, y0]], r: [[w / 2, GROUND], [w / 2, y0]] }; }   // the trunk
  return { id: c.id, w, path: outline(s), knot, mid: s.l.map((q, i) => [(q[0] + s.r[i][0]) / 2, (q[1] + s.r[i][1]) / 2]) };
});
const THREADS = [];                             // an idea's other dependencies
for (const c of D.concepts) for (const q of c.parents) if (q !== c.main) {
  const a = POS[q], b = POS[c.id], p = new Path2D();
  for (let k = 0; k <= 24; k++) { const u = k / 24, e = u * u * (3 - 2 * u), xy = disc(rhoOf(a.t + (b.t - a.t) * u), a.p + (b.p - a.p) * e); k ? p.lineTo(...xy) : p.moveTo(...xy); }
  THREADS.push({ from: q, to: c.id, p });
}
// Topic branches: width by the problems on them, the same rule from the idea a field grows from down to the last tag.
// The smallest (under a dozen problems) are thinner than the rule, at 0.7 of the room their problems have, so that neighbours don't merge.
const wideOf = (n) => Math.min(0.0014 * Math.sqrt(n), 0.7 * n * ROW);
for (const f of FIELDS) {                       // from the idea a field grows from to the field
  const end = pol(f.a, RB);
  if (f.grows_from) { const s = strip(POS[f.grows_from], { t: 1, p: f.phi }, wideOf(f.n), wideOf(f.n)); f.line = s.l.map((q, i) => [(q[0] + s.r[i][0]) / 2, (q[1] + s.r[i][1]) / 2]); }
  else f.line = Array.from({ length: 27 }, (_, q) => { const u = q / 26, w = 1 - u, c0 = [0.7, -RB * 0.72], c1 = [end[0] * 0.62, end[1] * 0.78]; return [0, 1].map((i) => w * w * w * [0.12, GROUND + 0.05][i] + 3 * w * w * u * c0[i] + 3 * w * u * u * c1[i] + u * u * u * end[i]); });   // no field yet: straight from the ground, not from any idea
  f.path = new Path2D(); f.line.forEach((q, i) => (i ? f.path.lineTo(...q) : f.path.moveTo(...q)));
}
const bend = (a0, r0, a1, r1) => { const m = r0 + (r1 - r0) * 0.55; return [pol(a0, r0), pol(a0, m), pol(a1, m), pol(a1, r1)]; };   // leaves outward, arrives outward
for (const g of G) if (g.up >= 0) {             // from a field or tag to the next tag
  const u = G[g.up], b = bend(u.a, u.r, g.a, g.r); g.b = b;
  g.path = new Path2D(); g.path.moveTo(...b[0]); g.path.bezierCurveTo(...b[1], ...b[2], ...b[3]);
}
const alongB = (b, u) => { const w = 1 - u; return [0, 1].map((i) => w * w * w * b[0][i] + 3 * w * w * u * b[1][i] + 3 * w * u * u * b[2][i] + u * u * u * b[3][i]); };
const UNDER = R1 - 0.07, ARC = 0.03;                         // the arc under the ring that holds a stem's problems
for (const g of G) if (g.own < g.at + g.n) {    // the problems that hang from a branch directly: one stem, as thick as a branch of that many, and an arc along them
  const a0 = g.a0 - (g.own - g.at) * PER, p = new Path2D(), m = g.r + (R1 - g.r) * 0.55, q = Math.max(2, Math.ceil((a0 - g.a1) / 0.03));
  p.moveTo(...pol(g.a, g.r)); p.bezierCurveTo(...pol(g.a, m), ...pol(a0, m), ...pol(a0, R1));
  for (let i = 1; i <= q; i++) p.lineTo(...pol(a0 + (g.a1 - a0) * i / q, R1));
  p.bezierCurveTo(...pol(g.a1, m), ...pol(g.a, m), ...pol(g.a, g.r)); p.closePath(); g.fan = p;   // the space between, for taps
  const b = bend(g.a, g.r, (a0 + g.a1) / 2, UNDER + ARC / 2); g.stem = new Path2D(); g.stem.moveTo(...b[0]); g.stem.bezierCurveTo(...b[1], ...b[2], ...b[3]);
  g.arc = new Path2D(); g.arc.arc(0, 0, UNDER, g.a1, a0); g.on = g.at + g.n - g.own;
}
const GOF = new Uint16Array(NP); for (const g of G) for (let k = g.own; k < g.at + g.n; k++) GOF[k] = g.i;   // the branch each problem hangs from

// The problems: each has its state on the ring, and a straight line outward for its recorded work.
const onHair = (k, t) => pol(A[k], RL + lenOf(k) * t);
const LAYERS = 8;                               // neighbours go to different layers, so where many lines share a pixel its colour is a fair mix
function linesOf(lo, hi) {
  const out = Array.from({ length: LAYERS }, () => STATE.map(() => new Path2D()));   // one path for each colour
  for (let k = lo; k < hi; k++) {
    const L = out[k % LAYERS], c = Math.cos(A[k]), s = Math.sin(A[k]), len = lenOf(k), m = RL + len * share(k), e = RL + len, t = R1 + BAND, ring = L[stateOf(k)];
    ring.moveTo(R1 * c, R1 * s); ring.lineTo(t * c, t * s);
    if (m > RL) { L[2].moveTo(RL * c, RL * s); L[2].lineTo(m * c, m * s); }
    if (m < e) { L[0].moveTo(m * c, m * s); L[0].lineTo(e * c, e * s); }
  }
  return out;
}
const CHUNK = 512, CH = [];
for (let lo = 0; lo < NP; lo += CHUNK) {
  const hi = Math.min(NP, lo + CHUNK); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let k = lo; k < hi; k++) for (const r of [R1, RL + lenOf(k)]) { const [x, y] = pol(A[k], r); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  CH.push({ lo, hi, box: [x0, y0, x1, y1], lines: linesOf(lo, hi) });
}
const EXT = [-VR, GROUND, VR, VR];              // what the whole-tree view holds
const REACH = new Float32Array(720); for (let k = 0; k < NP; k++) { const q = Math.floor(((A[k] + 2 * Math.PI) % (2 * Math.PI)) / Math.PI * 360) % 720; REACH[q] = Math.max(REACH[q], RL + lenOf(k)); }   // the longest line in each half degree
const reach = (a, half) => { let m = R1; for (let x = a - half; x <= a + half + 1e-9; x += Math.PI / 720) m = Math.max(m, REACH[Math.floor(((x + 4 * Math.PI) % (2 * Math.PI)) / Math.PI * 360) % 720]); return m; };

// ---------------------------------------------------------------- camera ----
const cv = $('cv'), mainCtx = cv.getContext('2d');
let ctx = mainCtx;                               // drawing helpers use ctx; the tree's bitmap swaps it
const treeCv = document.createElement('canvas'), treeCtx = treeCv.getContext('2d');
let cache = null, busyUntil = 0, idleT = 0;       // the tree as a bitmap, for smooth pans and zooms
let W = 0, H = 0, DPR = 1;
const cam = { x: 0, y: 0, s: 40 };               // one scale for x and y: a circle stays a circle
const sx = (x) => W / 2 + (x - cam.x) * cam.s, sy = (y) => H / 2 - (y - cam.y) * cam.s;
const wx = (X) => cam.x + (X - W / 2) / cam.s, wy = (Y) => cam.y - (Y - H / 2) / cam.s;
const WORLD = () => { const m = W >= 760 ? 1.5 : 0.4; return [EXT[0] - m, GROUND - 0.7, EXT[2] + m, EXT[3] + (W >= 760 ? 0.6 : 2)]; };
const ROOTS = () => [-RB - 0.3, GROUND - 0.7, RB + 0.3, RB + 0.3];
const COMPACT = matchMedia('(max-width: 760px), (max-width: 980px) and (orientation: portrait), (max-height: 520px)');   // same rule as the page's CSS: the panel is folded
let beside = true, small = false;                // the tree stands beside the panel, or below it; a small tree has shorter names
function freeRect(withPop = true) {              // where the tree goes: beside or below the panel, whichever shows it larger
  const h = $('hud').getBoundingClientRect(), p = !$('pop').hidden && withPop ? $('pop').getBoundingClientRect() : null, side = p && p.width < W * 0.6;
  const bar = $('controls').querySelector('.vz-row').getBoundingClientRect().top - 10, r = (side ? p.left : W) - 12, b = p && !side ? p.top - 10 : bar;
  const next = [h.right + 12, 12, r, Math.max(120, b)], under = [8, h.bottom + 8, r + 4, Math.max(h.bottom + 120, b)];
  const size = (q) => Math.min((q[2] - q[0]) / (EXT[2] - EXT[0]), (q[3] - q[1]) / (EXT[3] - GROUND));
  beside = size(next) > size(under); return beside ? next : under;
}
function fitBox(b, rect = freeRect()) {
  const [l, tp, r, bt] = rect;
  const s = Math.min((r - l) / (b[2] - b[0]), (bt - tp) / (b[3] - b[1]));
  const cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
  return { x: cx - ((l + r) / 2 - W / 2) / s, y: cy + ((tp + bt) / 2 - H / 2) / s, s };
}
const home = () => fitBox(WORLD(), freeRect(false));
let fly = null, raf = 0, grow = 1, growT0 = 0;    // grow: the opening, when the tree comes up from its root
const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
function flyTo(to, ms = 900) {
  if (reduceMotion || ms === 0) { Object.assign(cam, to); fly = null; draw(); return; }
  fly = { from: { ...cam }, to, t0: performance.now(), ms }; frame();
}
function frame() { if (!raf) raf = requestAnimationFrame(tick); }
function tick(now) {
  raf = 0;
  if (fly) {
    const u = Math.min(1, (now - fly.t0) / fly.ms), e = ease(u);
    const ls = Math.log(fly.from.s) + (Math.log(fly.to.s) - Math.log(fly.from.s)) * e;
    cam.x = fly.from.x + (fly.to.x - fly.from.x) * e; cam.y = fly.from.y + (fly.to.y - fly.from.y) * e; cam.s = Math.exp(ls);
    if (u >= 1) fly = null;
  }
  if (grow < 1) grow = Math.min(1, (now - growT0) / 1500);
  draw();
  if (fly || grow < 1) frame(); else sync();
}

// ------------------------------------------------------------- selection ----
let sel = null, over = null;                     // { kind: 'concept'|'branch'|'field'|'group'|'problem', id }; what the pointer is on
function ancestors(id) {
  const out = new Set([id]), stack = [id];
  while (stack.length) { const k = stack.pop(); for (const p of C.get(k).parents) if (!out.has(p)) { out.add(p); stack.push(p); } }
  return out;
}
const fieldOf = (k) => G[GOF[k]].f;
function selFields() {          // the fields a selection lights
  if (!sel) return null;
  if (sel.kind === 'field') return new Set([sel.id]);
  if (sel.kind === 'branch') return new Set(BBY.get(sel.id).fs.map((f) => f.sid));
  if (sel.kind === 'problem') return new Set([fieldOf(PBY.get(sel.id)).sid]);
  if (sel.kind === 'group') return new Set([GBY.get(sel.id).f.sid]);
  return new Set(FIELDS.filter((f) => f.grows_from && ancestors(f.grows_from).has(sel.id)).map((f) => f.sid));
}
function litRanges() {        // the problems a selection lights, as [first, last + 1)
  if (!sel) return null;
  if (sel.kind === 'problem') { const k = PBY.get(sel.id); return [[k, k + 1]]; }
  if (sel.kind === 'group') { const g = GBY.get(sel.id); return [[g.at, g.at + g.n]]; }
  const fs = selFields(); return FIELDS.filter((f) => fs.has(f.sid)).map((f) => [f.at, f.at + f.n]);
}
const lineage = (g) => { const out = []; for (; g; g = g.up < 0 ? null : G[g.up]) out.unshift(g); return out; };   // a branch and all it grows from, the field first
function litIdeas() {
  if (!sel) return null;
  if (sel.kind === 'concept') return ancestors(sel.id);
  const out = new Set();
  for (const sid of selFields()) { const f = FBY.get(sid); if (f.grows_from) for (const a of ancestors(f.grows_from)) out.add(a); }
  return out;
}

// ---------------------------------------------------------------- drawing ---
let placed = [], FR = [0, 0, 0, 0], nameBoxes = [];
const fits = (a) => !placed.some((b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]);
function put(text, x, y, size, weight, color) {   // left edge, middle
  ctx.font = `${weight} ${size}px ${SANS}`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(0,1,3,0.9)'; ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y);
}
const wide = (text, size, weight) => { ctx.font = `${weight} ${size}px ${SANS}`; return ctx.measureText(text).width; };
function label(text, cands, { size = 12, weight = 500, color = FG, tries = 1, force = false, slack = 0.5 } = {}) {
  const w = wide(text, size, weight), h = size + 4;
  for (const [x, y, sd] of cands) {
    const want = sd > 0 ? x : sd < 0 ? x - w : x - w / 2;
    const x0 = Math.max(FR[0] + 2, Math.min(FR[2] - w - 2, want));
    if (Math.abs(x0 - want) > w * slack || y < 8 || y > H - 8) continue;
    for (let k = 0; k < tries * 2 + 1; k++) {
      const yy = y + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * h * 0.6;
      const box = [x0 - 3, yy - h / 2, x0 + w + 3, yy + h / 2];
      if (!force && !fits(box)) continue;
      placed.push(box); put(text, x0, yy, size, weight, color);
      return box;
    }
    if (force) break;
  }
  return null;
}
const around = (X, Y, r, sd) => [[X + sd * r, Y, sd], [X - sd * r, Y, -sd], [X, Y - r - 5, 0], [X, Y + r + 5, 0]];
// A topic's name stands just outside the crown, clear of the longest line there and on the screen.
function topicLabel(b, on) {
  const size = small ? 12 : 13.5, sub = small ? `${pct(solved(b), b.n)}% solved` : `${fmt(b.n)} · ${pct(solved(b), b.n)}% solved, ${pct(b.st.n, b.n)}% not vetted`, ss = small ? 11 : 11.5;
  const w = Math.max(wide(SHORT_B[b.id], size, 650), wide(sub, ss, 500)), h = size + ss + 9, cx = sx(0), cy = sy(0);
  const mid = (b.a0 + b.a1) / 2, spots = [0, 0.2, -0.2, 0.36, -0.36, 0.48, -0.48].map((q) => mid + q * (b.a0 - b.a1));
  for (const a of spots) for (const lift of [0, 14, 30, 48]) {
    const c = Math.cos(a), s = Math.sin(a), R = (Math.min(VR, reach(a, Math.min(0.5, w / 2 / (R1 * cam.s)))) + 0.25) * cam.s, r = R + lift, X = cx + r * c, Y = cy - r * s;
    const x0 = X - w * (0.5 - 0.5 * c / Math.max(Math.abs(c), Math.abs(s))), y0 = Y - h * (0.5 + 0.5 * s / Math.max(Math.abs(c), Math.abs(s)));
    const box = [x0 - 3, y0, x0 + w + 3, y0 + h];
    const nx = Math.max(box[0], Math.min(cx, box[2])), ny = Math.max(box[1], Math.min(cy, box[3]));
    if (box[0] < FR[0] || box[2] > FR[2] || box[1] < 4 || box[3] > H - 4 || Math.hypot(nx - cx, ny - cy) < R - 0.3 * cam.s || !fits(box)) continue;
    placed.push(box); nameBoxes.push([b.sid, box]);
    const left = c < -0.3 ? 1 : c > 0.3 ? 0 : 0.5;
    put(SHORT_B[b.id], x0 + (w - wide(SHORT_B[b.id], size, 650)) * left, y0 + size / 2 + 2, size, 650, on ? SELC : FG);
    put(sub, x0 + (w - wide(sub, ss, 500)) * left, y0 + size + ss / 2 + 6, ss, 500, MUTED);
    return true;
  }
  if (names === '3' && !on) return false;        // no room outside: one line just inside the crown
  const text = `${SHORT_B[b.id]} · ${pct(solved(b), b.n)}% solved`, all = placed;
  let box = null;
  for (const strict of [true, false]) {          // clear of the ideas' lights if it can be
    if (!strict) placed = placed.filter((q) => !q.dot);
    const end = b === BR[0] ? b.a0 + 0.13 : b === BR[BR.length - 1] ? b.a1 - 0.13 : null;   // the crown's two ends have room below them
    if (end !== null) { const [x, y] = crownAt(end, 2.4); box ||= label(text, [[sx(x), sy(y), 0]], { size, weight: 650, color: on ? SELC : FG, tries: 1 }); }
    for (const al of [-0.5, -1.1, -1.8, -2.6]) for (const q of [0, 0.25, -0.25, 0.45, -0.45, 0.6, -0.6]) {
      const a = mid + q * (b.a0 - b.a1), c = Math.cos(a), [x, y] = crownAt(a, al);
      box ||= label(text, [[sx(x), sy(y), c > 0.4 ? -1 : c < -0.4 ? 1 : 0]], { size, weight: 650, color: on ? SELC : FG, tries: 0 });
    }
  }
  if (box) { all.push(box); nameBoxes.push([b.sid, box]); }
  placed = all;
  return !!box;
}
function worldT() { ctx.setTransform(DPR * cam.s, 0, 0, -DPR * cam.s, DPR * (W / 2 - cam.x * cam.s), DPR * (H / 2 + cam.y * cam.s)); }
function screenT() { ctx.setTransform(DPR, 0, 0, DPR, 0, 0); }
const inView = (b, pad = 0) => sx(b[2]) > -pad && sx(b[0]) < W + pad && sy(b[1]) > -pad && sy(b[3]) < H + pad;
function piecesOf(ranges) {                     // the parts of the crown on the screen: all of it, or some problems
  if (!ranges) return CH.filter((c) => inView(c.box, 4));
  const out = [];
  for (const [lo, hi] of ranges) for (const c of CH) if (c.lo < hi && c.hi > lo && inView(c.box, 4)) out.push(c.lo >= lo && c.hi <= hi ? c : { lines: linesOf(Math.max(lo, c.lo), Math.min(hi, c.hi)) });
  return out;
}
function drawCrown(ranges, px) {                // world transform set
  const sp = ROW * cam.s, al = Math.max(0.3, Math.min(0.95, 0.3 + 0.2 * Math.log(sp / 0.04))), lw = px * Math.max(0.45, Math.min(sp * 0.62, 3));
  ctx.lineCap = 'butt'; ctx.lineWidth = lw;
  const styles = STATE.map((q) => rgba(q.color, al));
  for (const c of piecesOf(ranges)) c.lines.forEach((L, i) => { for (let j = 0; j < 5; j++) { const q = (i + j) % 5; ctx.strokeStyle = styles[q]; ctx.stroke(L[q]); } });   // each layer starts on another colour, so none is always on top
  if (sp >= 5) for (const c of CH) if (inView(c.box, 4)) for (let k = c.lo; k < c.hi; k++) if (!ranges || ranges.some(([lo, hi]) => k >= lo && k < hi)) { if (P.k[k]) ticks(k, lw * 0.6, 0.8, ROW * 0.36); place(k, Math.min(ROW * 0.62, 9 / cam.s)); }
}
function place(k, w) {                          // close in: a problem's place on the ring, marked as in the phone view: flagged hollow, vetted with a light rim
  const q = stateOf(k), bit = (d) => { const p = new Path2D(); p.moveTo(...pol(A[k], R1 + d)); p.lineTo(...pol(A[k], R1 + BAND - d)); return p; }, d = w * 0.22;
  ctx.lineCap = 'butt'; ctx.strokeStyle = q === 3 ? LIGHT : STATE[q].color; ctx.lineWidth = w; ctx.stroke(bit(0));
  if (q === 1 || q === 3) { ctx.strokeStyle = q === 1 ? BG : VETTED; ctx.lineWidth = w - 2 * d; ctx.stroke(bit(d)); }
}
function ticks(k, lw, a, half) {                // close in: a problem's reductions and steps as ticks across its line, solved ones first, as many as fit
  const L = lenOf(k), c = Math.cos(A[k]), s = Math.sin(A[k]), p0 = pol(A[k], RL), p1 = pol(A[k], RL + L);
  if (!inView([Math.min(p0[0], p1[0]), Math.min(p0[1], p1[1]), Math.max(p0[0], p1[0]), Math.max(p0[1], p1[1])], 20)) return;
  const all = P.k[k], m = Math.min(all, Math.floor(L * cam.s / 3.4)), done = P.c[k] / all, ps = [new Path2D(), new Path2D()];
  for (let q = 0; q < m; q++) { const u = (q + 0.5) / m, r = RL + L * u, p = ps[u < done ? 0 : 1]; p.moveTo(r * c - half * s, r * s + half * c); p.lineTo(r * c + half * s, r * s - half * c); }
  ctx.lineWidth = lw; ctx.strokeStyle = rgba(GREEN, a); ctx.stroke(ps[0]); ctx.strokeStyle = rgba(GOLD, a); ctx.stroke(ps[1]);
}
const THICK = G.filter((g) => g.path).sort((p, q) => q.n - p.n);   // thick branches first, so a thin one is never hidden
const SHOOT = mix(TWIG, KNOWN, 0.22), LIT = '#bccaff';
function drawBranches(ranges, px) {             // from each field out to its problems; world transform set
  const on = (g) => !ranges || ranges.some(([lo, hi]) => g.at < hi && g.at + g.n > lo), sp = ROW * cam.s, stems = sp >= 1.2, color = ranges ? LIT : SHOOT;
  ctx.lineCap = 'butt';
  if (!stems) for (const g of G) if (g.stem && on(g) && (!ranges || ranges.some(([lo, hi]) => g.own < hi && g.at + g.n > lo && hi - lo > 1))) {
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(wideOf(g.on), (ranges ? 0.9 : 0.4) * px); ctx.stroke(g.stem); ctx.lineWidth = Math.max(ARC, 0.6 * px); ctx.stroke(g.arc);
  }
  if (stems || (ranges && ranges.length === 1 && ranges[0][1] - ranges[0][0] === 1)) {   // room for each problem's own stem
    const p = new Path2D(), stem = (k) => { const g = G[GOF[k]], b = bend(g.a, g.r, A[k], R1); p.moveTo(...b[0]); p.bezierCurveTo(...b[1], ...b[2], ...b[3]); };
    for (const [lo, hi] of ranges || [[0, NP]]) for (const c of CH) if (c.lo < hi && c.hi > lo && (hi - lo === 1 || inView(c.box, 40 + (R1 - RB) * cam.s))) for (let k = Math.max(lo, c.lo); k < Math.min(hi, c.hi); k++) stem(k);
    ctx.strokeStyle = rgba(color, ranges ? 0.8 : 0.5); ctx.lineWidth = px * Math.max(ranges ? 0.9 : 0.4, Math.min(sp * 0.3, 1.6)); ctx.stroke(p);
  }
  ctx.strokeStyle = color;
  for (const g of THICK) if (on(g)) { ctx.lineWidth = Math.max(wideOf(g.n), (ranges ? 0.9 : 0.4) * px); ctx.stroke(g.path); }
}
const woodOf = (rests) => mix(TWIG, KNOWN, Math.sqrt((1 + rests) / D.concepts.length));   // the trunk is light blue; the wood darkens toward the twigs
function drawBase(px, FS, LI) {                 // known math: threads, the way out to each field, then branches from thin to thick
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const q of THREADS) { const on = LI && LI.has(q.from) && LI.has(q.to); ctx.strokeStyle = on ? rgba(SELC, 0.6) : rgba(KNOWN, LI ? 0.05 : 0.13); ctx.lineWidth = (on ? 1.2 : 0.7) * px; ctx.stroke(q.p); }
  for (const pass of FS ? [0, 1] : [0]) for (const f of FIELDS) {   // round ends, so a field meets its branches without a notch
    const on = FS && FS.has(f.sid); if (!!on !== !!pass) continue;
    ctx.strokeStyle = on ? LIT : SHOOT; ctx.globalAlpha = (FS && !on ? 0.35 : 1) * (f.grows_from ? 1 : 0.6); ctx.lineWidth = Math.max(wideOf(f.n), 0.5 * px); ctx.stroke(f.path);
  }
  ctx.globalAlpha = 1; ctx.lineCap = 'round';
  for (const pass of LI ? [0, 1] : [1]) {        // the lit branches go on top of the rest
    const list = LIMBS.filter((q) => !LI || LI.has(q.id) === !!pass), on = LI && pass;
    ctx.globalAlpha = pass ? 1 : 0.38;
    for (const q of list) { ctx.strokeStyle = rgba(on ? SELC : RIM, on ? 0.95 : 0.5 + 0.45 * Math.sqrt(C.get(q.id).rests / 60)); ctx.lineWidth = 2 * Math.min((on ? 1.5 : 1.1) * px, q.w * 0.16); ctx.stroke(q.path); ctx.stroke(q.knot); }
    ctx.globalAlpha = 1;
    for (const q of list) { const wood = pass ? woodOf(C.get(q.id).rests) : '#38426b'; ctx.fillStyle = BG; ctx.fill(q.path); ctx.fill(q.knot); ctx.fillStyle = wood; ctx.fill(q.path); ctx.fill(q.knot); }
  }
}
function drawTree() {
  const px = 1 / cam.s, FS = selFields(), LI = litIdeas(), lit = litRanges();
  ctx = treeCtx; treeCv.width = cv.width; treeCv.height = cv.height;
  worldT(); drawBranches(null, px); drawCrown(null, px);
  if (lit) { screenT(); ctx.fillStyle = 'rgba(0,1,3,0.74)'; ctx.fillRect(0, 0, W, H); worldT(); drawBranches(lit, px); drawCrown(lit, px); }
  drawBase(px, FS, LI);
  ctx = mainCtx;
}
function draw() {
  screenT();
  ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  placed = []; nameBoxes = [];
  freeRect(); FR = beside ? [$('hud').getBoundingClientRect().right + 4, 0, $('pop').hidden ? W : $('pop').getBoundingClientRect().left - 4, H] : [0, 0, W, H];
  for (const id of ['hud', 'pop', 'controls']) {
    const el = $(id); if (el.hidden) continue;
    const r = (id === 'controls' ? el.querySelector('.vz-row') : el).getBoundingClientRect();
    if (r.width) placed.push([r.left - 4, r.top - 4, r.right + 4, r.bottom + 4]);
  }
  // Tens of thousands of lines are slow to draw, so the tree goes to a bitmap once per resting view, and moving
  // views show that bitmap scaled until the camera settles.
  const key = [cam.x, cam.y, cam.s, W, H, DPR, selKey()].join(), busy = !!fly || !!drag || performance.now() < busyUntil;
  if (!cache || (!busy && cache.key !== key)) { drawTree(); cache = { key, cam: { ...cam }, W, H }; }
  if (cache.key !== key) { clearTimeout(idleT); idleT = setTimeout(() => { if (!fly && !drag) draw(); }, 180); }
  ctx.save();
  if (grow < 1) { const [x, y] = posC(C.get('logic')), e = 1 - (1 - grow) ** 2.2; ctx.beginPath(); ctx.arc(sx(x), sy(y), Math.max(1, e * (RX + 7) * cam.s), 0, 7); ctx.clip(); }
  { const a = cam.s / cache.cam.s, bx = W / 2 - a * cache.W / 2 + (cache.cam.x - cam.x) * cam.s, by = H / 2 - a * cache.H / 2 - (cache.cam.y - cam.y) * cam.s;
    ctx.setTransform(a, 0, 0, a, DPR * bx, DPR * by); ctx.drawImage(treeCv, 0, 0); }
  ctx.restore(); screenT();
  if (grow < 0.75) return;                       // names come in once the tree is up
  const LI = litIdeas(), dz = Math.max(0.6, Math.min(1.6, (cam.s / 32) ** 0.5));
  for (const c of D.concepts) {                  // ideas: small lights on the branches
    const [x, y] = posC(c), X = sx(x), Y = sy(y), top = sel && sel.kind === 'concept' && sel.id === c.id, r = top ? 6 : (1.5 + 0.12 * Math.sqrt(c.rests)) * dz;
    ctx.beginPath(); ctx.arc(X, Y, r, 0, 7); ctx.fillStyle = FG; ctx.globalAlpha = LI && !LI.has(c.id) ? 0.3 : 1; ctx.fill(); ctx.globalAlpha = 1;
    placed.push(Object.assign([X - r - 1, Y - r - 1, X + r + 1, Y + r + 1], { dot: true }));
  }
  drawEnds(LI);
  if (sel && sel.kind === 'problem') {           // a selected problem: its state and its line, bright on a dark halo
    const k = PBY.get(sel.id), s = share(k), L = lenOf(k), bit = (r0, r1) => { const p = new Path2D(); p.moveTo(...pol(A[k], r0)); p.lineTo(...pol(A[k], r1)); return p; };
    worldT(); ctx.lineCap = 'butt'; ctx.strokeStyle = 'rgba(0,1,3,0.92)'; ctx.lineWidth = Math.max(15 / cam.s, ROW); ctx.stroke(bit(R1, RL + L));
    if (P.k[k]) ticks(k, 1.2 / cam.s, 0.95, Math.max(5 / cam.s, ROW * 0.36));
    place(k, Math.max(ROW * 0.62, 7 / cam.s));
    ctx.lineWidth = 2.6 / cam.s; if (L && s > 0) { ctx.strokeStyle = GREEN; ctx.stroke(bit(RL, RL + L * s)); } if (L && s < 1) { ctx.strokeStyle = GOLD; ctx.stroke(bit(RL + L * s, RL + L)); }
    const [x0, y0] = pol(A[k], R1 + BAND / 2); screenT(); ctx.strokeStyle = SELC; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(sx(x0), sy(y0), Math.max(5.5, BAND * 0.62 * cam.s), 0, 7); ctx.stroke();
  }
  if (COMPACT.matches && $('hud').classList.contains('open')) return;   // the open panel covers the tree
  drawNames(LI);
}
// Round nodes where a branch ends, to aim at (Joel, Dec 28: lines "are sort of not natural click targets"): every topic with room for one, the biggest first.
const ENDS = G.map((g) => ({ g, at: pol(g.a, g.r) })).sort((p, q) => q.g.n - p.g.n);
let ends = [];
function drawEnds(LI) {
  ends = []; const lit = litRanges();
  for (const { g, at } of ENDS) {
    const room = g.n * ROW * cam.s; if (room < 15) break;
    const X = sx(at[0]), Y = sy(at[1]), r = Math.max(4, Math.min(8, room * 0.12)); if (X < -r || X > W + r || Y < -r || Y > H + r || ends.some((q) => Math.hypot(q.X - X, q.Y - Y) < q.r + r + 5)) continue;
    const mine = sel && sel.id === g.sid, dim = (lit || LI) && !(lit && lit.some(([lo, hi]) => g.at < hi && g.at + g.n > lo));
    ctx.globalAlpha = dim ? 0.35 : 1; ctx.beginPath(); ctx.arc(X, Y, r, 0, 7); ctx.fillStyle = mine ? SELC : '#1a2346'; ctx.fill(); ctx.lineWidth = 1.8; ctx.strokeStyle = mine ? SELC : KNOWN; ctx.stroke(); ctx.globalAlpha = 1;
    ends.push({ id: g.sid, X, Y, r }); placed.push(Object.assign([X - r - 1, Y - r - 1, X + r + 1, Y + r + 1], { dot: true }));
  }
}
// Names. The setting is how many: three at a time (the default), the topics, or everything that fits.
let names = '3';
const ideaSpots = (c, r = 9) => { const [x, y] = posC(c); return around(sx(x), sy(y), r, x < -0.5 ? -1 : 1); };
const fieldSpot = (f) => { const a = (f.a0 + f.a1) / 2, [x, y] = crownAt(a, -0.45), sd = Math.cos(a) > 0.4 ? -1 : Math.cos(a) < -0.4 ? 1 : 0; return [[sx(x), sy(y), sd]]; };   // just inside the crown, clear of the branches
const groupSpot = (g) => { const [x, y] = pol(g.a, g.r), X = sx(x), Y = sy(y), sd = x < 0 ? 1 : -1; return [[X + sd * 14, Y, sd], [X - sd * 14, Y, -sd], [X, Y - 17, 0], [X, Y + 17, 0]]; };   // beside the end of its branch, inward first
const BIG = G.filter((g) => g.up >= 0).sort((p, q) => q.n - p.n);
const rootLabel = (o) => label('Logic', [[sx(0), sy(GROUND) + 12, 0], [sx(0) + 22, sy((GROUND + posC(C.get('logic'))[1]) / 2), 1]], { weight: 650, tries: 0, ...o });
const inFree = (xy) => { const X = sx(xy[0]), Y = sy(xy[1]), r = freeRect(); return X > r[0] && X < r[2] && Y > r[1] && Y < r[3]; };
function drawNames(LI) {
  if (sel) {
    if (sel.kind === 'concept') { const c = C.get(sel.id), [x, y] = posC(c); label(c.label, [[sx(x) + 11, sy(y), 1]], { size: 14, weight: 700, color: SELC, force: true }); }
    if (sel.kind === 'field') { const f = FBY.get(sel.id); label(`${f.field} · ${fmt(f.n)}`, fieldSpot(f), { size: 14, weight: 700, color: SELC, force: true }); }
    if (sel.kind === 'group') { const g = GBY.get(sel.id); label(`${g.name} · ${fmt(g.n)}`, groupSpot(g), { size: 14, weight: 700, color: SELC, force: true }); }
    if (sel.kind === 'problem') { const k = PBY.get(sel.id), [x, y] = onHair(k, 0), [x2] = onHair(k, 1), sd = x2 > x ? -1 : 1; label(clip(P.ti[k], small ? 34 : 56), [[sx(x) + sd * 12, sy(y), sd], [sx(x) - sd * 12, sy(y), -sd]], { size: 13, weight: 700, color: SELC, force: true, slack: small ? 1 : 0.5 }); }
    if (sel.kind === 'branch') topicLabel(BBY.get(sel.id), true);
  }
  const byN = [...BR].sort((p, q) => (q.id !== 'none') - (p.id !== 'none') || q.n - p.n), isSel = (id) => sel && (sel.id === id || sel.id === 'b-' + id);
  const idea = (c) => !isSel(c.id) && c.id !== 'logic' && label(c.label, ideaSpots(c), { size: small ? 11 : 12, color: LI && !LI.has(c.id) ? DIM : FG, tries: 1 });
  const field = (f) => !isSel(f.sid) && label(f.field, fieldSpot(f), { size: small ? 10.5 : 11.5, color: MUTED, tries: 1 });
  const byUse = [...D.concepts].sort((p, q) => q.rests - p.rests), byF = [...FIELDS].sort((p, q) => q.n - p.n);
  const close = cam.s / home().s >= 1.6, tag = (g) => !isSel(g.sid) && g.n * ROW * cam.s >= 22 && inFree(pol(g.a, g.r)) && label(g.name, groupSpot(g), { size: small ? 10.5 : 11.5, color: MUTED, tries: 0 });   // zoomed in: topic tags with room for a name
  if (names === '3') {
    if (over && !(sel && sel.id === over.id)) { nameOver(); }
    if (sel) return;                             // the card and its own label say the rest
    let left = 3; const on = inFree;
    if (on([0, GROUND]) && rootLabel()) left--;
    for (const b of byN) if (left && topicLabel(b, false)) left--;
    for (const f of byF) if (left && f.n >= 60 && on(crownAt((f.a0 + f.a1) / 2, -0.35)) && field(f)) left--;
    if (close) for (const g of BIG) if (left && tag(g)) left--;
    for (const c of byUse) if (left && on(posC(c)) && idea(c)) left--;
    return;
  }
  if (!isSel('logic')) rootLabel();
  for (const b of byN) if (!isSel(b.id)) topicLabel(b, false);
  if (names === 'all') {
    for (const c of LI ? [...byUse].sort((p, q) => LI.has(q.id) - LI.has(p.id)) : byUse) idea(c);
    for (const f of byF) if (f.n >= 300 || cam.s / home().s >= 2.5) field(f);
    if (close) { let m = 60; for (const g of BIG) if (m && tag(g)) m--; }
  }
  if (over) nameOver();
}
function nameOver() {                            // under the pointer: its name, whatever the setting
  if (over.kind === 'concept') label(C.get(over.id).label, ideaSpots(C.get(over.id), 11), { size: 13, weight: 650, color: SELC, force: true });
  if (over.kind === 'group') { const g = GBY.get(over.id); label(`${g.name} · ${fmt(g.n)}`, groupSpot(g), { size: 13, weight: 650, color: SELC, force: true }); }
  if (over.kind === 'field') { const f = FBY.get(over.id); label(`${f.field} · ${fmt(f.n)}`, fieldSpot(f), { size: 13, weight: 650, color: SELC, force: true }); }
}

// ---------------------------------------------------------------- popovers --
const GLOSS = {
  colours: '<b>Colors</b>: light blue is known math, the ideas this tree is built from, and problems solved before. Gold is open. Light green is solved, not vetted. Dark green is solved and vetted. Red is flagged.',
  solved: '<b>Solved</b>, in a share or a count: solved before, or solved and vetted. A proof or a disproof both count. Solved before means Left to Solve lists the problem as a known result, an exercise, or settled elsewhere. Problems whose proof isn’t vetted yet are counted on their own.',
  review: '<b>Vetted</b>: Lean checks that a proof is right. It can’t check that the Lean statement asks the original question, so Left to Solve reviews that. Vetted: a maintainer confirmed that the statement is right and the result is new. Flagged: a review found that the statement says something else, so the problem is still open.',
  field: '<b>Field, topic, problem</b>: eight fields, our grouping. In each, the first topics are Left to Solve’s own areas of math (a problem with several hangs from its first). After those come the tags each source gives its problems, in the order it lists them.',
  steps: '<b>Pieces</b>: a proof can reduce a problem to smaller statements, called steps or lemmas. Each reduction and each step is one piece, solved or open. It shows as a tick on its problem’s line when you zoom in.',
  tag: '<b>Topics</b>: a tag used only once on its branch gets no branch of its own. Problems without a topic tag hang from the collection they came from. The thicker a branch, the more problems on it.',
  rests: '<b>Ideas resting on it</b>: how many of the ideas on this tree depend on this one, directly or through others. The more there are, the thicker its branch.',
  layers: '<b>Layers under it</b>: the longest chain of Mathlib files under this idea’s file, each importing the next, down to Lean itself.',
  mathlib: '<b>Mathlib</b>: Lean’s shared library of mathematics. Every proof on Left to Solve may use it, and nothing else.',
};
const gloss = (keys) => `<details class="vz-gloss"><summary>What do these words mean?</summary>${keys.map((k) => `<p>${GLOSS[k]}</p>`).join('')}</details>`;
const facts = (rows) => `<dl class="facts">${rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
const BAR = [4, 3, 2, 1, 0];                      // solved before, vetted, not vetted, flagged, open
const bar = (x, max) => {
  const w = (v) => (100 * v / max).toFixed(2) + '%';
  const c = counts(x); return `<span class="bar" aria-hidden="true">${BAR.map((q) => (c[q] ? `<span style="width:${w(c[q])};background:${STATE[q].color}"></span>` : '')).join('')}</span>`;
};
const ideaBtn = (id) => `<button type="button" class="linkish" data-sel="${esc(id)}">${esc(C.get(id).label)}</button>`;
const fieldBtn = (f) => `<button type="button" class="linkish" data-sel="${esc(f.sid)}">${esc(f.field)}</button>`;
const ML = `https://github.com/leanprover-community/mathlib4/blob/${D.meta.mathlib}/`;
const acts = (extra = '') => `<p>${extra}<button type="button" class="vz-act" id="flyhere">Fly here</button> <button type="button" class="vz-act" id="sharethis">Share</button></p>`;
const stateList = (x) => { const c = counts(x); return `${bar(x, x.n)}<ul class="fl st">${BAR.filter((q) => c[q]).map((q) => `<li>${dotOf(q)}${STATE[q].name}<span>${fmt(c[q])} · ${pct(c[q], x.n)}%</span></li>`).join('')}</ul>`; };
const dotOf = (q, say = '') => `<i class="dot s${q}" style="--c:${STATE[q].color}"${say ? ` role="img" aria-label="${say}"` : ' aria-hidden="true"'}></i>`;
// The path, at the top of every card: field › topic › … › problem. Each part opens that level.
const crumbs = (b, gs, last) => `<nav class="sub path" aria-label="Where this is">${[b && !(gs.length === 0 && !last) ? `<button type="button" class="linkish" data-sel="${b.sid}">${esc(b.id === 'none' ? 'No field yet' : SHORT_B[b.id])}</button>` : '', ...gs.map((g) => (g.up < 0 ? fieldBtn(g.f) : groupBtn(g))), last || ''].filter(Boolean).join(' › ')}</nav>`;
const pathTo = (g) => lineage(g).filter((q) => !(q.up < 0 && q.ch.length && q.n >= 0.9 * BBY.get('b-' + q.f.branch).n));   // an area that is nearly the whole field (Number Theory) isn't a level of its own, as in the phone view
// Who says an idea belongs at its school level: the source build.py carries for it (../../foundations-tree/concepts.py).
const levelBy = (c) => (/^Common Core/.test(c.source) ? 'set by the ' + esc(c.source.replace(/,? domain.*$/, '')) : /^College Board/.test(c.source) ? 'set by the College Board’s AP Calculus course' : /undergrad\.yaml/.test(c.source) ? 'set by Mathlib’s list of undergraduate math' : 'chosen by us');
function conceptHTML(c) {
  const ks = kids.get(c.id), fs = FIELDS.filter((f) => f.grows_from === c.id);
  const above = FIELDS.filter((f) => f.grows_from && ancestors(f.grows_from).has(c.id)), probs = above.reduce((s, f) => s + f.n, 0);
  const where = c.file === 'Lean core' ? `In Lean it is <code>${esc(c.anchor)}</code>, part of Lean’s own core library, under Mathlib.`
    : `In Mathlib it is <code>${esc(c.anchor)}</code>, in <a href="${ML}${esc(c.file.replace(/\./g, '/'))}.lean" target="_blank" rel="noopener">${esc(c.file)}</a>.`;
  return `<p class="kind">Known math · ${esc(LNAME[c.level])}</p><h2>${esc(c.label)}</h2>
    <p class="sub">${esc(BNAME[c.branch])} · level ${levelBy(c)}</p>
    ${c.note ? `<p>${esc(c.note)}</p>` : ''}
    ${facts([['Ideas resting on it', fmt(c.rests)], ['Problems above it', fmt(probs)], ['Layers under it', fmt(c.depth)]])}
    ${c.parents.length ? `<p class="chips">Builds on: ${c.parents.map(ideaBtn).join(', ')}</p>` : ''}
    ${ks.length || fs.length ? `<p class="chips">Leads to: ${[...ks.map(ideaBtn), ...fs.map((f) => fieldBtn(f) + ' (topic)')].join(', ')}</p>` : ''}
    <p>${where}</p>
    ${acts()}${gloss(['colours', 'rests', 'layers', 'mathlib'])}`;
}
function stat(lo, hi) {      // the same counts as a topic's, for any run of problems
  const x = { n: hi - lo, st: { k: 0, v: 0, n: 0, f: 0, o: 0, u: 0 }, work: 0, work_closed: 0 };
  for (let k = lo; k < hi; k++) { x.st[P.t[k]]++; x.work += P.k[k]; x.work_closed += P.c[k]; }
  return x;
}
const groupBtn = (g) => `<button type="button" class="linkish" data-sel="${esc(g.sid)}">${esc(g.name)}</button>`;
const row = (g) => { const x = stat(g.at, g.at + g.n); return `<li>${groupBtn(g)}<span>${fmt(x.n)} · ${pct(solved(x), x.n)}%</span></li>`; };
function subHTML(g) {        // a branch's own branches, the biggest first
  const xs = [...g.ch].sort((p, q) => q.n - p.n); if (!xs.length) return '';
  return `<p class="chips"><b>${fmt(xs.length)} ${xs.length === 1 ? 'part' : 'parts'}</b> on it, with problems and share solved:</p><ul class="fl">${xs.slice(0, 6).map(row).join('')}</ul>${xs.length > 6 ? `<details class="vz-gloss" data-rest="${g.i}"><summary>Show the other ${fmt(xs.length - 6)}</summary></details>` : ''}`;
}
$('popbody').addEventListener('toggle', (e) => { const d = e.target; if (d.dataset && d.dataset.rest && d.open && !d.querySelector('ul')) d.insertAdjacentHTML('beforeend', `<ul class="fl">${[...G[d.dataset.rest].ch].sort((p, q) => q.n - p.n).slice(6).map(row).join('')}</ul>`); }, true);
function listHTML(lo, hi) {  // the problems themselves: all of a small branch, or the ones with the most work
  const few = hi - lo <= 12, ks = Array.from({ length: hi - lo }, (_, i) => lo + i).sort((p, q) => P.k[q] - P.k[p] || p - q).slice(0, few ? 12 : 6);
  return `<p class="chips"><b>${few ? 'Its problems' : 'The most pieces'}</b></p><ul class="fl">${ks.map((k) => `<li>${dotOf(stateOf(k), STATE[stateOf(k)].name)}<button type="button" class="linkish" data-sel="p-${esc(P.id[k])}">${esc(clip(P.ti[k], 44))}</button><span>${fmt(P.k[k])}</span></li>`).join('')}</ul>`;
}
const KIND = { t: 'Topic', s: 'Collection', k: 'OEIS keyword', y: 'Year' };
const OEIS_SAYS = { core: 'one of its core sequences', easy: 'it is easy to produce terms', hard: 'more terms are hard to find', more: 'more terms are wanted', nice: 'an exceptionally nice sequence' };
function groupHTML(g) {
  const x = stat(g.at, g.at + g.n), from = new Map(); for (let k = g.at; k < g.at + g.n; k++) from.set(P.o[k], (from.get(P.o[k]) || 0) + 1);
  const src = [...from].sort((p, q) => q[1] - p[1]).map(([o, n]) => `${esc(D.sources[o])}${from.size > 1 ? ` (${fmt(n)})` : ''}`), shown = src.slice(0, 4).join(', ') + (src.length > 4 ? ` and ${src.length - 4} more` : '');
  const up = lineage(g).slice(1, -1);
  const why = g.kind === 't' ? `The ${up.length ? 'next' : 'first'} topic tag these problems carry${up.length ? '' : ` in ${esc(g.f.field)}`}, as given by ${shown}.`
    : g.kind === 'k' ? `OEIS’s own label for a sequence: ${OEIS_SAYS[g.name]}.` : g.kind === 'y' ? `Papers first posted on arXiv in ${esc(g.name)}.`
    : g.name === 'OEIS' ? 'Conjectures from the On-Line Encyclopedia of Integer Sequences. It gives keywords, not topics, so its branches are those.' : g.name === 'arXiv papers' ? 'Open questions stated in arXiv abstracts. Left to Solve lists the year of each, so its branches are years.' : 'These problems carry no topic tag, so they hang from the collection they came from.';
  return `${crumbs(BBY.get('b-' + g.f.branch), pathTo(G[g.up]), esc(g.name))}<p class="kind">${KIND[g.kind]}</p><h2>${esc(g.name)}</h2>
    <p>${why}</p>${facts([['Problems', fmt(x.n)], ['Solved', pct(solved(x), x.n) + '%'], ['Pieces', fmt(x.work)]])}${stateList(x)}
    ${subHTML(g)}${listHTML(g.at, g.at + g.n)}
    ${acts()}${gloss(['colours', 'solved', 'review', 'field', 'tag', 'steps'])}`;
}
function branchHTML(b) {
  const fs = FIELDS.filter((f) => f.branch === b.id).sort((p, q) => q.n - p.n);
  return `<p class="kind">${b.id === 'none' ? 'Problems with no field' : 'Field'}</p><h2>${esc(b.id === 'none' ? 'No field yet' : BNAME[b.id])}</h2>
    ${facts([['Problems', fmt(b.n)], ['Solved', pct(solved(b), b.n) + '%'], ['Pieces', fmt(b.work)]])}${stateList(b)}
    <p>It holds ${pct(b.n, T.n)}% of all ${fmt(T.n)} problems, ${pct(open(b), open(T))}% of the open ones and ${pct(b.work, T.work)}% of the pieces (${pct(b.work_closed, b.work)}% of them solved).</p>
    <p class="chips"><b>${fs.length} ${fs.length === 1 ? 'topic' : 'topics'}</b> on it, with problems and share solved:</p>
    <ul class="fl">${fs.map((f) => `<li>${fieldBtn(f)}<span>${fmt(f.n)} · ${pct(solved(f), f.n)}%</span></li>`).join('')}</ul>
    ${acts()}${gloss(['colours', 'solved', 'review', 'field', 'steps'])}`;
}
function fieldHTML(f) {
  const g = f.grows_from && C.get(f.grows_from);
  return `${crumbs(BBY.get('b-' + f.branch), [], esc(f.field))}<p class="kind">Topic</p><h2>${esc(f.field)}</h2>
    ${g ? `<p class="sub">Grows from ${ideaBtn(g.id)}, which stands on ${fmt(g.depth)} layers of Mathlib.</p>` : '<p class="sub">Left to Solve has not given these problems a field yet.</p>'}
    ${facts([['Problems', fmt(f.n)], ['Solved', pct(solved(f), f.n) + '%'], ['Pieces', fmt(f.work)]])}${stateList(f)}
    ${subHTML(f.top)}
    ${acts()}${gloss(['colours', 'solved', 'review', 'field', 'tag', 'steps'])}`;
}
// What a problem's state rests on: Left to Solve's label for it, and its review of the Lean statement (codes 0-6, as build.py writes them).
const VOTE = (r) => (r > 4 ? ', by a community vote' : '');
function why(k) {
  const t = P.t[k], r = P.r[k];
  if (t === 'u') return 'Nobody has written it in Lean yet, so there is nothing to prove there.';
  if (t === 'o') return 'It has a Lean statement, and no proof of it has been accepted yet.';
  if (t === 'f') return `Lean accepted a proof, but a review${VOTE(r)} found that the Lean statement does not say what the problem says. So the problem itself is still open.`;
  if (t === 'v') return 'Lean accepted a proof. A review confirmed that the Lean statement says what the problem says, and that the result is new.';
  if (t === 'n') return r === 4 ? 'Lean accepted a proof. A community vote found that the Lean statement is right and the result is new. The site’s maintainers haven’t signed it off yet.' : 'Lean accepted a proof. Nobody has recorded a check that the Lean statement asks the original question.';
  if (P.s[k] === 3) return 'Left to Solve lists it as settled elsewhere. It has no accepted Lean proof here.';
  if (P.s[k] === 1) return 'Left to Solve lists it as a known result. It has no accepted Lean proof here yet.';
  if (r === 3 || r === 6) return `Left to Solve lists it as a known result. Lean accepted a proof here, but a review${VOTE(r)} found that the Lean statement does not say what the problem says.`;
  if (r === 2 || r === 5) return `A review${VOTE(r)} found that it was already solved in the literature. The Lean proof is of that known result.`;
  return 'Left to Solve lists it as a known result or an exercise. Only the Lean proof is new.';
}
function problemHTML(id) {
  const k = PBY.get(id), q = stateOf(k), g = G[GOF[k]], few = P.k[k] ? `${fmt(P.k[k])} ${P.k[k] === 1 ? 'piece' : 'pieces'} recorded: proofs that reduce it to smaller statements, and those statements (lemmas). ${fmt(P.c[k])} solved.` : 'Nobody has recorded a reduction or a step for it.';
  return `${crumbs(BBY.get('b-' + g.f.branch), pathTo(g), 'this problem')}<p class="kind">Problem</p><h2>${esc(P.ti[k])}</h2>
    <p class="verdict" style="border-color:${STATE[q].color}">${dotOf(q)} <b>${STATE[q].name}${P.t[k] === 'u' ? ', with no Lean statement' : ''}.</b> ${why(k)}</p>
    <p>${few}</p>
    ${g.name === D.sources[P.o[k]] ? '' : `<p class="chips">From: ${esc(D.sources[P.o[k]])}</p>`}
    ${acts(`<a class="vz-act" href="https://lefttosolve.com/p/${encodeURIComponent(id)}" target="_blank" rel="noopener">Open on Left to Solve ↗</a> `)}${gloss(['colours', 'solved', 'review', 'steps'])}`;
}
function showPop(html) {
  $('popbody').innerHTML = html; $('pop').hidden = false;
  const l = $('sharethis'); if (l) shareFrom(l, shareMenu);
  const f = $('flyhere'); if (f) f.addEventListener('click', () => { if (sel) flyToSel(); });
  draw();
}
function hidePop() { $('pop').hidden = true; sel = null; leaveWalk(); draw(); sync(); }
function sectorBox(a, r0 = RB - 0.3) {            // a topic's, field's or branch's part of the crown
  const pts = [], pad = 0.3, r1 = reach((a.a0 + a.a1) / 2, (a.a0 - a.a1) / 2) + 0.1;
  for (let q = 0; q <= 8; q++) for (const r of [r0, r1]) pts.push(pol(a.a0 + (a.a1 - a.a0) * q / 8, r));
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return [Math.min(...xs) - pad, Math.min(...ys) - pad, Math.max(...xs) + pad, Math.max(...ys) + pad];
}
const MOST_OPEN = BR.filter((b) => b.id !== 'none').sort((p, q) => open(q) - open(p))[0];
const OPEN = () => sectorBox(MOST_OPEN);
function selBox() {
  if (sel.kind === 'concept') { const [x, y] = posC(C.get(sel.id)), r = 1.6; return [x - r * 1.6, y - r, x + r * 1.6, y + r]; }
  if (sel.kind === 'problem') { const k = PBY.get(sel.id), p = [pol(A[k], R1 - 0.5), onHair(k, 1)], pad = 0.25; return [Math.min(p[0][0], p[1][0]) - pad, Math.min(p[0][1], p[1][1]) - pad, Math.max(p[0][0], p[1][0]) + pad, Math.max(p[0][1], p[1][1]) + pad]; }
  if (sel.kind === 'group') { const g = GBY.get(sel.id); return sectorBox(g, (g.up < 0 ? RB : G[g.up].r) - 0.1); }
  return sectorBox(sel.kind === 'field' ? FBY.get(sel.id) : BBY.get(sel.id));
}
function selView() { const v = fitBox(selBox()), h = home(); return { ...v, s: Math.max(h.s * (COMPACT.matches ? 0.7 : 1), Math.min(v.s, h.s * 40)) }; }
function flyToSel() { flyTo(selView()); }
function select(kind, id, flyToo = false) {
  leaveWalk();
  sel = { kind, id };
  showPop(kind === 'concept' ? conceptHTML(C.get(id)) : kind === 'branch' ? branchHTML(BBY.get(id)) : kind === 'field' ? fieldHTML(FBY.get(id)) : kind === 'group' ? groupHTML(GBY.get(id)) : problemHTML(id));
  $('pop').scrollTop = 0;
  if (flyToo) flyToSel();
  sync();
}
const kindOf = (s) => (C.has(s) ? 'concept' : s.startsWith('b-') ? 'branch' : s.startsWith('f-') ? 'field' : GBY.has(s) ? 'group' : 'problem');
const selOK = (s) => C.has(s) || BBY.has(s) || FBY.has(s) || GBY.has(s) || (s.startsWith('p-') && PBY.has(s.slice(2)));
const selKey = () => (sel ? (sel.kind === 'problem' ? 'p-' + sel.id : sel.id) : null);
function selectKey(s, flyToo) { const kd = kindOf(s); select(kd, kd === 'problem' ? s.slice(2) : s, flyToo); }
$('popbody').addEventListener('click', (e) => { const b = e.target.closest('[data-sel]'); if (b) selectKey(b.dataset.sel, true); });
$('popx').addEventListener('click', hidePop);
// Esc closes one thing at a time: an open Views or Share panel first, then the card
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('pop').hidden && !document.querySelector('.vz-sheet:not([hidden])')) hidePop(); });

// ------------------------------------------------------------- guided walk --
// "How to read this tree": five steps, each at a real thing on the tree. Every number is read from the data.
let walkAt = -1;
const EX_OPEN = 'Erdos1052.erdos_1052', EX_FLAG = 'RudinsConjecture.rudins_conjecture_unique';
const NUM = BBY.get('b-num');
const isOpen = (id) => PBY.has(id) && 'ou'.includes(P.t[PBY.get(id)]), isFlagged = (id) => PBY.has(id) && P.t[PBY.get(id)] === 'f';
const WALK = [
  { title: 'Light blue: the math we know', cam: () => fitBox(ROOTS()),
    html: () => `<p>Start at the trunk. The ${D.concepts.length} small lights are ideas taught from grade school to college. Each one grows from an idea it depends on, and the thicker a branch, the more ideas rest on it.</p>
      <p>Each is pinned to its definition or theorem in Mathlib, the library of math that Lean, a proof-checking language, has already checked.</p>` },
  { title: 'The crown: fields, topics, problems', sel: 'b-num', cam: () => selView(),
    html: () => `<p>From known math the branches reach out to topics, then to smaller topics, then to problems. The thicker a branch, the more problems on it. Tap a round node, or any branch, to see what it holds.</p>
      <p>On the ring each problem has its own place, in the color of its state. A line goes out where AI agents have split a problem into smaller pieces. The more pieces, the longer the line. It is green for the pieces that are solved, then gold.</p>
      <p>These are the ${fmt(NUM.n)} problems in <b>${esc(BNAME.num)}</b>, more than in any other field.</p>` },
  { title: 'Gold: still open', sel: isOpen(EX_OPEN) ? 'p-' + EX_OPEN : null, cam: () => (sel ? selView() : fitBox(OPEN())),
    html: () => (isOpen(EX_OPEN) ? `<p>One gold problem, Erdős problem 1052: are there only finitely many unitary perfect numbers? Those are numbers like 60, equal to the sum of their smaller divisors that share no factor with what is left over.</p>
      <p>The ticks along its line stand for the smaller pieces AI agents have split it into. ${fmt(P.c[PBY.get(EX_OPEN)])} of the ${fmt(P.k[PBY.get(EX_OPEN)])} are solved, so that much of the line is green. The question itself is still open.</p>`
      : `<p>Gold problems are open. A longer gold line has been split into more, smaller pieces by AI agents.</p>`) },
  { title: 'Green and red: is it really solved?', sel: isFlagged(EX_FLAG) ? 'p-' + EX_FLAG : null, cam: () => (sel ? selView() : home()),
    html: () => `<p>Lean checks that a proof is right. It can’t check that the Lean statement asks the original question. People have to vet that.</p>
      <ul class="fl st"><li>${dotOf(2)}Solved, not vetted: no maintainer has signed off the statement yet<span>${fmt(T.st.n)}</span></li><li>${dotOf(3)}Solved and vetted: right statement, new result<span>${fmt(T.st.v)}</span></li><li>${dotOf(1)}Flagged: a proof of the wrong statement<span>${fmt(T.st.f)}</span></li></ul>
      ${isFlagged(EX_FLAG) ? '<p>This one is flagged. Its Lean version of Rudin’s conjecture claims more than the conjecture does, and the proof shows that version is false. That says nothing about the conjecture itself.</p>' : ''}` },
  { title: 'The whole tree', cam: () => fitBox(WORLD()),
    html: () => `<p>${fmt(T.n)} problems, grown from ${D.concepts.length} ideas. ${pct(solved(T), T.n)}% are solved, before or here. For ${pct(T.st.n, T.n)}% a proof is accepted but not vetted, ${pct(T.st.f, T.n)}% are flagged, and ${pct(open(T), T.n)}% are open.</p>
      <p>The gold gathers in one place: ${pct(open(MOST_OPEN), open(T))}% of the open problems are in ${esc(BNAME[MOST_OPEN.id])}. Now tap anything to see what it is.</p>` },
];
function leaveWalk() { if (walkAt >= 0) { walkAt = -1; viewName = 'whole'; baseBox = WORLD; } }
function walk(k, ms = 1100) {
  const st = WALK[k];
  sel = null;
  if (st.sel) { const kd = kindOf(st.sel), id = kd === 'problem' ? st.sel.slice(2) : st.sel; sel = { kind: kd, id }; }
  walkAt = k; viewName = 'walk-' + (k + 1);
  if ($('hud').classList.contains('open')) $('more').click();
  showPop(`<p class="kind">How to read this tree · ${k + 1} of ${WALK.length}</p><h2>${st.title}</h2>${st.html()}
    <p class="acts steps">${k ? `<button type="button" class="vz-act" data-walk="${k - 1}">‹ Back</button>` : ''}${k < WALK.length - 1 ? `<button type="button" class="vz-act" data-walk="${k + 1}">Next ›</button>` : '<button type="button" class="vz-act" data-walk="end">Explore the tree</button>'}</p>`);
  $('pop').scrollTop = 0;
  const cam1 = st.cam(); if (ms !== null) flyTo(cam1, ms);
  sync();
}
$('popbody').addEventListener('click', (e) => { const b = e.target.closest('[data-walk]'); if (!b) return; if (b.dataset.walk === 'end') { hidePop(); flyTo(home()); } else { walk(+b.dataset.walk); const nx = $('popbody').querySelectorAll('[data-walk]'); nx[nx.length - 1].focus({ preventScroll: true }); } });
document.addEventListener('keydown', (e) => {
  if (walkAt < 0 || e.target.closest && e.target.closest('.vz-sheet')) return;
  if (e.key === 'ArrowRight' && walkAt < WALK.length - 1) walk(walkAt + 1);
  if (e.key === 'ArrowLeft' && walkAt > 0) walk(walkAt - 1);
});

// --------------------------------------------------------------- addresses --
const spec = { views: ['whole', 'open', 'roots', ...WALK.map((_, k) => 'walk-' + (k + 1))], aliases: { walk: 'walk-1' }, at: [[-16, 16], [-12, 16], [0.2, 4000]], sel: selOK, keys: { labels: ['8', 'all'], v: ['2', '3'] } };
let viewName = 'whole', baseBox = WORLD;
function getState() {
  const s = { view: viewName };
  if (sel && walkAt < 0) s.sel = selKey();
  if (names !== '3') s.keys = { labels: names };
  if (!fly) {
    const h = home(), v = walkAt >= 0 ? WALK[walkAt].cam() : fitBox(baseBox());
    if (Math.abs(cam.x - v.x) * cam.s > 4 || Math.abs(cam.y - v.y) * cam.s > 4 || Math.abs(cam.s / v.s - 1) > 0.02) { s.at = [cam.x, cam.y, cam.s / h.s]; s.keys = { ...s.keys, v: '3' }; }   // v=3: a place on this drawing, not on the ones before Dec 28
  }
  return s;
}
const sync = keepAddress(getState);
function go(s, first = false) {
  if (s.at && !(s.keys && s.keys.v === '3')) s = { ...s, at: undefined };   // an older link's camera pointed at the old layout
  if (s.keys && s.keys.labels) setNames(s.keys.labels); else if (first) setNames(kept());   // a link's setting wins; otherwise the reader's own stays
  const wk = /^walk-(\d)$/.exec(s.view);
  if (wk && !s.sel) {
    walk(+wk[1] - 1, s.at ? null : first ? 0 : 1100);
    if (s.at) flyTo({ x: s.at[0], y: s.at[1], s: s.at[2] * home().s }, first ? 0 : 900);
    return;
  }
  if (wk) s = { ...s, view: 'whole' };
  leaveWalk();
  viewName = s.view; baseBox = s.view === 'open' ? OPEN : s.view === 'roots' ? ROOTS : WORLD;
  if (s.sel) selectKey(s.sel, false); else { $('pop').hidden = true; sel = null; }     // first, so the view fits beside its card
  const phoneSel = s.sel && COMPACT.matches;    // on a phone the card covers most of the screen: show the selection, not the whole tree
  const target = s.at ? { x: s.at[0], y: s.at[1], s: s.at[2] * home().s } : phoneSel ? selView() : fitBox(baseBox());
  flyTo(target, first ? 0 : 900);
}
const TITLES = { whole: 'The whole tree', open: 'Where the open problems are', roots: 'The base: known math', ...Object.fromEntries(WALK.map((w, k) => ['walk-' + (k + 1), `How to read this tree, step ${k + 1}: ${w.title}`])) };
const nameOf = (id) => {
  const kd = kindOf(id); return kd === 'concept' ? C.get(id).label : kd === 'branch' ? BNAME[id.slice(2)] || 'No field yet' : kd === 'field' ? FBY.get(id).field : kd === 'group' ? GBY.get(id).name : P.ti[PBY.get(id.slice(2))];
};
const describe = (s) => (s.sel ? `${TITLES[s.view]} · ${nameOf(s.sel)} selected` : TITLES[s.view]);

// ------------------------------------------------------------------ input ---
const ptrs = new Map();
let drag = null, moved = false, lastTap = 0, touch = false;
const zoomLimits = (s) => Math.max(home().s * 0.5, Math.min(16 / ROW, s));   // in to 16 pixels a problem
cv.addEventListener('pointerdown', (e) => {
  touch = e.pointerType === 'touch';
  cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  moved = false; fly = null; drag = { cam: { ...cam }, pts: new Map(ptrs) };
});
cv.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse' && !ptrs.size) { touch = false; hover(e.clientX, e.clientY); return; }
  if (!ptrs.has(e.pointerId) || !drag) return;
  ptrs.set(e.pointerId, [e.clientX, e.clientY]);
  const ids = [...ptrs.keys()];
  if (ids.length === 1) {
    const [x0, y0] = drag.pts.get(ids[0]) || [e.clientX, e.clientY], dx = e.clientX - x0, dy = e.clientY - y0;
    if (Math.hypot(dx, dy) > 4) moved = true;
    cam.x = drag.cam.x - dx / cam.s; cam.y = drag.cam.y + dy / cam.s;
  } else if (ids.length >= 2 && drag.pts.size >= 2) {
    const [a, b] = ids, p0 = drag.pts.get(a), q0 = drag.pts.get(b), p1 = ptrs.get(a), q1 = ptrs.get(b);
    if (!p0 || !q0) return;
    const d0 = Math.hypot(p0[0] - q0[0], p0[1] - q0[1]), d1 = Math.hypot(p1[0] - q1[0], p1[1] - q1[1]);
    const m0 = [(p0[0] + q0[0]) / 2, (p0[1] + q0[1]) / 2], m1 = [(p1[0] + q1[0]) / 2, (p1[1] + q1[1]) / 2];
    const s = zoomLimits(drag.cam.s * d1 / Math.max(1, d0));
    const wx0 = drag.cam.x + (m0[0] - W / 2) / drag.cam.s, wy0 = drag.cam.y - (m0[1] - H / 2) / drag.cam.s;
    cam.s = s; cam.x = wx0 - (m1[0] - W / 2) / s; cam.y = wy0 + (m1[1] - H / 2) / s; moved = true;
  }
  draw();
});
const end = (e) => {
  if (!ptrs.has(e.pointerId)) return;
  ptrs.delete(e.pointerId);
  if (ptrs.size) { drag = { cam: { ...cam }, pts: new Map(ptrs) }; return; }
  drag = null;
  if (!moved) tap(e.clientX, e.clientY);
  sync();
};
cv.addEventListener('pointerup', end);
cv.addEventListener('pointercancel', end);
cv.addEventListener('wheel', (e) => {
  e.preventDefault(); fly = null;
  const s = zoomLimits(cam.s * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));
  const x = wx(e.clientX), y = cam.y - (e.clientY - H / 2) / cam.s;
  cam.s = s; cam.x = x - (e.clientX - W / 2) / s; cam.y = y + (e.clientY - H / 2) / s;
  busyUntil = performance.now() + 150;
  draw(); sync();
}, { passive: false });
function hover(X, Y) {
  const h = fly ? null : hit(X, Y), kd = h && kindOf(h), next = kd === 'concept' || kd === 'field' || kd === 'group' ? { kind: kd, id: h } : null;
  cv.style.cursor = h ? 'pointer' : '';
  if ((next && next.id) !== (over && over.id)) { over = next; draw(); }
}
cv.addEventListener('pointerleave', () => { if (over) { over = null; draw(); } });
const CLOSE = () => ROW * cam.s >= (touch ? 5 : 3);   // zoomed in far enough to pick out one problem
const WAYS = [];                                 // every branch as points along its middle, for finding the one under a finger
for (const q of LIMBS) { const c = C.get(q.id); if (c.main) WAYS.push({ id: c.id, w: q.w, pts: q.mid }); }
for (const f of FIELDS) WAYS.push({ id: f.sid, w: wideOf(f.n), pts: f.line });
for (const g of G) if (g.b) WAYS.push({ id: g.sid, g, w: wideOf(g.n), pts: Array.from({ length: 11 }, (_, q) => alongB(g.b, q / 10)) });
for (const w of WAYS) { const xs = w.pts.map((p) => p[0]), ys = w.pts.map((p) => p[1]); w.box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; }
function wayAt(x, y, far) {                      // the branch nearest a point, within far
  let best = null, bd = far;
  for (const w of WAYS) {
    const pad = bd + w.w / 2; if (x < w.box[0] - pad || x > w.box[2] + pad || y < w.box[1] - pad || y > w.box[3] + pad) continue;
    let near = 1e9, at = 0;
    for (let q = 1; q < w.pts.length; q++) {
      const [ax, ay] = w.pts[q - 1], ux = w.pts[q][0] - ax, uy = w.pts[q][1] - ay, u = Math.max(0, Math.min(1, ((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1))), d = Math.hypot(ax + u * ux - x, ay + u * uy - y);
      if (d < near) { near = d; at = (q - 1 + u) / (w.pts.length - 1); }
    }
    if (w.g && near - w.w / 2 < bd + 0.05) for (let h = 0.05; h > 1e-6; h /= 2) for (const u of [at - h, at + h]) if (u >= 0 && u <= 1) { const [ax, ay] = alongB(w.g.b, u), d = Math.hypot(ax - x, ay - y); if (d < near) { near = d; at = u; } }   // the curve itself, not its chords
    const score = Math.max(0, near - w.w / 2) + 0.001 * near;   // where branches overlap, the one whose middle is nearest
    if (score < bd) { bd = score; best = w; }
  }
  return best;
}
const roomy = (g) => { while (g.up >= 0 && g.n * ROW * cam.s < (touch ? 6 : 2)) g = G[g.up]; return g.sid; };   // a branch too thin to aim at gives the one it grows from: zoom in for the rest
function hit(X, Y) {
  for (const [sid, b] of nameBoxes) if (X >= b[0] && X <= b[2] && Y >= b[1] && Y <= b[3]) return sid;
  let best = null, bd = 16;
  for (const q of ends) { const d = Math.hypot(q.X - X, q.Y - Y); if (d < Math.min(bd, q.r + (touch ? 12 : 5))) { bd = d; best = q.id; } }
  for (const c of D.concepts) { const [x, y] = posC(c), d = Math.hypot(sx(x) - X, sy(y) - Y); if (d < bd) { bd = d; best = c.id; } }
  if (best) return best;
  const x = wx(X), y = wy(Y), r = Math.hypot(x, y), px = 1 / cam.s; let th = Math.atan2(y, x); if (th < -Math.PI / 2) th += 2 * Math.PI;
  if (r < R1) {                                    // among the branches
    const w = wayAt(x, y, (touch ? 14 : 8) * px); if (w) return w.g ? roomy(w.g) : w.id;
    if (r < RB) return null;
    ctx.save(); worldT(); const g = G.find((q) => q.fan && r >= q.r && ctx.isPointInPath(q.fan, X * DPR, Y * DPR)); ctx.restore();
    return g ? roomy(g) : null;
  }
  if (r > reach(th, 0.02) + 0.5) return null;
  let f = FIELDS.find((q) => th <= q.a0 && th >= q.a1);
  if (!f) { let dm = 10 * px / r; for (const q of FIELDS) { const d = Math.min(Math.abs(th - q.a0), Math.abs(th - q.a1)); if (d < dm) { dm = d; f = q; } } }   // small fields get a wider target
  if (!f) return null;
  const k0 = Math.max(f.at, Math.min(f.at + f.n - 1, f.at + Math.floor((f.a0 - th) / PER)));
  if (!CLOSE()) return roomy(G[GOF[k0]]);
  let best2 = k0, bd2 = 1e9; const m = Math.ceil(10 * px / (PER * r));     // the nearest line that reaches this far out
  for (let k = Math.max(f.at, k0 - m); k <= Math.min(f.at + f.n - 1, k0 + m); k++) { const d = Math.hypot((A[k] - th) * r, Math.max(0, r - RL - lenOf(k))); if (d < bd2) { bd2 = d; best2 = k; } }
  return 'p-' + P.id[best2];
}
function tap(X, Y) {
  const h = hit(X, Y), now = performance.now(), dbl = now - lastTap < 320;
  lastTap = now;
  if (h && sel && ['field', 'group'].includes(kindOf(h)) && sel.id === h) { flyTo({ x: wx(X), y: wy(Y), s: zoomLimits(cam.s * 3) }); return; }   // a second tap goes in, where smaller branches and single problems have room
  if (h) selectKey(h, dbl || COMPACT.matches);   // a phone's card covers the tree, so go to what was tapped
  else if (dbl) { hidePop(); flyTo(home()); }
  else if (sel) hidePop();
}

// ------------------------------------------------------------------- setup --
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  const first = !W, was = first ? null : home(), atHome = was && !sel && walkAt < 0 && viewName === 'whole' && Math.abs(was.s / cam.s - 1) < 0.01 && Math.abs(was.x - cam.x) * cam.s < 2 && Math.abs(was.y - cam.y) * cam.s < 2;
  W = innerWidth; H = innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  small = home().s < 20;
  if (first) Object.assign(cam, home());
  else if (!fly && atHome) Object.assign(cam, home());
  draw();
}
function hud() {
  const m = D.meta, day = (s) => new Date(s.slice(0, 10) + 'T12:00:00Z').toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  $('eyebrow').textContent = `Left to Solve ${day(m.lts_date)} · Mathlib ${day(m.mathlib_date)}`;
  const sw = (c, a = 1) => `<i style="background:${rgba(c, a)}"></i>`;
  $('key').innerHTML = [
    [sw(KNOWN), fmt(T.st.k), `solved before, and the ${D.concepts.length} ideas of known math below`], [dotOf(3), fmt(T.st.v), 'solved and vetted: right statement, new result'],
    [dotOf(2), fmt(T.st.n), 'solved, not vetted: no maintainer has signed off the statement'], [dotOf(1), fmt(T.st.f), 'flagged: the proof answers a different statement'],
    [dotOf(0), fmt(open(T)), `open, ${fmt(T.st.u)} of them with no Lean statement`],
  ].map(([i, b, s]) => `<li>${i}<b>${b}</b><span>${s}</span></li>`).join('');
  const maxn = Math.max(...BR.map((b) => b.n));
  $('trunks').innerHTML = BR.map((b) => `<li><button type="button" data-sel="${b.sid}"><span class="nm">${esc(b.id === 'none' ? 'No field yet' : BNAME[b.id])}</span><span class="pc">${fmt(b.n)} · ${pct(solved(b), b.n)}%</span>${bar(b, maxn)}</button></li>`).join('');
  // what the topics show: computed, never typed
  const real = BR.filter((b) => b.id !== 'none');
  const most = MOST_OPEN;
  const byC = [...real].sort((p, q) => solved(q) / q.n - solved(p) / p.n), hiC = byC[0], loC = byC[byC.length - 1];
  const nm = (b) => BNAME[b.id];
  let WORKED = 0, WORKED_OPEN = 0; for (let k = 0; k < NP; k++) if (P.k[k]) { WORKED++; if ('ou'.includes(P.t[k])) WORKED_OPEN++; }
  $('finds').innerHTML = [
    `<b>${nm(most)}</b> has ${pct(most.n, T.n)}% of the problems but ${pct(open(most), open(T))}% of the open ones (${fmt(open(most))} of ${fmt(open(T))}), and ${pct(most.work, T.work)}% of all pieces.`,
    `The share solved runs from ${pct(solved(hiC), hiC.n)}% in <b>${nm(hiC)}</b> to ${pct(solved(loC), loC.n)}% in <b>${nm(loC)}</b> (all fields: ${pct(solved(T), T.n)}%).`,
    `<b>Most new solutions aren’t vetted.</b> For ${fmt(T.st.n)} problems (${pct(T.st.n, T.n)}%) Lean accepted a proof, but no maintainer has signed off that the Lean statement asks the original question. Where reviews of new solutions have a verdict, they confirmed ${fmt(T.st.v)} and flagged ${fmt(T.st.f)}.`,
    `<b>The recorded work sits in few problems.</b> Only ${pct(WORKED, NP)}% have any pieces on record, but ${pct(WORKED_OPEN, open(T))}% of the open ones do.`,
  ].map((s) => `<li>${s}</li>`).join('');
  $('trunks').addEventListener('click', (e) => { const b = e.target.closest('[data-sel]'); if (b) selectKey(b.dataset.sel, true); });
  $('markstext').innerHTML = [   // every mark on the tree; the same list, with the data field behind each, is in ../SOURCES.md
    ['Light-blue branch, with a point of light', `an idea, grown from one it depends on. Thicker, lighter and with a bigger light the more of the ${D.concepts.length} ideas rest on it. Farther out the longer its chain of ideas back to logic.`],
    ['Thin outline on those branches', 'marks the major trunks: stronger the more ideas rest on them.'],
    ['Faint thread', 'something else that idea depends on.'],
    ['Blue branch beyond the ideas', 'a topic, then a smaller topic on it, then the next. Four times the problems, twice the thickness. Those with under a dozen problems are thinner still, so they don’t merge.'],
    ['Round node', 'the end of a topic’s branch, to tap. It shows wherever there is room; zoom in for more.'],
    ['Stem and arc under the ring', 'the problems along the arc hang straight from that branch. Close in, each has its own stem.'],
    ['The ring', 'one place for each problem, all the same width, in the color of its state. Close in, flagged is hollow and vetted has a light rim.'],
    ['Line beyond the ring', `the pieces (reductions and steps) recorded on that problem. Each doubling adds the same length. No line: none recorded, as for ${pct(NP - WORKED, NP)}% of problems.`],
    ['Green, then gold, on a line', 'the pieces that are solved, then the rest.'],
    ['Ticks across a line', 'its pieces, as many as fit, solved ones first. They show close in.'],
    ['Past the edge', `the opening view holds 99 lines in 100. The longest, ${esc(P.ti[TALL])}, has ${fmt(P.k[TALL])} pieces.`],
    ['No meaning', 'the ring’s thickness, the curves, the gaps, which side a field stands on, and the opening sweep. The branch to “No field yet” starts at the ground because it rests on no idea here.'],
  ].map(([t, d]) => `<li><b>${t}</b>: ${d}</li>`).join('');
  const LV = { cc: /^Common Core/, ap: /^College Board/, ug: /undergrad\.yaml/ }; for (const q in LV) LV[q] = D.concepts.filter((c) => LV[q].test(c.source)).length;
  $('abouttext').innerHTML = `<p><b>The base</b> is ${D.concepts.length} ideas from grade school to college, at the school levels set by the Common Core State Standards for Mathematics (${LV.cc}), the College Board’s AP Calculus course (${LV.ap}) and Mathlib’s list of undergraduate math (${LV.ug}); we placed the other ${D.concepts.length - LV.cc - LV.ap - LV.ug}. Each is pinned to its definition or theorem in <a href="https://github.com/leanprover-community/mathlib4/tree/${m.mathlib}" target="_blank" rel="noopener">Mathlib at ${m.mathlib.slice(0, 7)}</a>, the version Left to Solve checks proofs against. Each idea grows from one it depends on; faint threads show what else it depends on. It sits as far out as its longest chain of ideas back to logic.</p>
    <p><b>The crown</b> is Left to Solve’s problems. They hang from Left to Solve’s own area of math for them, then from the topic tags their own source gives them, in the order it lists them. OEIS gives keywords instead of topics, arXiv papers go by year, and a problem with no topic tag hangs from its collection.</p>
    <p><b>Our choices, not Left to Solve’s</b>: where things stand and how branches curve (sub-branches are in alphabetical order, problems in the order of their ids), which idea a topic grows from, how the topics group into eight fields, and which of its dependencies an idea’s branch follows. A problem with several areas hangs from the first one Left to Solve gives it.</p>
    <p><b>Data</b>: Left to Solve at commit ${esc(m.lts_commit)} (${day(m.lts_date)}), ${fmt(T.n)} problems. Each problem’s state follows the site’s own rule and labels, from the same commit. A share or count of solved problems holds those solved before and those solved and vetted; the not-vetted and the flagged ones are never in it. Reviews are its maintainers’ and, for “solved before” and “flagged”, community votes too, counted together as the site does. An independent visualization, not made or endorsed by Left to Solve.</p>`;
}
hud();
resize();
addEventListener('resize', () => { resize(); });
$('more').addEventListener('click', () => { const o = $('hud').classList.toggle('open'); $('more').setAttribute('aria-expanded', String(o)); $('more').setAttribute('aria-label', (o ? 'Less' : 'More') + ' about this tree'); $('more').textContent = o ? 'Less ‹' : 'More ›'; resize(); });
$('newto').addEventListener('click', () => walk(0));
const NAMES = { 3: ['3', 'three names at a time'], 8: ['8', 'the eight topics'], all: ['all', 'every name that fits'] };
const kept = () => { try { const k = localStorage.getItem('lts-tree-labels'); return k in NAMES ? k : '3'; } catch { return '3'; } };
function setNames(to) {
  names = to; $('labels').textContent = `Labels: ${NAMES[to][0]}`;
  $('labels').setAttribute('aria-label', `Labels: ${NAMES[to][0]}, ${NAMES[to][1]}. Press to change.`);
}
$('labels').addEventListener('click', () => { setNames({ 3: '8', 8: 'all', all: '3' }[names]); try { localStorage.setItem('lts-tree-labels', names); } catch { /* private windows */ } draw(); sync(); });
$('reset').addEventListener('click', () => { hidePop(); viewName = 'whole'; baseBox = WORLD; flyTo(home()); });
viewsMenu($('views'), {
  getState,
  groups: [{ label: 'How to read this tree', views: WALK.map((w, k) => ({ name: 'walk-' + (k + 1), title: `${k + 1}. ${w.title}` })) }, { label: 'Views', views: [
    { name: 'whole', title: 'The whole tree', line: 'Known math below, Left to Solve’s problems in the crown' },
    { name: 'open', title: 'Where the open problems are', line: `${BNAME[MOST_OPEN.id]}: ${pct(open(MOST_OPEN), open(T))}% of the open problems` },
    { name: 'roots', title: 'The base', line: 'Known math, branching by what depends on what' } ] }],
});
// The picture on screen, with its title and corner credits drawn in: the tree in the part of the screen the panels leave free.
function picture() {
  draw(); const st = getState(), [l, t, r, b] = freeRect().map((q) => Math.round(q * DPR)), u = DPR, pad = 34 * u, c = document.createElement('canvas'), g = c.getContext('2d'), mono = v('--vz-mono') || 'monospace';
  c.width = Math.max(r - l, 340 * u); c.height = b - t + pad * 2 + 18 * u; g.fillStyle = BG; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(cv, l, t, r - l, b - t, (c.width - (r - l)) / 2, pad + 6 * u, r - l, b - t);
  g.textBaseline = 'alphabetic'; g.fillStyle = MUTED; g.font = `${11 * u}px ${mono}`; g.fillText(document.querySelector('.vz-stamp').textContent.trim(), 14 * u, 20 * u);
  g.fillStyle = FG; g.font = `700 ${14 * u}px ${SANS}`; g.fillText((st.sel ? nameOf(st.sel) + ' · ' : '') + 'The Tree of Math', 14 * u, 39 * u, c.width - 28 * u);
  g.textAlign = 'right'; g.fillStyle = MUTED; g.font = `${11 * u}px ${mono}`; g.fillText('data by Left to Solve · art by @joelisjoel + Claude', c.width - 14 * u, c.height - 14 * u, c.width - 28 * u);
  return new Promise((ok, no) => c.toBlob((q) => (q ? ok(q) : no(new Error('no picture'))), 'image/png'));
}
const shareMenu = sharePanel($('share'), {
  piece: 'treeofmath-viz', title: 'The Tree of Math', text: 'Every Left to Solve problem, grown from the math it rests on.', getState, describe,
  download: { label: 'Download picture', name: (s) => `treeofmath-${(s.sel && slug(nameOf(s.sel)).slice(0, 60)) || s.view}.png`, blob: picture },
});
followAddress(spec, (s) => go(s));
$('loading').hidden = true;
go(readView(location.hash, spec), true);
sync();
if (!reduceMotion && !location.hash.includes('sel=') && !location.hash.includes('walk')) { grow = 0.001; growT0 = performance.now(); frame(); }   // the tree comes up from its root, once
window.__topical = { T, solved, ends: () => ends, getState, cam, select: selectKey, draw, hit, sx, sy, P, PBY, G, GBY, GOF, A, CH, LIMBS, THREADS, WAYS, FIELDS, BR, C, D, posC, onHair, crownAt, home, lenOf, share, lineage, stateOf, wideOf, alongB, ROW, PER, R1, RL, VR, BAND, TALL, hubOf: (f) => crownAt((f.a0 + f.a1) / 2, R1 - RB + 0.2), wheel: () => { busyUntil = performance.now() + 1e4; }, still: () => !fly && grow >= 1 && !!cache, RB, RX };
